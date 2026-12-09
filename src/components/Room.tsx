import { getCurriculum } from '../content/loader';
import type { InventoryItem } from '../services/storage/db';

const DECO_ICON: Record<string, string> = { plant: '🪴', mug: '☕', cushion: '🛋️', poster: '🗺️', lamp: '💡', rug: '🟫' };

/** One room with 3 decoration slots and the name plate earned in M01. */
export function Room({ inventory, namePlate }: { inventory: InventoryItem[]; namePlate: string | null }) {
  const decos = getCurriculum().decorations;
  const slots = [0, 1, 2].map((s) => inventory.find((i) => i.slot === s));
  return (
    <div className="room" aria-label="내 방">
      <div className="room-plate" aria-label={namePlate ? `문패: ${namePlate}` : '문패 없음'}>
        {namePlate ? `🏠 ${namePlate}의 집` : '🏠 아직 문패가 없어요'}
      </div>
      <div className="room-slots">
        {slots.map((item, i) => {
          const d = item ? decos.find((x) => x.id === item.id) : undefined;
          return (
            <div key={i} className={`room-slot ${d ? 'filled' : ''}`}>
              {d ? (
                <>
                  <span aria-hidden="true" className="deco-icon">{DECO_ICON[d.id] ?? '★'}</span>
                  <span className="deco-name">{d.titleKo}</span>
                </>
              ) : (
                <span className="muted">빈 자리</span>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}

export { DECO_ICON };
