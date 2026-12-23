import { useCallback, useEffect, useRef, useState } from 'react';
import { Link, useParams, useSearchParams } from 'react-router';
import { ApiError, api, ensureGuest, flushQueue, newEventId, submitAttempt, type AttemptResponse, type NextResponse } from '../api.ts';
import { Choices } from '../components/Choices.tsx';
import { ConditionText, SignalText } from '../components/SignalText.tsx';
import { signalSegments } from '../../shared/license/signalTone.ts';
import { VideoPendingNote } from '../components/VideoPendingNote.tsx';
import type { BankSummary } from '../api.ts';
import { RoadView, type RoadViewHandle } from '../game/RoadView.tsx';
import { useSettings } from '../app/settings.ts';
import { resetItemTimer, takeItemMs, trackSession } from '../app/activeTime.ts';
import type { ActionId } from '../../shared/license/types.ts';

type Item = Extract<NextResponse, { done: false }>;
const TITLE: Record<string, string> = { start: '출발과 진단 · 튜토리얼', prep: '운전 준비 마을', signal: '신호 거리', intersection: '교차로 마을', local: '생활 도로', hazard: '위험 예측 코스' };

export function PlayPage({ mode }: { mode: 'zone' | 'bank' | 'review' }) {
  const { zoneId } = useParams();
  const [search] = useSearchParams();
  const conceptParam = search.get('concept') ?? undefined;
  const settings = useSettings();
  const [sessionId, setSessionId] = useState<string | null>(null);
  const [item, setItem] = useState<Item | null>(null);
  const [done, setDone] = useState<Extract<NextResponse, { done: true }> | null>(null);
  const [answers, setAnswers] = useState<Record<string, string[]>>({});
  const [step, setStep] = useState(0);
  const [hintUsed, setHintUsed] = useState(false);
  const [certainty, setCertainty] = useState<'sure' | 'unsure'>('sure');
  const [feedback, setFeedback] = useState<AttemptResponse | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState<{ body: Parameters<typeof submitAttempt>[1] } | null>(null);
  const [showSources, setShowSources] = useState(false);
  const [reported, setReported] = useState(false);
  const [bankInfo, setBankInfo] = useState<BankSummary | undefined>(undefined);
  useEffect(() => {
    if (mode === 'bank') api.course().then((c) => setBankInfo(c.bank[0])).catch(() => {});
  }, [mode]);
  const shownAt = useRef(Date.now());
  const road = useRef<RoadViewHandle>(null);
  const feedbackRef = useRef<HTMLDivElement>(null);

  const reset = () => {
    setAnswers({});
    setStep(0);
    setHintUsed(false);
    setCertainty('sure');
    setFeedback(null);
    setShowSources(false);
    setReported(false);
    shownAt.current = Date.now();
    resetItemTimer();
  };

  const loadNext = useCallback(async (sid: string, variantOf?: string) => {
    setBusy(true);
    setError(null);
    try {
      const n = await api.next(sid, variantOf);
      reset();
      if (n.done) {
        setDone(n);
        setItem(null);
      } else setItem(n);
      window.scrollTo({ top: 0 });
    } catch (e) {
      setError(e instanceof ApiError && e.message !== e.code ? e.message : '다음 장면을 불러오지 못했어요.');
    } finally {
      setBusy(false);
    }
  }, []);

  useEffect(() => {
    let cancelled = false;
    let stopTracking: (() => void) | null = null;
    (async () => {
      try {
        await ensureGuest();
        await flushQueue();
        const s = await api.startSession(mode === 'zone' ? { mode, zoneId } : mode === 'bank' && conceptParam ? { mode, conceptId: conceptParam } : { mode });
        if (cancelled) return;
        setSessionId(s.id);
        stopTracking = trackSession(s.id);
        await loadNext(s.id);
      } catch (e) {
        if (!cancelled) setError(e instanceof ApiError && e.message !== e.code ? e.message : '학습을 시작하지 못했어요.');
      }
    })();
    return () => {
      cancelled = true;
      stopTracking?.();
    };
  }, [mode, zoneId, conceptParam, loadNext]);

  const questions =
    item?.kind === 'scenario'
      ? item.scenario.questions
      : item?.kind === 'bank'
        ? [{ id: item.item.id, kind: 'bank', prompt: item.item.prompt, choices: item.item.choices, requiredSelectionCount: item.item.requiredSelectionCount }]
        : [];
  const q = questions[step];
  const ready = q ? (answers[q.id]?.length ?? 0) === q.requiredSelectionCount : false;
  const last = step === questions.length - 1;

  const submit = async (bodyOverride?: Parameters<typeof submitAttempt>[1]) => {
    if (!sessionId || !item) return;
    const body = bodyOverride ?? {
      eventId: newEventId(),
      itemKind: item.kind,
      itemId: item.kind === 'scenario' ? item.scenario.id : item.item.id,
      answers,
      hintUsed,
      certainty,
      activeMs: takeItemMs(),
    };
    setBusy(true);
    setError(null);
    try {
      const r = await submitAttempt(sessionId, body);
      setPending(null);
      setFeedback(r);
      setTimeout(() => feedbackRef.current?.focus(), 30);
      if (r.result.kind === 'scenario') void road.current?.playOutcome(r.result.chosenAction as ActionId, r.result.actionCorrect);
    } catch (e) {
      if (e instanceof ApiError) setError(e.message !== e.code ? e.message : '제출하지 못했어요.');
      else {
        setPending({ body });
        setError('연결이 끊겼어요. 답은 이 기기에 보관했어요. 같은 답을 다시 보내도 두 번 기록되지 않아요.');
      }
    } finally {
      setBusy(false);
    }
  };

  const nextStepOrSubmit = () => {
    if (!ready || busy) return;
    if (last) void submit();
    else setStep(step + 1);
  };

  // PC keyboard: Enter = 다음/제출, H = 힌트
  useEffect(() => {
    const on = (e: KeyboardEvent) => {
      if (feedback || !item) return;
      if (e.key === 'Enter') nextStepOrSubmit();
      if ((e.key === 'h' || e.key === 'H') && item.kind === 'scenario') setHintUsed(true);
    };
    window.addEventListener('keydown', on);
    return () => window.removeEventListener('keydown', on);
  });

  const zoneTitle = mode === 'zone' ? (TITLE[zoneId ?? ''] ?? '코스') : mode === 'bank' ? (conceptParam ? '공식 문항 연습 · 도감 연결' : '공식 문항 연습') : '약점 정비소';
  const progress = feedback?.session ?? item?.session ?? done?.session;

  return (
    <div className="play">
      <div className="play-head">
        <Link to="/" className="back">
          ← 지도
        </Link>
        <h1>{zoneTitle}</h1>
        {progress && (
          <span className="count" aria-label="진행">
            {Math.min(progress.answered + (feedback ? 0 : 1), progress.targetCount)}/{progress.targetCount}
          </span>
        )}
      </div>

      {mode === 'bank' && <VideoPendingNote bank={bankInfo} />}
      {error && (
        <div className="card warn" role="alert">
          <p>{error}</p>
          {pending && (
            <button type="button" className="btn" onClick={() => submit(pending.body)}>
              다시 보내기
            </button>
          )}
        </div>
      )}

      {done && (
        <section className="card summary" data-testid="summary">
          <h2>{mode === 'review' && done.summary.answered === 0 ? '지금은 다시 볼 것이 없어요' : '이 구간을 마쳤어요'}</h2>
          {done.summary.answered > 0 && (
            <p>
              {done.summary.answered}번 판단했고 {done.summary.correct}번 맞혔어요. 학습 시간 약 {Math.max(1, Math.round(done.summary.activeSeconds / 60))}분.
            </p>
          )}
          <div className="row">
            <Link className="btn primary" to="/">
              코스 지도로
            </Link>
            <Link className="btn" to="/progress">
              개념별 진도 보기
            </Link>
          </div>
        </section>
      )}

      {item?.kind === 'scenario' && (
        <section className="scene">
          <p className="badge dev">{item.scenario.label}</p>
          {item.retryOf && <p className="retry-note">조건이 바뀐 장면이에요. 같은 원칙을 다시 적용해 보세요.</p>}
          {item.reviewDue && (
            <p className="retry-note" data-testid="review-due">
              🔧 약점 정비소 예약 복습 ({item.reviewDue.step}): {item.reviewDue.title}
            </p>
          )}
          <h2 className="scene-title">{item.scenario.title}</h2>
          <RoadView ref={road} roadState={item.scenario.roadState} carColor={settings.carColor} reducedMotion={settings.reducedMotion} label={`${item.scenario.title}: ${item.scenario.conditionLines.join(', ')}`} />
          <details className="conditions" open>
            <summary>지금 보이는 조건</summary>
            <ul data-testid="conditions">
              {(item.scenario.conditionParts ?? item.scenario.conditionLines.map(signalSegments)).map((l, i) => (
                <li key={i}>
                  <ConditionText line={l} />
                </li>
              ))}
            </ul>
          </details>
          {!feedback && <p className="pause-note">⏸ 장면을 멈췄어요. 지금 상황을 판단해 보세요.</p>}
        </section>
      )}

      {item?.kind === 'bank' && (
        <section className="scene">
          <p className="badge official">
            {item.item.label} · {item.item.sourceItemNo}번
          </p>
          {item.item.mediaUrl && <img className="bank-media" src={item.item.mediaUrl} alt={`${item.item.sourceItemNo}번 문항 ${item.item.mediaKind === 'sign' ? '표지' : '그림'}`} />}
          {item.item.conditions.length > 0 && (
            <ul className="bank-conditions">
              {item.item.conditions.map((c) => (
                <li key={c}>
                  <SignalText text={c} />
                </li>
              ))}
            </ul>
          )}
        </section>
      )}

      {item && q && !feedback && (
        <section className="question card" aria-live="polite" data-required={q.requiredSelectionCount} data-step={step + 1} data-last={last ? "1" : "0"}>
          {questions.length > 1 && (
            <p className="step">
              {step + 1}단계 · {q.kind === 'action' ? '행동' : q.kind === 'reason' ? '근거' : '확인'}
            </p>
          )}
          <h3 className="prompt">
            {q.prompt}
            {item.kind === 'bank' && item.item.negation && <span className="neg-flag"> (옳지 않은 것을 고르는 문제)</span>}
          </h3>
          {q.requiredSelectionCount > 1 && <p className="small">{q.requiredSelectionCount}개를 고르세요.</p>}
          <Choices
            name={q.prompt}
            choices={q.choices}
            required={q.requiredSelectionCount}
            selected={answers[q.id] ?? []}
            onChange={(ids) => setAnswers({ ...answers, [q.id]: ids })}
            keyboard
          />
          {last && (
            <div className="certainty" role="group" aria-label="확신 정도">
              <button type="button" className={`pill${certainty === 'sure' ? ' on' : ''}`} aria-pressed={certainty === 'sure'} onClick={() => setCertainty('sure')}>
                확신해요
              </button>
              <button type="button" className={`pill${certainty === 'unsure' ? ' on' : ''}`} aria-pressed={certainty === 'unsure'} onClick={() => setCertainty('unsure')}>
                잘 모르겠어요
              </button>
            </div>
          )}
          {item.kind === 'scenario' && (
            <div className="hint">
              {hintUsed ? (
                <p className="hint-text">💡 {item.scenario.hint} (힌트를 본 판단은 연습 기록으로만 남아요)</p>
              ) : (
                <button type="button" className="link" onClick={() => setHintUsed(true)}>
                  힌트 보기
                </button>
              )}
            </div>
          )}
          <button type="button" className="btn primary wide" disabled={!ready || busy} onClick={nextStepOrSubmit}>
            {last ? '판단 제출' : '다음'}
          </button>
          <p className="small muted kbd-help">PC: 숫자 1~5로 선택, Enter로 다음</p>
        </section>
      )}

      {feedback && item && (
        <section className="feedback card" tabIndex={-1} ref={feedbackRef} data-testid="feedback">
          {feedback.result.kind === 'scenario' ? (
            <>
              <h3 className={feedback.result.actionCorrect ? 'ok' : 'ng'}>{feedback.result.actionCorrect ? '✓ 안전한 판단이에요' : '✕ 놓친 조건이 있어요'}</h3>
              <p className="outcome">{feedback.result.outcome}</p>
              {feedback.result.questions.map((r) => {
                const qq = item.kind === 'scenario' ? item.scenario.questions.find((x) => x.id === r.questionId) : undefined;
                return (
                  <div key={r.questionId} className="qresult">
                    <p className="qhead">
                      {r.correct ? '✓' : '✕'} {qq?.prompt}
                    </p>
                    {qq && <Choices name={qq.prompt} choices={qq.choices} required={qq.requiredSelectionCount} selected={r.selected} onChange={() => {}} disabled correctIds={r.correctChoiceIds} />}
                    {r.missed.map((m) => (
                      <p key={m} className="missed">
                        ↳ <SignalText text={m} />
                      </p>
                    ))}
                    <p className="explain">
                      <SignalText text={r.explanation} />
                    </p>
                  </div>
                );
              })}
              {feedback.mastery.length > 0 && (
                <ul className="mastery-chips" aria-label="개념 상태">
                  {feedback.mastery.map((m) => (
                    <li key={m.conceptId} className={`chip ${m.state}`}>
                      {m.title}: {m.label}
                    </li>
                  ))}
                </ul>
              )}
            </>
          ) : (
            <>
              <h3 className={feedback.result.correct ? 'ok' : 'ng'}>{feedback.result.correct ? '✓ 정답이에요' : '✕ 다시 볼 문항이에요'}</h3>
              {item.kind === 'bank' && (
                <Choices name="결과" choices={item.item.choices} required={item.item.requiredSelectionCount} selected={feedback.result.selected} onChange={() => {}} disabled correctIds={feedback.result.correctChoiceIds} />
              )}
              <p className="small muted">{feedback.result.explanationLabel}</p>
              <p className="explain">
                <SignalText text={feedback.result.explanation} />
              </p>
            </>
          )}
          <button type="button" className="link" onClick={() => setShowSources(!showSources)} aria-expanded={showSources}>
            근거와 출처 {showSources ? '접기' : '펼치기'}
          </button>
          {showSources && feedback.result.kind === 'scenario' && feedback.result.legal && (
            <div className="legal small" data-testid="legal-refs">
              <p className="muted">
                법령 대조: {feedback.result.legal.checkedBy} ({feedback.result.legal.checkedAt}) · 법규 전문가 검수 전이에요.
              </p>
              <ul>
                {feedback.result.legal.refs.map((r) => (
                  <li key={r.sourceId + r.article}>
                    <strong>{r.article}</strong> “{r.quote}”
                  </li>
                ))}
              </ul>
            </div>
          )}
          {showSources && (
            <ul className="sources small">
              {feedback.result.sources.map((s) => (
                <li key={s.id}>
                  {s.url ? (
                    <a href={s.url} target="_blank" rel="noreferrer">
                      {s.title}
                    </a>
                  ) : (
                    s.title
                  )}
                  {s.verification === 'not_fetched_needs_check' && <span className="muted"> · 조문 대조 필요</span>}
                </li>
              ))}
            </ul>
          )}
          <div className="row">
            {feedback.result.kind === 'scenario' && feedback.result.variantAvailable && item.kind === 'scenario' && (
              <button type="button" className="btn" disabled={busy} onClick={() => sessionId && loadNext(sessionId, item.scenario.id)} data-testid="retry-variant">
                조건이 바뀐 장면으로 재도전
              </button>
            )}
            <button type="button" className="btn primary" disabled={busy} onClick={() => sessionId && loadNext(sessionId)} data-testid="next">
              다음
            </button>
          </div>
          <button
            type="button"
            className="link small"
            disabled={reported}
            onClick={async () => {
              await api.report({ itemKind: item.kind, itemId: item.kind === 'scenario' ? item.scenario.id : item.item.id, reason: 'learner_report' }).catch(() => {});
              setReported(true);
            }}
          >
            {reported ? '신고했어요. 고마워요!' : '문항·그림 오류 신고'}
          </button>
        </section>
      )}

      {!item && !done && !error && <p className="muted">불러오는 중…</p>}
    </div>
  );
}
