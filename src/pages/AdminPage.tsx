import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router';
import { RoadView } from '../game/RoadView.tsx';
import { ConditionText } from '../components/SignalText.tsx';
import type { ConditionLine } from '../../shared/license/signalTone.ts';
import type { PublicScenario } from '../../shared/license/types.ts';

/**
 * 관리자 화면 (guide §16). Works only when the server has ADMIN_TOKEN; the token stays in this tab's sessionStorage.
 * Steps: 초안 등록(JSON) → 자동 검사 → 미리보기·샘플 재생 → 내용·권리 검토 → ContentPack 공개/철회, 신고 처리, 감사 기록.
 */
const KEY = 'bureung.adminToken';
const A = '/api/license/v1/admin';

/* eslint-disable @typescript-eslint/no-explicit-any -- admin JSON is shown as-is */
async function adminCall(method: string, path: string, body?: unknown): Promise<any> {
  const r = await fetch(A + path, {
    method,
    headers: { authorization: `Bearer ${sessionStorage.getItem(KEY) ?? ''}`, ...(body !== undefined ? { 'content-type': 'application/json' } : {}) },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  const data = await r.json().catch(() => ({}));
  if (!r.ok) throw Object.assign(new Error(data.message || data.error || String(r.status)), { status: r.status });
  return data;
}

type Tab = 'drafts' | 'packs' | 'reports' | 'audit';

export default function AdminPage() {
  const [token, setToken] = useState(sessionStorage.getItem(KEY) ?? '');
  const [state, setState] = useState<'idle' | 'ok' | 'off' | 'denied'>('idle');
  const [overview, setOverview] = useState<any>(null);
  const [tab, setTab] = useState<Tab>('drafts');
  const [msg, setMsg] = useState<string | null>(null);

  const connect = useCallback(async () => {
    try {
      setOverview(await adminCall('GET', '/overview'));
      setState('ok');
    } catch (e: any) {
      setState(e.status === 404 ? 'off' : 'denied');
    }
  }, []);
  useEffect(() => {
    if (sessionStorage.getItem(KEY)) void connect();
  }, [connect]);

  if (state !== 'ok')
    return (
      <div className="admin">
        <h1>관리자</h1>
        {state === 'off' && <p className="card warn">관리자 기능이 꺼져 있어요. 서버에 ADMIN_TOKEN 환경 변수를 설정하면 켜져요.</p>}
        {state === 'denied' && <p className="card warn">토큰이 맞지 않아요.</p>}
        <form
          className="card"
          onSubmit={(e) => {
            e.preventDefault();
            sessionStorage.setItem(KEY, token);
            void connect();
          }}
        >
          <label>
            관리자 토큰
            <input type="password" value={token} onChange={(e) => setToken(e.target.value)} autoComplete="off" className="input" />
          </label>
          <button type="submit" className="btn primary">
            들어가기
          </button>
        </form>
        <Link to="/">처음으로</Link>
      </div>
    );

  return (
    <div className="admin">
      <h1>관리자</h1>
      <p className="small">
        공개 중인 ContentPack <strong>{overview?.active.version}</strong> ({overview?.active.source === 'published' ? '관리자 공개본' : '저장소 파일'}) · 장면 {overview?.active.scenarios} · 초안 {overview?.drafts} · 열린 신고 {overview?.openReports}
      </p>
      <div className="row" role="tablist">
        {(['drafts', 'packs', 'reports', 'audit'] as Tab[]).map((t) => (
          <button key={t} type="button" role="tab" aria-selected={tab === t} className={`pill${tab === t ? ' on' : ''}`} onClick={() => setTab(t)}>
            {t === 'drafts' ? '초안' : t === 'packs' ? '공개' : t === 'reports' ? '신고' : '감사 기록'}
          </button>
        ))}
        <button
          type="button"
          className="link"
          onClick={() => {
            sessionStorage.removeItem(KEY);
            setState('idle');
          }}
        >
          나가기
        </button>
      </div>
      {msg && (
        <p className="card warn" role="status">
          {msg}
        </p>
      )}
      {tab === 'drafts' && <Drafts onMsg={setMsg} onChange={connect} />}
      {tab === 'packs' && <Packs onMsg={setMsg} onChange={connect} />}
      {tab === 'reports' && <Reports onMsg={setMsg} />}
      {tab === 'audit' && <Audit />}
    </div>
  );
}

function Drafts({ onMsg, onChange }: { onMsg: (m: string | null) => void; onChange: () => void }) {
  const [list, setList] = useState<any[]>([]);
  const [text, setText] = useState('');
  const [kind, setKind] = useState<'scenario' | 'card'>('scenario');
  const [sel, setSel] = useState<any>(null);
  const load = useCallback(() => adminCall('GET', '/drafts').then(setList), []);
  useEffect(() => {
    void load();
  }, [load]);
  const upload = async () => {
    onMsg(null);
    try {
      const payload = JSON.parse(text);
      const d = await adminCall('POST', '/drafts', { kind, payload });
      onMsg(d.checks.ok ? '자동 검사를 통과했어요.' : `자동 검사 실패: ${d.checks.errors.slice(0, 3).join(' / ')}`);
      setText('');
      await load();
      onChange();
    } catch (e: any) {
      onMsg(e instanceof SyntaxError ? 'JSON 형식이 아니에요.' : e.message);
    }
  };
  return (
    <section>
      <div className="card">
        <h2>초안 등록 (JSON)</h2>
        <div className="row">
          <label className="toggle">
            <input type="radio" checked={kind === 'scenario'} onChange={() => setKind('scenario')} /> 장면
          </label>
          <label className="toggle">
            <input type="radio" checked={kind === 'card'} onChange={() => setKind('card')} /> 이론 카드
          </label>
          <input type="file" accept="application/json,.json" onChange={async (e) => setText((await e.target.files?.[0]?.text()) ?? '')} />
        </div>
        <textarea className="input mono" rows={8} value={text} onChange={(e) => setText(e.target.value)} placeholder='{"id": "...", "revision": 1, ...}' aria-label="초안 JSON" />
        <button type="button" className="btn primary" disabled={!text.trim()} onClick={upload}>
          등록하고 자동 검사
        </button>
      </div>
      <table className="admin-table small">
        <thead>
          <tr>
            <th>항목</th>
            <th>rev</th>
            <th>검사</th>
            <th>검토</th>
            <th>재생</th>
            <th>상태</th>
          </tr>
        </thead>
        <tbody>
          {list.map((d) => (
            <tr key={d.id} onClick={async () => setSel(await adminCall('GET', `/drafts/${d.id}`))} className="clickable">
              <td>
                {d.kind === 'card' ? '카드' : '장면'} {d.itemId}
              </td>
              <td>{d.revision}</td>
              <td>{d.checks?.ok ? '통과' : `실패 ${d.checks?.errors?.length ?? 0}`}</td>
              <td>{d.review?.reviewer ? `${d.review.factualStatus} · ${d.review.reviewer}` : '-'}</td>
              <td>{d.previewAt ? '✓' : '-'}</td>
              <td>{d.status}</td>
            </tr>
          ))}
        </tbody>
      </table>
      {sel && <DraftDetail data={sel} onDone={async () => (setSel(await adminCall('GET', `/drafts/${sel.draft.id}`)), void load())} onMsg={onMsg} />}
    </section>
  );
}

function DraftDetail({ data, onDone, onMsg }: { data: any; onDone: () => void; onMsg: (m: string | null) => void }) {
  const d = data.draft;
  const [form, setForm] = useState({ factualStatus: d.review?.factualStatus ?? 'ai_first_check_needs_expert', rightsStatus: d.review?.rightsStatus ?? 'own_content', reviewer: d.review?.reviewer ?? '', reviewedAt: d.review?.reviewedAt ?? new Date().toISOString().slice(0, 10), lawRefs: d.review?.lawRefs ?? '', rightsEvidence: d.review?.rightsEvidence ?? '', attribution: d.review?.attribution ?? '', notes: d.review?.notes ?? '' });
  const scenario = data.scenario as PublicScenario | null;
  const save = async () => {
    try {
      await adminCall('PATCH', `/drafts/${d.id}/review`, form);
      onMsg('검토 기록을 저장했어요.');
      onDone();
    } catch (e: any) {
      onMsg(e.message);
    }
  };
  return (
    <div className="card" data-testid="draft-detail">
      <h2>
        {d.itemId} (rev {d.revision})
      </h2>
      {!d.checks?.ok && (
        <ul className="small warn-list">
          {d.checks?.errors?.map((e: string) => (
            <li key={e}>{e}</li>
          ))}
        </ul>
      )}
      {scenario && (
        <>
          <p className="small">
            규칙 엔진의 첫 행동: <strong>{data.engine?.required}</strong>
          </p>
          <RoadView roadState={scenario.roadState} carColor={0xff8a65} reducedMotion label={scenario.title} />
          <ul className="small">
            {((data.conditionParts ?? []) as ConditionLine[]).map((l, i) => (
              <li key={i}>
                <ConditionText line={l} />
              </li>
            ))}
          </ul>
          {scenario.questions.map((q) => (
            <div key={q.id} className="small">
              <strong>{q.prompt}</strong>
              <ul>
                {q.choices.map((c) => (
                  <li key={c.id}>
                    {data.answers?.find((a: any) => a.questionId === q.id)?.correctChoiceIds.includes(c.id) ? '✓ ' : ''}
                    {c.text}
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </>
      )}
      {data.card && (
        <ul className="small">
          {data.card.points?.map((p: string) => (
            <li key={p}>{p}</li>
          ))}
        </ul>
      )}
      <button
        type="button"
        className="btn"
        disabled={!d.checks?.ok || !!d.previewAt}
        onClick={async () => {
          try {
            await adminCall('POST', `/drafts/${d.id}/preview`, {});
            onDone();
          } catch (e: any) {
            onMsg(e.message);
          }
        }}
      >
        {d.previewAt ? '샘플 재생 확인됨' : '샘플 재생·출제 검사 완료로 표시'}
      </button>
      <h3>내용·권리 검토</h3>
      <div className="form-grid small">
        <label>
          사실 검토
          <select value={form.factualStatus} onChange={(e) => setForm({ ...form, factualStatus: e.target.value })}>
            <option value="ai_first_check_needs_expert">AI 1차 대조 · 전문가 검수 필요</option>
            <option value="reviewed">법규 전문가 검수 완료</option>
            <option value="draft_needs_legal_review">검수 전</option>
            <option value="rejected">반려</option>
          </select>
        </label>
        <label>
          이용 조건
          <select value={form.rightsStatus} onChange={(e) => setForm({ ...form, rightsStatus: e.target.value })}>
            <option value="own_content">자체 제작</option>
            <option value="fact_reference_only">사실 확인용 출처만</option>
            <option value="licensed">이용 허락 받음</option>
            <option value="unverified">미확인</option>
          </select>
        </label>
        <label>
          확인자
          <input className="input" value={form.reviewer} onChange={(e) => setForm({ ...form, reviewer: e.target.value })} />
        </label>
        <label>
          확인일
          <input className="input" type="date" value={form.reviewedAt} onChange={(e) => setForm({ ...form, reviewedAt: e.target.value })} />
        </label>
        <label>
          법령·조항·시행일
          <textarea className="input" rows={2} value={form.lawRefs} onChange={(e) => setForm({ ...form, lawRefs: e.target.value })} />
        </label>
        <label>
          이용 조건 근거
          <textarea className="input" rows={2} value={form.rightsEvidence} onChange={(e) => setForm({ ...form, rightsEvidence: e.target.value })} />
        </label>
        <label>
          출처 표시
          <input className="input" value={form.attribution} onChange={(e) => setForm({ ...form, attribution: e.target.value })} />
        </label>
        <label>
          메모
          <textarea className="input" rows={2} value={form.notes} onChange={(e) => setForm({ ...form, notes: e.target.value })} />
        </label>
      </div>
      <button type="button" className="btn primary" onClick={save}>
        검토 저장
      </button>
    </div>
  );
}

function Packs({ onMsg, onChange }: { onMsg: (m: string | null) => void; onChange: () => void }) {
  const [packs, setPacks] = useState<any[]>([]);
  const [drafts, setDrafts] = useState<any[]>([]);
  const [chosen, setChosen] = useState<string[]>([]);
  const [version, setVersion] = useState('');
  const load = useCallback(async () => {
    setPacks(await adminCall('GET', '/content-packs'));
    setDrafts((await adminCall('GET', '/drafts')).filter((d: any) => d.status === 'reviewed'));
  }, []);
  useEffect(() => {
    void load();
  }, [load]);
  return (
    <section>
      <div className="card">
        <h2>공개 후보로 ContentPack 공개</h2>
        <p className="small muted">자동 검사 통과 + 내용·권리 검토 + 샘플 재생을 마친 초안만 고를 수 있어요. 공개하면 진행 중인 학습 세션은 새 버전으로 다시 시작해요.</p>
        {drafts.map((d) => (
          <label key={d.id} className="toggle small">
            <input type="checkbox" checked={chosen.includes(d.id)} onChange={(e) => setChosen(e.target.checked ? [...chosen, d.id] : chosen.filter((x) => x !== d.id))} />
            {d.itemId} rev {d.revision} · {d.review?.factualStatus} · {d.previewAt ? '재생 확인' : '재생 전'}
          </label>
        ))}
        <input className="input" placeholder="새 버전 (예: pack-2026-12-24a)" value={version} onChange={(e) => setVersion(e.target.value)} aria-label="새 버전" />
        <button
          type="button"
          className="btn primary"
          disabled={!chosen.length || !version}
          onClick={async () => {
            try {
              const r = await adminCall('POST', '/content-packs', { version, draftIds: chosen });
              onMsg(`${r.version} 공개 (장면 ${r.scenarioCount})`);
              setChosen([]);
              await load();
              onChange();
            } catch (e: any) {
              onMsg(e.message);
            }
          }}
        >
          공개
        </button>
      </div>
      <table className="admin-table small">
        <thead>
          <tr>
            <th>버전</th>
            <th>공개일</th>
            <th>장면</th>
            <th>철회</th>
          </tr>
        </thead>
        <tbody>
          {packs.map((p) => (
            <tr key={p.version}>
              <td>{p.version}</td>
              <td>{new Date(p.publishedAt).toLocaleString('ko-KR')}</td>
              <td>{p.scenarioCount}</td>
              <td>
                {p.withdrawnAt ? (
                  `철회: ${p.withdrawnReason}`
                ) : (
                  <button
                    type="button"
                    className="link"
                    onClick={async () => {
                      const reason = prompt('철회 이유');
                      if (!reason) return;
                      try {
                        const r = await adminCall('POST', `/content-packs/${encodeURIComponent(p.version)}/withdraw`, { reason });
                        onMsg(`철회됨. 지금 공개 중: ${r.active}`);
                        await load();
                        onChange();
                      } catch (e: any) {
                        onMsg(e.message);
                      }
                    }}
                  >
                    철회
                  </button>
                )}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </section>
  );
}

function Reports({ onMsg }: { onMsg: (m: string | null) => void }) {
  const [list, setList] = useState<any[]>([]);
  const load = useCallback(() => adminCall('GET', '/reports').then(setList), []);
  useEffect(() => {
    void load();
  }, [load]);
  return (
    <table className="admin-table small">
      <thead>
        <tr>
          <th>항목</th>
          <th>사유</th>
          <th>상태</th>
          <th>처리</th>
        </tr>
      </thead>
      <tbody>
        {list.map((r) => (
          <tr key={r.id}>
            <td>
              {r.itemKind} {r.itemId} (rev {r.itemRevision})
            </td>
            <td>
              {r.reason}
              {r.note ? ` · ${r.note}` : ''}
            </td>
            <td>{r.status}</td>
            <td>
              <select
                value={r.status}
                aria-label="신고 상태"
                onChange={async (e) => {
                  try {
                    await adminCall('PATCH', `/reports/${r.id}`, { status: e.target.value, handler: 'admin' });
                    await load();
                  } catch (err: any) {
                    onMsg(err.message);
                  }
                }}
              >
                {['open', 'triaged', 'fixed', 'rejected'].map((s) => (
                  <option key={s}>{s}</option>
                ))}
              </select>
            </td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}

function Audit() {
  const [list, setList] = useState<any[]>([]);
  useEffect(() => {
    void adminCall('GET', '/audit').then(setList);
  }, []);
  return (
    <table className="admin-table small">
      <thead>
        <tr>
          <th>시각</th>
          <th>동작</th>
          <th>대상</th>
          <th>내용</th>
        </tr>
      </thead>
      <tbody>
        {list.map((a) => (
          <tr key={a.id}>
            <td>{new Date(a.at).toLocaleString('ko-KR')}</td>
            <td>{a.action}</td>
            <td>{a.target}</td>
            <td>
              <code>{JSON.stringify(a.detail)}</code>
            </td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}
