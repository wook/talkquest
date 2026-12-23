/* eslint-disable @typescript-eslint/no-explicit-any -- plain JS server modules */
import { describe, expect, it } from 'vitest';
import { PGlite } from '@electric-sql/pglite';
// @ts-expect-error plain JS server module
import { MemoryRepo, PgRepo } from '../server/modules/license/repo.js';
// @ts-expect-error plain JS server module
import { loadContent } from '../server/modules/license/content.js';
// @ts-expect-error plain JS server module
import { createService } from '../server/modules/license/service.js';

const content = loadContent();

for (const kind of ['memory', 'pglite'] as const) {
  describe(`기기 이전 코드 (${kind})`, () => {
    const setup = async () => {
      let repo: any = new MemoryRepo();
      if (kind === 'pglite') {
        repo = new PgRepo(new PGlite());
        await repo.migrate();
      }
      const clock = { t: Date.parse('2026-12-23T03:00:00Z') };
      const svc = createService({ repo, content, now: () => clock.t });
      return { repo, svc, clock };
    };

    it('moves progress: single use, old key stops, nothing counted twice; the code is stored only as a hash', async () => {
      const { repo, svc } = await setup();
      const a = await svc.createGuest('KR_CLASS_1_ORDINARY');
      const learnerA = await svc.authenticate(a.token);
      const s = await svc.createLearningSession(learnerA, { mode: 'zone', zoneId: 'signal' });
      const n = await svc.next(learnerA, s.id);
      const sc = content.scenarioById.get(n.scenario.id);
      await svc.attempt(learnerA, s.id, { eventId: 'evt_transfer_1', itemKind: 'scenario', itemId: sc.id, answers: Object.fromEntries(sc.answers.map((x: any) => [x.questionId, x.correctChoiceIds])), activeMs: 1000 });
      const before = await svc.progress(learnerA);

      const { code, expiresAt } = await svc.createTransferCode(learnerA);
      expect(code).toMatch(/^[A-Z2-9]{4}-[A-Z2-9]{4}-[A-Z2-9]{4}$/);
      expect(expiresAt).toBeGreaterThan(Date.parse('2026-12-23T03:00:00Z'));
      if (kind === 'pglite') {
        const rows = (await repo.db.query('SELECT * FROM license_transfer_codes')).rows;
        expect(JSON.stringify(rows)).not.toContain(code.replace(/-/g, ''));
      }

      const b = await svc.createGuest();
      const learnerB = await svc.authenticate(b.token);
      const moved = await svc.redeemTransferCode(learnerB, { code: code.toLowerCase() });
      expect(moved.learner.id).toBe(learnerA.id);
      expect(moved.replacedGuestOnThisDevice).toBe(true);
      expect(await svc.authenticate(a.token)).toBeNull(); // old device key no longer works
      const onB = await svc.authenticate(moved.token);
      expect(onB.id).toBe(learnerA.id);
      const after = await svc.progress(onB);
      expect(after.scenarios.answered).toBe(before.scenarios.answered); // same records, not added again
      expect(after.concepts).toEqual(before.concepts);

      await expect(svc.redeemTransferCode(null, { code })).rejects.toMatchObject({ status: 404 }); // single use
    });

    it('expired, wrong and superseded codes fail the same way; concurrent redeems give exactly one winner', async () => {
      const { svc, clock } = await setup();
      const a = await svc.createGuest();
      const la = await svc.authenticate(a.token);
      const old = await svc.createTransferCode(la);
      const fresh = await svc.createTransferCode(la);
      await expect(svc.redeemTransferCode(null, { code: old.code })).rejects.toMatchObject({ status: 404 }); // superseded
      await expect(svc.redeemTransferCode(null, { code: 'AAAA-BBBB-CCCC' })).rejects.toMatchObject({ status: 404, code: 'code_not_valid' });
      await expect(svc.redeemTransferCode(null, { code: 'short' })).rejects.toMatchObject({ status: 400 });
      const results = await Promise.allSettled([svc.redeemTransferCode(null, { code: fresh.code }), svc.redeemTransferCode(null, { code: fresh.code })]);
      expect(results.filter((r) => r.status === 'fulfilled').length).toBe(1);
      const la2 = await svc.authenticate((results.find((r) => r.status === 'fulfilled') as any).value.token);
      const late = await svc.createTransferCode(la2);
      clock.t += 11 * 60 * 1000;
      await expect(svc.redeemTransferCode(null, { code: late.code })).rejects.toMatchObject({ status: 404 });
    });

    it('limits how many codes one learner can make per hour', async () => {
      const { svc } = await setup();
      const a = await svc.createGuest();
      const la = await svc.authenticate(a.token);
      for (let i = 0; i < 6; i++) await svc.createTransferCode(la);
      await expect(svc.createTransferCode(la)).rejects.toMatchObject({ status: 429 });
    });
  });
}
