import { useEffect, useMemo, useState } from 'react';
import { useOnline } from '../app/online.ts';
import { Link, useNavigate, useParams } from 'react-router';
import { ApiError, api, ensureGuest, type Course, type ExamView } from '../api.ts';
import { Choices } from '../components/Choices.tsx';
import { SignalText } from '../components/SignalText.tsx';
import { VideoPendingNote } from '../components/VideoPendingNote.tsx';

function useClock(view: ExamView | null) {
  // server time base: remaining = expiresAt - (serverNow + elapsed since load)
  const [now, setNow] = useState(() => Date.now());
  const base = useMemo(() => (view ? { server: view.serverNow, local: Date.now() } : null), [view]);
  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(t);
  }, []);
  if (!view || !base) return null;
  return Math.max(0, view.expiresAt - (base.server + (now - base.local)));
}

const fmt = (ms: number) => `${String(Math.floor(ms / 60000)).padStart(2, '0')}:${String(Math.floor((ms % 60000) / 1000)).padStart(2, '0')}`;

export function ExamPage() {
  const online = useOnline();
  const { examId } = useParams();
  const nav = useNavigate();
  const [course, setCourse] = useState<Course | null>(null);
  const [view, setView] = useState<ExamView | null>(null);
  const [idx, setIdx] = useState(0);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [lockedMsg, setLockedMsg] = useState<string | null>(null);
  const remaining = useClock(view && !view.submitted ? view : null);

  useEffect(() => {
    ensureGuest()
      .then(() => Promise.all([api.course(), examId ? api.exam(examId) : Promise.resolve(null)]))
      .then(([c, e]) => {
        setCourse(c);
        setView(e);
      })
      .catch(() => setError('평가 정보를 불러오지 못했어요.'));
  }, [examId]);

  useEffect(() => {
    if (view && !view.submitted && remaining === 0 && examId) api.exam(examId).then(setView).catch(() => {});
  }, [remaining, view, examId]);

  const start = async () => {
    setBusy(true);
    try {
      const e = await api.startExam('practice');
      nav(`/exam/${e.id}`);
    } catch (e) {
      setError(e instanceof ApiError && e.message !== e.code ? e.message : '연습 평가를 시작하지 못했어요.');
    } finally {
      setBusy(false);
    }
  };
  const tryOfficial = async () => {
    try {
      await api.startExam('official');
    } catch (e) {
      if (e instanceof ApiError) setLockedMsg(e.message);
    }
  };

  if (!examId || !view) {
    return (
      <div className="exam">
        <h1>최종 평가</h1>
        {error && <p className="card warn">{error}</p>}
        <section className="card locked">
          <h2>실전 모의고사 🔒</h2>
          <p>{course?.exam.official.reason}</p>
          <p className="small muted">
            확인된 사실: 학과시험은 공개 문제은행 중 40문제, 40분, 1종 보통 70점·2종 보통 60점 이상 합격(한국도로교통공단 안내). 유형별 배점은 공식 자료에서 찾지 못했어요.
          </p>
          {course?.exam.official.checkedSources && (
            <details className="small">
              <summary>확인한 곳</summary>
              <ul data-testid="blueprint-evidence">
                {course.exam.official.checkedSources.map((e) => (
                  <li key={e}>{e}</li>
                ))}
              </ul>
            </details>
          )}
          <button type="button" className="btn" onClick={tryOfficial}>
            실전 모의고사 열기
          </button>
          {lockedMsg && (
            <p className="small" role="status">
              {lockedMsg}
            </p>
          )}
        </section>
        <section className="card">
          <h2>연습 평가</h2>
          <p>공식 문제은행(2026-11-30 시행) 문항 40개 · 40분. 학습 중에 풀어 본 문항은 되도록 빼고 골라요. 시간은 서버 기준으로 흐르고, 다른 앱으로 가도 멈추지 않아요.</p>
          {!online && <p className="small warn-list">평가는 온라인에서만 볼 수 있어요. 시간과 채점을 서버가 맡아요.</p>}
          <VideoPendingNote bank={course?.bank[0]} />
          <p className="small muted">결과는 “연습 정답률”이에요. 문항 유형 구성이 실제 시험과 다를 수 있어 시험 점수나 합격 여부로 바꿔 읽을 수 없어요.</p>
          <button type="button" className="btn primary" onClick={start} disabled={busy || !online || !course?.exam.practice.available} data-testid="start-practice">
            연습 평가 시작
          </button>
        </section>
      </div>
    );
  }

  if (view.submitted && view.result) {
    const r = view.result;
    return (
      <div className="exam">
        <h1>연습 평가 결과</h1>
        <section className="card result" data-testid="exam-result">
          <p className="big">
            연습 정답률 <strong>{r.practiceRate}%</strong>
          </p>
          <p>
            {r.total}문항 중 {r.correct}문항 정답 · 미응답 {r.unanswered}문항{r.reason === 'timeout' ? ' · 시간 종료로 자동 제출' : ''}
          </p>
          <p className="small">{view.notice}</p>
          <p className="small muted">
            참고: 실제 학과시험 합격 기준은 1종 보통 {r.officialCriteria.KR_CLASS_1_ORDINARY}점, 2종 보통 {r.officialCriteria.KR_CLASS_2_ORDINARY}점 이상이에요. {r.officialCriteria.note}
          </p>
          {view.reusedCount > 0 && <p className="small muted">학습 중에 본 문항이 {view.reusedCount}개 섞였어요.</p>}
          <div className="row">
            <Link className="btn primary" to="/play/review">
              틀린 문항 복습하기
            </Link>
            <Link className="btn" to="/">
              코스 지도로
            </Link>
          </div>
        </section>
        <section>
          <h2>문항별 확인</h2>
          <ol className="exam-review">
            {view.items.map((it) => (
              <li key={it.id} className={it.correct ? 'ok' : 'ng'}>
                <details>
                  <summary>
                    {it.correct ? '✓' : '✕'} {it.order + 1}. {it.prompt}
                  </summary>
                  {it.mediaUrl && <img className="bank-media" src={it.mediaUrl} alt="문항 그림" />}
                  <Choices name={it.prompt} choices={it.choices} required={it.requiredSelectionCount} selected={it.selected ?? []} onChange={() => {}} disabled correctIds={it.correctChoiceIds} />
                  <p className="explain small">
                    <SignalText text={it.explanation ?? ''} />
                  </p>
                </details>
              </li>
            ))}
          </ol>
        </section>
      </div>
    );
  }

  const item = view.items[idx]!;
  const sel = view.answers[item.id] ?? [];
  const answeredCount = Object.values(view.answers).filter((a) => a.length).length;
  const save = async (ids: string[]) => {
    setView({ ...view, answers: { ...view.answers, [item.id]: ids } });
    try {
      await api.answerExam(view.id, item.id, ids);
    } catch (e) {
      if (e instanceof ApiError && (e.code === 'exam_expired' || e.code === 'exam_submitted')) api.exam(view.id).then(setView);
      else setError('답을 저장하지 못했어요. 연결을 확인해 주세요.');
    }
  };
  const submit = async () => {
    if (!confirm(`제출할까요? (${answeredCount}/${view.items.length} 응답)`)) return;
    setBusy(true);
    try {
      setView(await api.submitExam(view.id));
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="exam">
      <div className="play-head">
        <span className="badge official">연습 평가</span>
        <span className="timer" role="timer" aria-live="off">
          ⏱ {remaining != null ? fmt(remaining) : '--:--'}
        </span>
        <span className="count">
          {idx + 1}/{view.items.length}
        </span>
      </div>
      {error && <p className="card warn">{error}</p>}
      <section className="card question">
        <p className="small muted">{item.label} · {item.sourceItemNo}번</p>
        {item.mediaUrl && <img className="bank-media" src={item.mediaUrl} alt="문항 그림" />}
        {item.conditions.length > 0 && (
          <ul className="bank-conditions">
            {item.conditions.map((c) => (
              <li key={c}>
                <SignalText text={c} />
              </li>
            ))}
          </ul>
        )}
        <h3 className="prompt">
          {item.prompt}
          {item.negation && <span className="neg-flag"> (옳지 않은 것을 고르는 문제)</span>}
        </h3>
        {item.requiredSelectionCount > 1 && <p className="small">{item.requiredSelectionCount}개를 고르세요.</p>}
        <Choices name={item.prompt} choices={item.choices} required={item.requiredSelectionCount} selected={sel} onChange={save} keyboard />
        <div className="row">
          <button type="button" className="btn" disabled={idx === 0} onClick={() => setIdx(idx - 1)}>
            이전
          </button>
          {idx < view.items.length - 1 ? (
            <button type="button" className="btn primary" onClick={() => setIdx(idx + 1)}>
              다음
            </button>
          ) : (
            <button type="button" className="btn primary" disabled={busy} onClick={submit}>
              제출
            </button>
          )}
        </div>
      </section>
      <nav className="exam-grid" aria-label="문항 이동">
        {view.items.map((it, i) => (
          <button key={it.id} type="button" className={`cell${i === idx ? ' on' : ''}${(view.answers[it.id]?.length ?? 0) > 0 ? ' done' : ''}`} onClick={() => setIdx(i)} aria-label={`${i + 1}번${(view.answers[it.id]?.length ?? 0) > 0 ? ' 응답함' : ''}`}>
            {i + 1}
          </button>
        ))}
      </nav>
      <button type="button" className="btn wide" disabled={busy} onClick={submit}>
        지금 제출 ({answeredCount}/{view.items.length})
      </button>
    </div>
  );
}
