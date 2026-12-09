import { useEffect, useState } from 'react';
import { Link } from 'react-router';
import { getVariant } from '../../content/loader';
import { npcById } from '../../content/npcs';
import { Card, NpcAvatar, Pill, ProgressBar } from '../../components/ui';
import { Room } from '../../components/Room';
import { deviceTimezone, localDateOf } from '../../domain/dates';
import { todaysEvent } from '../../domain/events';
import { getDB } from '../../services/storage/db';
import type { MissionSession } from '../../domain/mission-machine';
import { dueCount, gameTotals, namePlate, nextMission, weekStrip } from '../../app/selectors';
import { useAppData } from '../../app/useAppData';

const WEEKDAY = ['일', '월', '화', '수', '목', '금', '토'];

export function HomePage() {
  const { data } = useAppData();
  const [active, setActive] = useState<MissionSession | null>(null);
  useEffect(() => {
    getDB()
      .sessions.where('status')
      .equals('active')
      .toArray()
      .then((l) => setActive(l.sort((a, b) => b.updatedAtUtc.localeCompare(a.updatedAtUtc))[0] ?? null))
      .catch(() => {});
  }, []);
  if (!data) return <p aria-busy="true">불러오는 중…</p>;
  const now = new Date().toISOString();
  const tz = deviceTimezone();
  const today = localDateOf(now, tz);
  const next = nextMission(data);
  const isNew = data.progress.length === 0 && data.attempts.length === 0;
  const due = dueCount(data, now);
  const t = gameTotals(data);
  const week = weekStrip(data, today);
  const firstVariant = next ? getVariant(next.variants[0]!.id)?.variant : undefined;
  const lastZoneProgress = next ? data.progress.filter((p) => p.missionId < next.id).sort((a, b) => a.missionId.localeCompare(b.missionId)).at(-1) : undefined;
  const ev = next && firstVariant ? todaysEvent({ zoneId: next.zoneId, npcId: firstVariant.npcId, weekday: new Date().getDay(), lastSlots: lastZoneProgress?.lastSlots, lastZoneId: lastZoneProgress ? next.zoneId : undefined }) : null;

  return (
    <div className="home">
      {isNew ? (
        <Card className="welcome">
          <h1 className="title">새 동네에 오신 걸 환영해요</h1>
          <p>하루 한 편, 영어로 짧게 말하며 이웃과 친해지는 게임이에요. 가입 없이 바로 시작해요.</p>
        </Card>
      ) : null}

      {active && active.missionId !== next?.id ? (
        <Card className="resume">
          <p>진행 중인 미션이 있어요.</p>
          <Link className="btn btn-secondary" to={`/mission/${active.missionId}`}>이어하기</Link>
        </Card>
      ) : null}

      {next && ev && firstVariant ? (
        <Card className="today-event">
          <p className="eyebrow">오늘의 사건 · Lv{next.level}</p>
          <div className="npc-line">
            <NpcAvatar id={firstVariant.npcId} />
            <div className="bubble">
              <div className="bubble-name">{npcById(firstVariant.npcId).nameKo}</div>
              <p>{ev.lineKo}</p>
            </div>
          </div>
          <h2 className="h2">{next.titleKo}</h2>
          <Link className="btn btn-primary btn-block" to={`/mission/${next.id}`}>
            {active?.missionId === next.id ? '이어서 하기' : isNew ? '첫 미션 시작 (약 1분이면 첫 문장)' : '오늘 1편 시작'}
          </Link>
        </Card>
      ) : (
        <Card title="모든 미션을 열었어요">
          <p>복습으로 오래 기억해 보세요. 다른 미션을 다시 할 수도 있어요.</p>
          <Link className="btn btn-secondary" to="/town">마을 지도</Link>
        </Card>
      )}

      <Card title="복습">
        {due > 0 ? (
          <>
            <p>지금 복습하기 좋은 표현이 {due}개 있어요. 밀려도 벌점은 없어요.</p>
            <Link className="btn btn-secondary" to="/review">2~3분 복습</Link>
          </>
        ) : (
          <p className="muted">지금 예정된 복습이 없어요.</p>
        )}
      </Card>

      <Card title="이번 주 학습">
        <ol className="week" aria-label="최근 7일 학습한 날">
          {week.map((d) => (
            <li key={d.date} className={d.active ? 'on' : ''}>
              <span aria-hidden="true">{d.active ? '●' : '○'}</span>
              <span className="small">{WEEKDAY[new Date(`${d.date}T12:00:00Z`).getUTCDay()]}</span>
              <span className="sr-only">{d.date} {d.active ? '학습함' : '기록 없음'}</span>
            </li>
          ))}
        </ol>
        <p className="small muted">미션 완료나 서로 다른 연습·복습 3개를 한 날이 표시돼요.</p>
      </Card>

      <Card title="내 방">
        <Room inventory={data.inventory} namePlate={namePlate(data)} />
        <div className="stats-row">
          <Pill>탐험 등급 {t.tier}</Pill>
          <Pill>{t.xp} XP</Pill>
          <Pill>🪙 {t.coins}</Pill>
        </div>
        <ProgressBar value={t.xp % t.tierStep} max={t.tierStep} label="다음 탐험 등급까지" />
        <p className="small muted">탐험 등급은 활동 보상이에요. 영어 실력 점수가 아니에요.</p>
      </Card>
    </div>
  );
}
