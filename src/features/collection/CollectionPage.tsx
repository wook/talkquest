import { useState } from 'react';
import { getCurriculum } from '../../content/loader';
import { Button, Card, Pill } from '../../components/ui';
import { DECO_ICON, Room } from '../../components/Room';
import { deviceTimezone, localDateOf } from '../../domain/dates';
import { APP_CONFIG } from '../../domain/game-config';
import { buyDecoration, placeDecoration } from '../../services/storage/repo';
import { requestSync } from '../../services/sync/client';
import { gameTotals, namePlate } from '../../app/selectors';
import { useAppData } from '../../app/useAppData';
import { useSettings } from '../../app/settings';

const BADGE_HOW: Record<string, string> = {
  first_quest: '미션 1개 완료',
  first_voice: '실제 음성인식 결과를 1번 제출 (정확성 보증 아님)',
  repair: '“못 알아들어도 괜찮아” 미션 완료',
  weekly_rhythm: '최근 7일 중 5일 학습',
  welcome_back: '3일 이상 쉬었다가 다시 한 세션 완료',
  cafe_gate: '카페 관문의 모든 목표를 한 번에 도움 없이 음성으로',
  shop_gate: '상점 관문의 모든 목표를 한 번에 도움 없이 음성으로',
  delayed_recall: '마지막 노출 7일 뒤 도움 없이 음성으로 다시 성공',
};

export function CollectionPage() {
  const { data } = useAppData();
  const { reducedMotion } = useSettings();
  const [msg, setMsg] = useState<string | null>(null);
  const [justBought, setJustBought] = useState<string | null>(null);
  if (!data) return <p aria-busy="true">불러오는 중…</p>;
  const c = getCurriculum();
  const t = gameTotals(data);
  const owned = new Map(data.inventory.map((i) => [i.id, i]));
  const have = new Set(data.badges.map((b) => b.id));

  const buy = async (id: string) => {
    const now = new Date().toISOString();
    const r = await buyDecoration(id, now, localDateOf(now, deviceTimezone()));
    if (r.ok) {
      setJustBought(id);
      setMsg('방에 놓았어요!');
      requestSync();
    } else setMsg(r.reason === 'coins' ? '코인이 조금 부족해요.' : r.reason === 'tier' ? '탐험 등급이 더 오르면 열려요.' : '이미 가지고 있어요.');
  };

  return (
    <div className="collection">
      <Card title="배지">
        <ul className="badges">
          {c.badges.map((b) => (
            <li key={b.id} className={have.has(b.id) ? 'got' : ''}>
              <span className="badge-icon" aria-hidden="true">{have.has(b.id) ? '🏅' : '◌'}</span>
              <div>
                <strong>{b.titleKo}</strong> {have.has(b.id) ? <Pill tone="good">획득</Pill> : <Pill tone="muted">미획득</Pill>}
                <p className="small muted">{BADGE_HOW[b.id] ?? b.rule}</p>
              </div>
            </li>
          ))}
        </ul>
      </Card>
      <Card title="내 방 꾸미기">
        <Room inventory={data.inventory} namePlate={namePlate(data)} />
        <p>
          🪙 {t.coins} 코인 · 탐험 등급 {t.tier}
        </p>
        <div aria-live="polite" className="small">{msg}</div>
        <ul className="shop">
          {c.decorations.map((d) => {
            const item = owned.get(d.id);
            const tier = APP_CONFIG.decorationUnlockTier[d.id] ?? 1;
            return (
              <li key={d.id} className={justBought === d.id && !reducedMotion ? 'pop' : ''}>
                <span className="deco-icon" aria-hidden="true">{DECO_ICON[d.id]}</span>
                <span className="deco-name">{d.titleKo}</span>
                {item ? (
                  <select
                    aria-label={`${d.titleKo} 놓을 자리`}
                    value={item.slot === null ? '' : String(item.slot)}
                    onChange={(e) => void placeDecoration(d.id, e.target.value === '' ? null : Number(e.target.value)).then(() => requestSync())}
                  >
                    <option value="">보관함</option>
                    {Array.from({ length: APP_CONFIG.roomSlots }, (_, i) => (
                      <option key={i} value={i}>
                        자리 {i + 1}
                      </option>
                    ))}
                  </select>
                ) : (
                  <Button variant="secondary" disabled={t.tier < tier || t.coins < d.priceCoins} onClick={() => void buy(d.id)}>
                    {t.tier < tier ? `등급 ${tier}에 열림` : `🪙 ${d.priceCoins}`}
                  </Button>
                )}
              </li>
            );
          })}
        </ul>
        <p className="small muted">고정 가격 상품이에요. 뽑기나 유료 결제는 없어요.</p>
      </Card>
    </div>
  );
}
