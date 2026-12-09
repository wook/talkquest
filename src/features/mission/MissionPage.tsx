import { useCallback, useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router';
import { getCurriculum, getMission, getVariant, orderedMissions } from '../../content/loader';
import { Button, Card } from '../../components/ui';
import { deviceTimezone, localDateOf } from '../../domain/dates';
import { APP_CONFIG } from '../../domain/game-config';
import { advance, createSession, currentStage, isFinalConversationDone, skipStage, type MissionSession } from '../../domain/mission-machine';
import { dueCards } from '../../domain/review';
import { uuid } from '../../services/ids';
import { getDB } from '../../services/storage/db';
import { abandonSession, commitMissionTurn, getActiveSession, saveSession } from '../../services/storage/repo';
import { requestSync } from '../../services/sync/client';
import { ReviewRunner } from '../review/ReviewRunner';
import { ConversationStage } from './ConversationStage';
import { ChangeStage, EventStage, ToolsStage } from './Stages';
import type { MissionProgress, ReviewCard } from '../../domain/types';

export function MissionPage() {
  const { missionId = '' } = useParams();
  const navigate = useNavigate();
  const mission = getMission(missionId);
  const [session, setSession] = useState<MissionSession | null>(null);
  const [locked, setLocked] = useState(false);
  const [lastProgress, setLastProgress] = useState<MissionProgress | undefined>();
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!mission) return;
    let alive = true;
    (async () => {
      const db = getDB();
      const done = new Set((await db.progress.toArray()).map((p) => p.missionId));
      if (!mission.prerequisites.every((p) => done.has(p))) {
        if (alive) setLocked(true);
        return;
      }
      const prevZoneMission = orderedMissions().filter((m) => m.zoneId === mission.zoneId && done.has(m.id)).at(-1);
      if (prevZoneMission) setLastProgress(await db.progress.get(prevZoneMission.id));
      const c = getCurriculum();
      const existing = await getActiveSession(mission.id);
      if (existing && existing.contentVersion === c.contentVersion) {
        if (alive) setSession(existing);
        return;
      }
      if (existing) await abandonSession(existing.id); // content changed: keep the old record, start fresh
      const progress = await db.progress.get(mission.id);
      const now = new Date().toISOString();
      const due = dueCards(await db.cards.toArray(), now, APP_CONFIG.missionRecallLimit);
      const s = createSession({
        id: uuid(),
        mission,
        playCount: progress?.completions ?? 0,
        replay: !!progress,
        recallSkillIds: due.map((d) => d.skillId),
        contentVersion: c.contentVersion,
        ruleVersion: c.ruleVersion,
        now,
        variantsById: (id) => getVariant(id)?.variant,
      });
      await saveSession(s);
      if (alive) setSession(s);
    })().catch((e: unknown) => setError(e instanceof Error ? e.message : String(e)));
    return () => {
      alive = false;
    };
  }, [mission]);

  const onSession = useCallback((next: MissionSession, persist = true) => {
    setSession(next);
    if (persist) void saveSession(next);
  }, []);

  const variantOf = useCallback((id: string) => getVariant(id)?.variant, []);

  const goNext = useCallback(async () => {
    if (!session) return;
    const now = new Date().toISOString();
    const next = advance(session, variantOf, now);
    if (currentStage(next).type === 'result' && isFinalConversationDone(next, variantOf)) {
      const tz = deviceTimezone();
      await commitMissionTurn({ draft: null, session: next, completeNow: true, nowIso: now, localDate: localDateOf(now, tz) });
      requestSync();
      navigate(`/results/${next.id}`, { replace: true });
      return;
    }
    onSession(next);
  }, [session, variantOf, onSession, navigate]);

  if (!mission) {
    return (
      <Card title="미션을 찾지 못했어요">
        <Link to="/town">마을로 가기</Link>
      </Card>
    );
  }
  if (locked) {
    return (
      <Card title="아직 열리지 않은 미션이에요">
        <p>앞 미션을 먼저 완료하면 열려요. 힌트나 텍스트로 완료해도 괜찮아요.</p>
        <Link className="btn btn-primary" to="/town">마을 지도 보기</Link>
      </Card>
    );
  }
  if (error) return <Card title="불러오지 못했어요"><p>{error}</p></Card>;
  if (!session) return <p aria-busy="true">불러오는 중…</p>;

  const stage = currentStage(session);
  const learningVariantId = session.stages.find((s) => s.type === 'conversation')?.variantId ?? mission.variants[0]!.id;

  return (
    <div className="mission" data-stage={stage.type}>
      <nav className="mission-top" aria-label="미션 진행">
        <Link to="/" className="back">← 홈 (진행은 저장돼요)</Link>
        <ol className="stage-dots" aria-label={`단계 ${session.stageIndex + 1} / ${session.stages.length}`}>
          {session.stages.map((_s, i) => (
            <li key={i} className={i < session.stageIndex ? 'done' : i === session.stageIndex ? 'now' : ''} aria-hidden="true" />
          ))}
        </ol>
      </nav>
      {stage.type === 'recall' ? (
        <RecallStage session={session} onDone={() => onSession(skipStage(session, new Date().toISOString()))} />
      ) : stage.type === 'event' ? (
        <EventStage mission={mission} variantId={learningVariantId} onNext={() => void goNext()} lastSlots={lastProgress?.lastSlots} lastZoneId={lastProgress ? mission.zoneId : undefined} replay={session.replay} />
      ) : stage.type === 'tools' && stage.variantId ? (
        <ToolsStage mission={mission} variantId={stage.variantId} onNext={() => void goNext()} />
      ) : stage.type === 'conversation' && stage.variantId ? (
        <ConversationStage
          session={session}
          role={stage.role ?? 'learning'}
          variantId={stage.variantId}
          onSession={onSession}
          onAdvance={() => void goNext()}
          skippable={stage.skippable}
          onSkip={() => onSession(skipStage(session, new Date().toISOString()))}
        />
      ) : stage.type === 'change' && stage.variantId ? (
        <ChangeStage variantId={stage.variantId} onNext={() => void goNext()} />
      ) : (
        <Card title="거의 다 왔어요">
          <Button onClick={() => void goNext()}>결과 보기</Button>
        </Card>
      )}
    </div>
  );
}

function RecallStage({ session, onDone }: { session: MissionSession; onDone: () => void }) {
  const [cards, setCards] = useState<ReviewCard[] | null>(null);
  const [reached, setReached] = useState<Set<string>>(new Set());
  useEffect(() => {
    (async () => {
      const db = getDB();
      const all = await db.cards.bulkGet(session.recallSkillIds);
      setCards(all.filter((x): x is NonNullable<typeof x> => !!x));
      setReached(new Set((await db.progress.toArray()).map((p) => p.missionId)));
    })();
  }, [session.recallSkillIds]);
  if (!cards) return <p aria-busy="true">불러오는 중…</p>;
  return (
    <div>
      <ReviewRunner title="어제의 기억" cards={cards} reachedMissionIds={reached} sessionId={session.id} onDone={() => { requestSync(); onDone(); }} />
      <Button variant="ghost" onClick={onDone}>복습 건너뛰고 오늘의 사건으로</Button>
    </div>
  );
}
