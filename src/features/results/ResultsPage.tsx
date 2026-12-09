import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router';
import { getCurriculum, getMission, getVariant, orderedMissions } from '../../content/loader';
import { Card, NpcAvatar, Pill } from '../../components/ui';
import { turnKey, type MissionSession } from '../../domain/mission-machine';
import type { RewardEntry } from '../../domain/types';
import { getDB } from '../../services/storage/db';
import { useSettings } from '../../app/settings';

export function ResultsPage() {
  const { sessionId = '' } = useParams();
  const [session, setSession] = useState<MissionSession | null | undefined>(undefined);
  const [rewards, setRewards] = useState<RewardEntry[]>([]);
  const [badges, setBadges] = useState<string[]>([]);
  const { reducedMotion } = useSettings();

  useEffect(() => {
    (async () => {
      const db = getDB();
      const s = await db.sessions.get(sessionId);
      setSession(s ?? null);
      if (!s) return;
      setRewards((await db.rewards.toArray()).filter((r) => r.ref?.startsWith(s.id)));
      const t0 = Date.parse(s.startedAtUtc);
      setBadges((await db.badges.toArray()).filter((b) => Date.parse(b.awardedAtUtc) >= t0).map((b) => b.id));
    })();
  }, [sessionId]);

  if (session === undefined) return <p aria-busy="true">불러오는 중…</p>;
  if (!session || session.status !== 'completed') {
    return (
      <Card title="결과를 찾지 못했어요">
        <Link to="/">홈으로</Link>
      </Card>
    );
  }
  const mission = getMission(session.missionId)!;
  const c = getCurriculum();
  const conv = session.stages.filter((s) => s.type === 'conversation' && s.variantId);
  const final = conv.at(-1)!;
  const variant = getVariant(final.variantId!)!.variant;
  const xp = rewards.reduce((a, r) => a + r.xp, 0);
  const coins = rewards.reduce((a, r) => a + r.coins, 0);
  const next = orderedMissions().find((m) => m.prerequisites.includes(mission.id));
  const res = session.result!;

  return (
    <div className={`results ${reducedMotion ? '' : 'celebrate'}`}>
      <Card>
        <p className="eyebrow">미션 완료 · Lv{mission.level}</p>
        <h1 className="title">{mission.titleKo}</h1>
        <div className="npc-line">
          <NpcAvatar id={variant.npcId} />
          <p className="bubble">이웃과의 관계가 한 칸 가까워졌어요. 마을 지도에 변화가 생겼어요.</p>
        </div>
        {mission.id === 'M01' && typeof variant.taskValues.name === 'string' ? (
          <p className="notice good">🏠 문패가 생겼어요: <strong>{variant.taskValues.name}의 집</strong> (마지막 대화의 게임 속 이름)</p>
        ) : null}
      </Card>

      <Card title="게임 보상 (탐험)">
        {rewards.length ? (
          <p className="big">
            +{xp} XP{coins ? ` · +${coins} 코인` : ''}
          </p>
        ) : (
          <p className="muted">이번 플레이는 보상이 없어요 (이미 받은 보상이거나 오늘 추가 연습 보상 3회를 다 받았어요).</p>
        )}
        {badges.length ? (
          <p>
            새 배지: {badges.map((b) => c.badges.find((x) => x.id === b)?.titleKo ?? b).join(', ')}
          </p>
        ) : null}
        <p className="small muted">XP는 참여 보상이에요. 회화 실력 기록은 ‘실력’ 탭에 따로 쌓여요.</p>
      </Card>

      <Card title="해결한 조건">
        <ul className="turn-results">
          {variant.turns.map((t) => {
            const ts = session.turns[turnKey(variant.id, t.id)];
            const tone = ts?.firstEligible ? 'good' : ts?.firstOutcome === 'inconclusive' ? 'muted' : 'neutral';
            const label = ts?.firstEligible
              ? '도움 없이 음성으로 확인'
              : ts?.firstOutcome === 'inconclusive'
                ? '측정 미완료 (지원 표현 밖)'
                : ts?.hintUsed || ts?.subtitleUsed
                  ? '도움을 받아 해결'
                  : '해결 (음성 기록 아님 또는 재시도)';
            return (
              <li key={t.id}>
                <span>{t.goalKo}</span> <Pill tone={tone}>{label}</Pill>
              </li>
            );
          })}
        </ul>
        {mission.kind === 'gate' ? (
          res.stampEarned ? (
            <p className="notice good">🏅 실전 스탬프! 모든 목표를 첫 응답에서 도움 없이 음성으로 확인했어요. (앱 미션 안의 음성 응답 확인이에요)</p>
          ) : (
            <p className="notice">
              {next ? '다음 지역은 열렸어요.' : '관문을 마쳤어요.'} 실전 스탬프는 모든 목표를 첫 응답에서 도움 없이 음성으로 말했을 때 받아요.
              {res.unmeasuredTurns ? ` 측정 미완료 ${res.unmeasuredTurns}건은 실패로 세지 않아요.` : ''}
            </p>
          )
        ) : null}
      </Card>

      <Card title="내일 예고">
        {next ? <p>다음 사건: <strong>{next.titleKo}</strong></p> : <p>MVP의 모든 미션을 열었어요! 복습으로 오래 기억해요.</p>}
        <div className="row wrap">
          <Link className="btn btn-primary" to="/">홈으로</Link>
          <Link className="btn btn-secondary" to={`/mission/${mission.id}`}>조건 바꿔 다시 하기</Link>
        </div>
      </Card>
    </div>
  );
}
