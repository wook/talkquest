import { Link } from 'react-router';
import { getCurriculum, orderedMissions } from '../../content/loader';
import { NPCS } from '../../content/npcs';
import { Card, NpcAvatar, Pill } from '../../components/ui';
import { completedSet, isUnlocked, zoneProgress } from '../../app/selectors';
import { useAppData } from '../../app/useAppData';

const ZONE_STYLE: Record<string, { x: number; y: number; color: string; icon: string }> = {
  square: { x: 70, y: 70, color: '#f2c879', icon: '⛲' },
  cafe: { x: 230, y: 120, color: '#b9d39a', icon: '☕' },
  shop: { x: 110, y: 215, color: '#a9c6e8', icon: '🛍️' },
};

export function TownPage() {
  const { data } = useAppData();
  if (!data) return <p aria-busy="true">불러오는 중…</p>;
  const c = getCurriculum();
  const done = completedSet(data);
  const zones = zoneProgress(data);
  return (
    <div className="town">
      <Card title="마을 지도">
        <svg viewBox="0 0 320 290" className="map" role="img" aria-label={`마을 지도: ${zones.map((z) => `${z.zone.titleKo} ${z.done}/${z.total}`).join(', ')}`}>
          <rect x="0" y="0" width="320" height="290" rx="18" fill="#f6eedd" />
          <path d="M70 70 C150 80 180 100 230 120 M230 120 C200 170 160 200 110 215" stroke="#d9c7a3" strokeWidth="14" fill="none" strokeLinecap="round" />
          {zones.map(({ zone, done: d, total, unlocked }) => {
            const st = ZONE_STYLE[zone.id]!;
            return (
              <g key={zone.id} opacity={unlocked ? 1 : 0.45}>
                <circle cx={st.x} cy={st.y} r={46} fill={st.color} stroke="#fff" strokeWidth="4" />
                <text x={st.x} y={st.y - 6} textAnchor="middle" fontSize="24">{st.icon}</text>
                <text x={st.x} y={st.y + 16} textAnchor="middle" fontSize="12" fontWeight="700" fill="#3b2f2a">{zone.titleKo}</text>
                <text x={st.x} y={st.y + 31} textAnchor="middle" fontSize="11" fill="#3b2f2a">{d}/{total}</text>
                {d === total ? <text x={st.x + 34} y={st.y - 30} fontSize="18">🎉</text> : null}
              </g>
            );
          })}
        </svg>
      </Card>
      {c.zones.map((z) => (
        <Card key={z.id} title={z.titleKo}>
          <ol className="mission-list">
            {orderedMissions()
              .filter((m) => m.zoneId === z.id)
              .map((m) => {
                const isDone = done.has(m.id);
                const open = isUnlocked(m, done);
                return (
                  <li key={m.id} className={isDone ? 'done' : open ? 'open' : 'locked'}>
                    <span className="lv">Lv{m.level}</span>
                    <span className="mt">
                      {m.titleKo} {m.kind === 'gate' ? <Pill tone="info">관문</Pill> : null}
                    </span>
                    {open ? (
                      <Link className="btn btn-ghost" to={`/mission/${m.id}`} aria-label={`${m.titleKo} ${isDone ? '다시 하기' : '시작'}`}>
                        {isDone ? '✓ 다시' : '시작'}
                      </Link>
                    ) : (
                      <span className="muted small" aria-label="잠김">🔒</span>
                    )}
                  </li>
                );
              })}
          </ol>
        </Card>
      ))}
      <Card title="이웃 카드">
        <ul className="npc-cards">
          {NPCS.map((n) => {
            const met = data.progress.filter((p) => p.npcId === n.id);
            const level = met.reduce((s, p) => s + p.completions, 0);
            const memory = met.map((p) => p.lastSlots).find((s) => s && (s.item || s.color || s.name));
            return (
              <li key={n.id} className={level ? '' : 'unmet'}>
                <NpcAvatar id={n.id} size={44} />
                <div>
                  <strong>{n.nameKo}</strong> <span className="small muted">{n.placeKo}</span>
                  <p className="small">{level ? n.roleKo : '아직 만나지 않았어요.'}</p>
                  {level ? <p className="small">친밀도 {'♥'.repeat(Math.min(5, level))}{'♡'.repeat(Math.max(0, 5 - level))}{memory ? ` · 기억: ${String(memory.item ?? memory.color ?? memory.name)}` : ''}</p> : null}
                </div>
              </li>
            );
          })}
        </ul>
      </Card>
    </div>
  );
}
