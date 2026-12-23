import { useEffect, useState } from 'react';
import { Link } from 'react-router';
import { api, ensureGuest, type Progress } from '../api.ts';

const ICON: Record<string, string> = { new: '○', practicing: '◔', checking: '◑', familiar: '●', recheck: '↻' };

export function ProgressPage() {
  const [p, setP] = useState<Progress | null>(null);
  useEffect(() => {
    ensureGuest().then(() => api.progress()).then(setP).catch(() => {});
  }, []);
  if (!p) return <p className="muted">불러오는 중…</p>;
  return (
    <div className="progress-page">
      <h1>개념별 진도</h1>
      <p className="small muted">{p.note}</p>
      <section className="card stats">
        <p>
          학습 시간 약 <strong>{Math.round(p.time.activeSeconds / 60)}분</strong> (실제 흐른 시간 약 {Math.round(p.time.elapsedSeconds / 60)}분) · 도로 장면 {p.scenarios.answered}/{p.scenarios.total} · 공식 문항 {p.bank.answered}개 풀이 (다시 볼 문항 {p.bank.toReview}개)
        </p>
        <p className="small muted">{p.time.note}</p>
      </section>
      {p.schedule.length > 0 && (
        <section className="card" data-testid="review-schedule">
          <h2>약점 정비소 복습 예약</h2>
          <p className="small muted">틀리거나 새로 익힌 개념은 +5분 · +20분 · +60분 뒤에 다른 장면으로 다시 확인해요. 시간이 되면 학습 중간에 끼워 넣어요.</p>
          <ul className="small">
            {p.schedule.map((r) => (
              <li key={r.conceptId}>
                {r.title} · {r.step} · {r.dueInSeconds === 0 ? '지금 복습 가능' : `${Math.ceil(r.dueInSeconds / 60)}분 뒤`}
              </li>
            ))}
          </ul>
        </section>
      )}
      <ul className="concepts">
        {p.concepts.map((c) => (
          <li key={c.id} className={`concept ${c.state ?? 'none'}`}>
            <span className="state" aria-hidden>
              {c.state ? ICON[c.state] : '·'}
            </span>
            <span className="cmain">
              <strong>{c.title}</strong>
              {c.criticalSafety && <span className="tag">핵심 안전</span>}
              <span className="small">{c.summary}</span>
            </span>
            <span className="label">{c.label}</span>
          </li>
        ))}
      </ul>
      {p.exams.length > 0 && (
        <section className="card">
          <h2>연습 평가 기록</h2>
          <ul>
            {p.exams.map((e) => (
              <li key={e.id}>
                <Link to={`/exam/${e.id}`}>
                  {new Date(e.submittedAt).toLocaleString('ko-KR')} · 연습 정답률 {e.practiceRate}% ({e.correct}/{e.total})
                </Link>
              </li>
            ))}
          </ul>
        </section>
      )}
      <Link className="btn primary" to="/play/review">
        약점 정비소에서 복습
      </Link>
    </div>
  );
}
