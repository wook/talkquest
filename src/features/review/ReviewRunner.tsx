import { useEffect, useMemo, useRef, useState } from 'react';
import { getCurriculum, skillTitle } from '../../content/loader';
import { npcById } from '../../content/npcs';
import { Button, Card, NpcAvatar, Pill } from '../../components/ui';
import { deviceTimezone, localDateOf } from '../../domain/dates';
import { pickReviewTurn } from '../../domain/review-pick';
import type { AttemptOutcome, ReviewCard } from '../../domain/types';
import { uuid } from '../../services/ids';
import { commitReviewAttempt, markReviewSessionComplete, recordExposureNow } from '../../services/storage/repo';
import { useSettings } from '../../app/settings';
import { feedbackFor, judge, type SubmissionInput } from '../mission/judge';
import { ResponsePanel } from '../mission/ResponsePanel';
import { useVoice } from '../mission/useVoice';

/**
 * Due-card review ("어제의 기억" / 2~3분 복습). Answers are hidden first; opening the example
 * is recorded as help and still refreshes exposure. No penalty for overdue cards.
 */
export function ReviewRunner({ cards, reachedMissionIds, sessionId, onDone, title }: { cards: ReviewCard[]; reachedMissionIds: Set<string>; sessionId: string; onDone: (summary: { done: number; xp: number }) => void; title: string }) {
  const [index, setIndex] = useState(0);
  const [xp, setXp] = useState(0);
  const [done, setDone] = useState(0);
  const card = cards[index];
  const finish = async () => {
    const now = new Date().toISOString();
    await markReviewSessionComplete(localDateOf(now, deviceTimezone()), now);
    onDone({ done, xp });
  };
  if (!card) {
    return (
      <Card title={title}>
        <p>복습할 카드가 없어요.</p>
        <Button onClick={() => void finish()}>계속</Button>
      </Card>
    );
  }
  return (
    <div>
      <p className="eyebrow">
        {title} · {index + 1}/{cards.length}
      </p>
      <ReviewCardView
        key={`${card.skillId}-${index}`}
        card={card}
        rotation={card.intervalStep + index}
        reached={reachedMissionIds}
        sessionId={sessionId}
        onResolved={(r) => {
          setXp((x) => x + r.xp);
          setDone((d) => d + (r.completed ? 1 : 0));
        }}
        onNext={() => (index + 1 < cards.length ? setIndex(index + 1) : void finish())}
        isLast={index + 1 >= cards.length}
      />
    </div>
  );
}

function ReviewCardView({ card, rotation, reached, sessionId, onResolved, onNext, isLast }: { card: ReviewCard; rotation: number; reached: Set<string>; sessionId: string; onResolved: (r: { xp: number; completed: boolean }) => void; onNext: () => void; isLast: boolean }) {
  const { settings } = useSettings();
  const voice = useVoice({ muted: !settings.soundOn, rate: settings.ttsRate });
  const c = getCurriculum();
  const item = useMemo(() => pickReviewTurn(c, card.skillId, reached, rotation), [c, card.skillId, reached, rotation]);
  const dueAtStart = useRef(Date.parse(card.dueAt) <= Date.now() ? card.dueEventId : null);
  const [hint, setHint] = useState(false);
  const [subtitle, setSubtitle] = useState(false);
  const [submissions, setSubmissions] = useState(0);
  const [resolved, setResolved] = useState(false);
  const [feedback, setFeedback] = useState<{ outcome: AttemptOutcome; message: string } | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (item) void voice.playNpc(item.turn.npcTextEn);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [item?.turn.id, item?.variant.id]);

  if (!item) {
    return (
      <Card>
        <p>“{skillTitle(card.skillId)}” 복습 문장을 찾지 못했어요.</p>
        <Button onClick={onNext}>다음</Button>
      </Card>
    );
  }
  const { turn, variant, mission } = item;
  const npc = npcById(variant.npcId);

  const save = async (sub: SubmissionInput | null, outcome: AttemptOutcome, technicalError?: string) => {
    const now = new Date().toISOString();
    const tz = deviceTimezone();
    const judged = outcome !== 'repair_request' && outcome !== 'technical_error';
    const r = await commitReviewAttempt({
      draft: {
        id: uuid(),
        sessionId,
        missionId: mission.id,
        variantId: variant.id,
        variantPool: variant.pool,
        turnId: turn.id,
        skillId: turn.skillId,
        context: 'review',
        contentVersion: c.contentVersion,
        ruleVersion: c.ruleVersion,
        createdAtUtc: now,
        timezone: tz,
        localDate: localDateOf(now, tz),
        inputMode: sub?.inputMode ?? (outcome === 'self_reported' ? 'self_report' : voice.provider.inputMode === 'demo' ? 'demo' : 'stt'),
        originalTranscript: sub?.originalTranscript,
        submittedText: sub?.submittedText,
        transcriptEdited: sub?.transcriptEdited ?? false,
        hintUsed: hint,
        englishSubtitleUsed: subtitle,
        translationUsed: false,
        ttsAvailable: voice.ttsAvailable === true,
        technicalError,
        outcome,
        firstSubmission: judged && submissions === 0,
      },
      exampleShown: hint,
      nowIso: now,
      localDate: localDateOf(now, tz),
      dueEventAtStart: dueAtStart.current,
    });
    if (judged) setSubmissions((n) => n + 1);
    return r;
  };

  const onSubmit = async (sub: SubmissionInput) => {
    if (busy) return;
    setBusy(true);
    try {
      const j = judge(turn, sub.submittedText);
      const r = await save(sub, j.outcome);
      if (j.outcome === 'repair_request') {
        setFeedback({ outcome: j.outcome, message: '다시 들려줄게요.' });
        await voice.playNpc(turn.npcTextEn, j.repairId === 'slower');
        voice.dispatch({ type: 'RETRY' });
        return;
      }
      setFeedback({ outcome: j.outcome, message: feedbackFor(turn, j.outcome) });
      if (j.outcome === 'supported_match') {
        setResolved(true);
        onResolved({ xp: r.reward?.xp ?? 0, completed: r.completedDue });
      }
    } finally {
      setBusy(false);
    }
  };

  const selfReport = async () => {
    if (!hint) {
      setHint(true);
      await recordExposureNow(turn.skillId, new Date().toISOString());
      return;
    }
    const r = await save(null, 'self_reported');
    setResolved(true);
    setFeedback({ outcome: 'self_reported', message: '스스로 확인으로 기록했어요. 음성 실전 기록과는 따로 저장돼요.' });
    onResolved({ xp: r.reward?.xp ?? 0, completed: r.completedDue });
  };

  return (
    <Card className="review-card">
      <div className="turn-head">
        <Pill tone="info">{c.skills.find((s) => s.id === card.skillId)?.titleKo ?? card.skillId}</Pill>
        {Date.parse(card.dueAt) < Date.now() - 86_400_000 ? <span className="small muted">지금 다시 해 보기 좋은 때예요</span> : null}
      </div>
      <div className="npc-line">
        <NpcAvatar id={variant.npcId} />
        <div className="bubble">
          <div className="bubble-name">{npc.nameKo}</div>
          {subtitle ? <p className="en" lang="en">{turn.npcTextEn}</p> : <p className="muted">(영어 자막 숨김)</p>}
          <div className="row wrap">
            <Button variant="ghost" onClick={() => void voice.playNpc(turn.npcTextEn)}>🔊 다시 듣기</Button>
            {!subtitle ? <Button variant="ghost" onClick={() => setSubtitle(true)}>자막 보기</Button> : null}
          </div>
        </div>
      </div>
      <div className="goal">
        <span className="goal-label">할 일</span> {turn.goalKo}
      </div>
      {hint ? (
        <div className="model">
          <span className="small muted">예문</span>
          <p className="en big" lang="en">{turn.modelAnswerEn}</p>
        </div>
      ) : (
        <Button variant="secondary" onClick={() => { setHint(true); void recordExposureNow(turn.skillId, new Date().toISOString()); }}>
          💡 예문 보기 <span className="small">(도움 사용으로 기록)</span>
        </Button>
      )}
      <div aria-live="polite" className="feedback-region">
        {feedback ? (
          <div className={`feedback fb-${feedback.outcome}`}>
            <p>{feedback.message}</p>
          </div>
        ) : null}
      </div>
      {resolved ? (
        <Button className="btn-block" onClick={onNext}>{isLast ? '복습 마치기' : '다음 카드'}</Button>
      ) : (
        <>
          <ResponsePanel voice={voice} disabled={busy} onSubmit={(s) => void onSubmit(s)} onTechnical={(code) => void save(null, 'technical_error', code)} resetKey={`${card.skillId}`} />
          {!voice.sttAvailable ? (
            <Button variant="ghost" onClick={() => void selfReport()}>
              {hint ? '예문처럼 말했어요 (자가 확인)' : '소리 내어 말해 보고 예문과 비교하기'}
            </Button>
          ) : null}
        </>
      )}
    </Card>
  );
}
