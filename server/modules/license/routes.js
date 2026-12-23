import express from 'express';
import { HttpError } from './service.js';
import { rateLimit } from '../../rate-limit.js';
import { adminRouter, adminEnabled } from './admin.js';

/** /api/license/v1 router. Registered before any SPA fallback; unknown paths answer JSON 404. */
export function licenseRouter({ service, enabled = true, rate, admin = null, repo = null, adminToken = undefined }) {
  const r = express.Router();
  r.use(rateLimit(rate));
  // 관리자 (§16): ADMIN_TOKEN 이 없으면 존재 자체를 드러내지 않는 404. 있으면 토큰 검사 뒤 관리 API.
  if (admin && adminEnabled(adminToken)) {
    r.use('/admin', (_req, res, next) => {
      res.setHeader('Cache-Control', 'no-store');
      next();
    });
    r.use('/admin', adminRouter({ admin, repo, token: adminToken }));
  }
  else r.use('/admin', (_req, res) => res.status(404).json({ error: 'not_found' }));
  r.use(express.json({ limit: '64kb', strict: true }));
  r.use((_req, res, next) => {
    res.setHeader('Cache-Control', 'no-store');
    next();
  });
  r.use((_req, res, next) => (enabled ? next() : res.status(503).json({ error: 'license_game_disabled' })));

  const wrap = (fn) => async (req, res) => {
    try {
      const out = await fn(req, res);
      if (!res.headersSent) res.json(out);
    } catch (e) {
      if (e instanceof HttpError) return res.status(e.status).json({ error: e.code, message: e.message !== e.code ? e.message : undefined });
      console.error('license api error:', e instanceof Error ? e.message : e);
      res.status(500).json({ error: 'internal_error' });
    }
  };
  const bearer = (req) => {
    const h = String(req.headers.authorization || '');
    return h.startsWith('Bearer ') ? h.slice(7).trim() : null;
  };
  const auth = (fn) =>
    wrap(async (req, res) => {
      const learner = await service.authenticate(bearer(req));
      if (!learner) throw new HttpError(401, 'unauthorized', '게스트 세션이 없거나 만료되었어요.');
      return fn(req, res, learner);
    });
  const optionalAuth = (fn) => wrap(async (req, res) => fn(req, res, await service.authenticate(bearer(req))));

  r.post('/guest-session', wrap(async (req, res) => {
    res.status(201);
    return service.createGuest(req.body?.licenseType);
  }));
  r.post('/transfer-codes', auth(async (_req, res, l) => {
    res.status(201);
    return service.createTransferCode(l);
  }));
  r.post('/transfer-codes/redeem', optionalAuth(async (req, _res, l) => service.redeemTransferCode(l, req.body)));
  r.get('/me', auth(async (_req, _res, l) => ({ id: l.id, licenseType: l.licenseType })));
  r.patch('/me', auth(async (req, _res, l) => service.setLicenseType(l, req.body?.licenseType)));
  r.get('/course', optionalAuth(async (_req, _res, l) => service.course(l)));
  r.post('/learning-sessions', auth(async (req, res, l) => {
    res.status(201);
    return service.createLearningSession(l, req.body);
  }));
  r.get('/learning-sessions/:id/next', auth(async (req, _res, l) => service.next(l, req.params.id, { variantOf: req.query.variantOf })));
  r.post('/learning-sessions/:id/attempts', auth(async (req, _res, l) => service.attempt(l, req.params.id, req.body)));
  r.post('/learning-sessions/:id/heartbeat', auth(async (req, _res, l) => service.heartbeat(l, req.params.id, req.body)));
  r.get('/diagnosis', auth(async (_req, _res, l) => service.getDiagnosis(l)));
  r.post('/diagnosis', auth(async (req, _res, l) => service.submitDiagnosis(l, req.body)));
  r.get('/cards', wrap(async () => service.cards()));
  r.get('/progress', auth(async (_req, _res, l) => service.progress(l)));
  r.post('/exams', auth(async (req, res, l) => {
    const out = await service.startExam(l, req.body);
    res.status(201);
    return out;
  }));
  r.get('/exams/:id', auth(async (req, _res, l) => service.getExam(l, req.params.id)));
  r.put('/exams/:id/answers/:itemId', auth(async (req, _res, l) => service.answerExam(l, req.params.id, req.params.itemId, req.body)));
  r.post('/exams/:id/submit', auth(async (req, _res, l) => service.submitExam(l, req.params.id)));
  r.post('/content-reports', optionalAuth(async (req, res, l) => {
    res.status(201);
    return service.report(l, req.body);
  }));

  r.use((_req, res) => res.status(404).json({ error: 'not_found' }));
  r.use((err, _req, res, _next) => {
    const status = err?.type === 'entity.too.large' ? 413 : err?.type === 'entity.parse.failed' ? 400 : 500;
    res.status(status).json({ error: status === 413 ? 'payload_too_large' : status === 400 ? 'invalid_json' : 'error' });
  });
  return r;
}
