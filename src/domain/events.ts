import type { SlotMap } from './types';

/**
 * "오늘의 사건": pre-written branches chosen by weekday, progress and the learner's recent choice.
 * No generation API — every line here is authored.
 */
export interface TodayEvent {
  npcId: string;
  lineKo: string;
}

const OPENERS: Record<string, string[]> = {
  square: [
    '새 이웃이 문 앞에서 기다리고 있어요.',
    '광장 벤치에서 누군가 손을 흔들어요.',
    '오늘은 동네 게시판에 새 소식이 붙었어요.',
    '산책하던 주민이 말을 걸고 싶어 해요.',
    '광장에 작은 꽃시장이 열렸어요.',
    '주말 환영 모임 준비로 광장이 분주해요.',
    '조용한 일요일, 이웃이 인사를 건네요.',
  ],
  cafe: [
    '월요일 아침, 카페에 줄이 길어요.',
    '화요일엔 새 컵 스티커가 나왔어요.',
    '수요일, 바리스타가 새 메뉴를 시험 중이에요.',
    '목요일, 친구가 음료 심부름을 부탁했어요.',
    '금요일 오후, 카페가 북적여요.',
    '토요일, 테라스 자리가 비었어요.',
    '일요일, 느긋한 카페에서 주문할 시간이에요.',
  ],
  shop: [
    '월요일, 상점에 새 물건이 들어왔어요.',
    '화요일, 할인 표가 붙었어요.',
    '수요일, 필요한 물건 목록을 들고 왔어요.',
    '목요일, 점원이 진열대를 정리 중이에요.',
    '금요일, 주말 준비 장보기를 해요.',
    '토요일, 상점이 손님으로 붐벼요.',
    '일요일, 조용한 상점에서 천천히 골라요.',
  ],
};

export function todaysEvent(args: { zoneId: string; npcId: string; weekday: number; lastSlots?: SlotMap; lastZoneId?: string }): TodayEvent {
  const list = OPENERS[args.zoneId] ?? OPENERS.square!;
  // weekday: 0=Sunday .. 6=Saturday -> map Monday first
  const idx = (args.weekday + 6) % 7;
  let line = list[idx] ?? list[0]!;
  const s = args.lastSlots;
  if (s && args.lastZoneId === args.zoneId) {
    if (args.zoneId === 'cafe' && typeof s.item === 'string') line += ` 지난번 주문한 ${s.item}를 기억하고 있대요.`;
    else if (args.zoneId === 'shop' && typeof s.color === 'string') line += ` 지난번에 고른 ${s.color} 색을 기억하고 있대요.`;
    else if (args.zoneId === 'square' && typeof s.name === 'string') line += ` ${s.name}라는 이름을 기억하고 있어요.`;
  }
  return { npcId: args.npcId, lineKo: line };
}
