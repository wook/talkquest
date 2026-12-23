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
          학습 시간 약 <strong>{Math.round(p.activeSeconds / 60)}분</strong> · 도로 장면 {p.scenarios.answered}/{p.scenarios.total} · 공식 문항 {p.bank.answered}개 풀이 (다시 볼 문항 {p.bank.toReview}개)
        </p>
      </section>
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
