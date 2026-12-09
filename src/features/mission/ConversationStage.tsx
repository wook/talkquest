import { useEffect, useRef, useState } from 'react';
import { getCurriculum, getVariant } from '../../content/loader';
import type { Turn, Variant } from '../../content/schema';
import { npcById } from '../../content/npcs';
import { Button, NpcAvatar, Pill } from '../../components/ui';
import { deviceTimezone, localDateOf } from '../../domain/dates';
import { applyResult, isFirstSubmission, markHelp, turnKey, type MissionSession } from '../../domain/mission-machine';
import { isEvidenceEligible } from '../../domain/evidence';
import { uuid } from '../../services/ids';
import { commitMissionTurn, recordExposureNow, type AttemptDraft } from '../../services/storage/repo';
import { useSettings } from '../../app/settings';
import { feedbackFor, judge, type SubmissionInput } from './judge';
import { ResponsePanel } from './ResponsePanel';
import { useVoice } from './useVoice';
import type { AttemptOutcome } from '../../domain/types';

interface Feedback {
  outcome: AttemptOutcome;
  message: string;
  npcLine?: string;
}

export function ConversationStage({
  session,
  role,
  variantId,
  onSession,
  onAdvance,
  onSkip,
  skippable,
}: {
  session: MissionSession;
  role: 'learning' | 'checkpoint';
  variantId: string;
  onSession: (s: MissionSession, persist?: boolean) => void;
  onAdvance: () => void;
  onSkip?: () => void;
  skippable?: boolean;
}) {
  const found = getVariant(variantId);
  if (!found) return <p>콘텐츠를 찾지 못했어요.</p>;
  const { variant } = found;
  const turn = variant.turns[session.turnIndex];
  if (!turn) return null;
  return (
    <TurnView
      key={turnKey(variant.id, turn.id)}
      session={session}
      variant={variant}
      turn={turn}
      role={role}
      onSession={onSession}
      onAdvance={onAdvance}
      onSkip={skippable ? onSkip : undefined}
    />
  );
}

function TurnView({
  session,
  variant,
  turn,
  role,
  onSession,
  onAdvance,
  onSkip,
}: {
  session: MissionSession;
  variant: Variant;
  turn: Turn;
  role: 'learning' | 'checkpoint';
  onSession: (s: MissionSession, persist?: boolean) => void;
  onAdvance: () => void;
  onSkip?: () => void;
}) {
  const { settings } = useSettings();
  const voice = useVoice({ muted: !settings.soundOn, rate: settings.ttsRate });
  const key = turnKey(variant.id, turn.id);
  const ts = session.turns[key]!;
  const [feedback, setFeedback] = useState<Feedback | null>(ts.resolved ? { outcome: 'supported_match', message: turn.feedbackKo.match, npcLine: turn.npcAfterSuccessEn } : null);
  const [busy, setBusy] = useState(false);
  const [showAlternatives, setShowAlternatives] = useState(false);
  const sessionRef = useRef(session);
  sessionRef.current = session;
  const npc = npcById(variant.npcId);
  const c = getCurriculum();
  const isLast = session.turnIndex === variant.turns.length - 1;

  // NPC speaks when the turn opens (TTS ends before any listening; STT needs a separate tap)
  useEffect(() => {
    if (!ts.resolved) void voice.playNpc(turn.npcTextEn);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key]);

  // no English voice on this device -> subtitle practice (recorded as subtitle use, no listening evidence)
  useEffect(() => {
    if (voice.ttsAvailable === false && !sessionRef.current.turns[key]?.subtitleUsed && !ts.resolved) void showHelp('subtitle');
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [voice.ttsAvailable, key]);

  const showHelp = async (help: 'hint' | 'subtitle') => {
    const now = new Date().toISOString();
    onSession(markHelp(sessionRef.current, key, help, now));
    if (help === 'hint') await recordExposureNow(turn.skillId, now);
  };

  const buildDraft = (sub: SubmissionInput | null, outcome: AttemptOutcome, extra: Partial<AttemptDraft>, current: MissionSession): AttemptDraft => {
    const now = new Date().toISOString();
    const tz = deviceTimezone();
    const t = current.turns[key]!;
    const judged = outcome !== 'repair_request' && outcome !== 'technical_error';
    return {
      id: uuid(),
      sessionId: current.id,
      missionId: current.missionId,
      variantId: variant.id,
      variantPool: variant.pool,
      turnId: turn.id,
      skillId: turn.skillId,
      context: current.replay ? 'practice' : 'mission',
      contentVersion: c.contentVersion,
      ruleVersion: c.ruleVersion,
      createdAtUtc: now,
      timezone: tz,
      localDate: localDateOf(now, tz),
      inputMode: sub?.inputMode ?? (voice.provider.inputMode === 'demo' ? 'demo' : 'stt'),
      originalTranscript: sub?.originalTranscript,
      submittedText: sub?.submittedText,
      transcriptEdited: sub?.transcriptEdited ?? false,
      hintUsed: t.hintUsed,
      englishSubtitleUsed: t.subtitleUsed,
      translationUsed: t.translationUsed,
      ttsAvailable: voice.ttsAvailable === true,
      outcome,
      firstSubmission: judged && isFirstSubmission(current, key),
      ...extra,
    };
  };

  const onSubmit = async (sub: SubmissionInput) => {
    if (busy) return;
    setBusy(true);
    voice.dispatch({ type: 'SUBMIT' });
    try {
      const j = judge(turn, sub.submittedText);
      const current = sessionRef.current;
      const draft = buildDraft(sub, j.outcome, { matchedIntent: j.matchedIntent, matchedSlots: j.matchedSlots }, current);
      const eligible = isEvidenceEligible(draft);
      const now = draft.createdAtUtc;
      const next = applyResult(current, key, j.outcome, eligible, now);
      await commitMissionTurn({ draft, session: next, completeNow: false, nowIso: now, localDate: draft.localDate });
      onSession(next, false);
      voice.dispatch({ type: 'FEEDBACK' });
      if (j.outcome === 'repair_request') {
        setFeedback({ outcome: j.outcome, message: j.repairId === 'slower' ? '천천히 다시 들려줄게요. 이 턴은 그대로예요.' : '다시 들려줄게요. 이 턴은 그대로예요.' });
        await voice.playNpc(turn.npcTextEn, j.repairId === 'slower');
        voice.dispatch({ type: 'RETRY' });
      } else if (j.outcome === 'supported_match') {
        setFeedback({ outcome: j.outcome, message: feedbackFor(turn, j.outcome), npcLine: turn.npcAfterSuccessEn });
        await voice.playNpc(turn.npcAfterSuccessEn);
      } else {
        setFeedback({ outcome: j.outcome, message: feedbackFor(turn, j.outcome) });
      }
    } finally {
      setBusy(false);
    }
  };

  const onTechnical = async (code: string) => {
    const current = sessionRef.current;
    const draft = buildDraft(null, 'technical_error', { technicalError: code }, current);
    const next = applyResult(current, key, 'technical_error', false, draft.createdAtUtc);
    await commitMissionTurn({ draft, session: next, completeNow: false, nowIso: draft.createdAtUtc, localDate: draft.localDate });
    onSession(next, false);
  };

  const resolved = session.turns[key]?.resolved;
  const subtitleOn = ts.subtitleUsed;
  const answerVisible = ts.hintUsed;

  return (
    <div className="turn">
      <div className="turn-head">
        <Pill tone={role === 'checkpoint' ? 'info' : 'neutral'}>{role === 'checkpoint' ? '조건 바꿔 말하기' : '연습 대화'}</Pill>
        <span className="small muted">
          {session.turnIndex + 1} / {variant.turns.length}
        </span>
      </div>

      <div className="npc-line">
        <NpcAvatar id={variant.npcId} />
        <div className="bubble">
          <div className="bubble-name">{npc.nameKo}</div>
          {subtitleOn ? <p className="en" lang="en">{turn.npcTextEn}</p> : <p className="muted">(영어 자막 숨김)</p>}
          <div className="row wrap">
            <Button variant="ghost" onClick={() => void voice.playNpc(turn.npcTextEn)} aria-label="상대 말 다시 듣기">🔊 다시 듣기</Button>
            <Button variant="ghost" onClick={() => void voice.playNpc(turn.npcTextEn, true)}>🐢 천천히</Button>
            {!subtitleOn ? (
              <Button variant="ghost" onClick={() => void showHelp('subtitle')}>자막 보기</Button>
            ) : null}
          </div>
          {voice.ttsAvailable === false ? <p className="small warn">이 기기에서 영어 음성을 찾지 못했어요. 자막으로 연습해요(듣기 기록은 남지 않아요).</p> : null}
        </div>
      </div>

      <div className="goal">
        <span className="goal-label">할 일</span> {turn.goalKo}
      </div>

      <div className="answer-help">
        {answerVisible ? (
          <div className="model">
            <span className="small muted">예문</span>
            <p className="en big" lang="en">{turn.modelAnswerEn}</p>
            <Button variant="ghost" onClick={() => setShowAlternatives((x) => !x)} aria-expanded={showAlternatives}>
              다른 표현 {showAlternatives ? '접기' : '보기'}
            </Button>
            {showAlternatives ? (
              <ul className="alts" lang="en">
                {turn.matcher.accepted.map((a) => (
                  <li key={a}>{a}</li>
                ))}
              </ul>
            ) : null}
          </div>
        ) : (
          <Button variant="secondary" onClick={() => void showHelp('hint')}>
            💡 예문 보기 <span className="small">(도움 사용으로 기록)</span>
          </Button>
        )}
      </div>

      <div aria-live="polite" className="feedback-region">
        {feedback ? (
          <div className={`feedback fb-${feedback.outcome}`}>
            <strong>
              {feedback.outcome === 'supported_match' ? '✓ 확인했어요' : feedback.outcome === 'supported_mismatch' ? '↺ 조건과 달라요' : feedback.outcome === 'repair_request' ? '🔁 다시 듣기' : '？ 아직 확인 전'}
            </strong>
            <p>{feedback.message}</p>
            {feedback.npcLine ? (
              <p className="en" lang="en">
                {npc.nameKo}: “{feedback.npcLine}”
              </p>
            ) : null}
          </div>
        ) : null}
      </div>

      {resolved ? (
        <Button className="btn-block" onClick={onAdvance}>
          {isLast ? '다음으로' : '다음 대화'}
        </Button>
      ) : (
        <ResponsePanel voice={voice} disabled={busy} onSubmit={(s) => void onSubmit(s)} onTechnical={(code) => void onTechnical(code)} resetKey={key} />
      )}
      {onSkip && !resolved ? (
        <Button variant="ghost" onClick={onSkip}>연습 건너뛰고 관문 도전</Button>
      ) : null}
    </div>
  );
}
