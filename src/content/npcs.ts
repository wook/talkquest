/** Hand-written NPC profiles (not generated). Relationship grows with completed missions. */
export interface NpcProfile {
  id: string;
  nameKo: string;
  roleKo: string;
  placeKo: string;
  color: string;
}

export const NPCS: NpcProfile[] = [
  { id: 'Alex', nameKo: '알렉스', roleKo: '옆집 이웃. 동네 소식을 제일 먼저 알아요.', placeKo: '이웃 광장', color: '#e8a23a' },
  { id: 'Sam', nameKo: '샘', roleKo: '골목 카페 바리스타. 단골의 주문을 기억해요.', placeKo: '작은 카페', color: '#7a9a5b' },
  { id: 'Jamie', nameKo: '제이미', roleKo: '동네 상점 점원. 물건 위치를 다 알아요.', placeKo: '동네 상점', color: '#5b84b1' },
  { id: 'Robin', nameKo: '로빈', roleKo: '상점과 광장을 오가는 주민. 말이 조금 빨라요.', placeKo: '동네 상점', color: '#b0647e' },
];

export function npcById(id: string): NpcProfile {
  return NPCS.find((n) => n.id === id) ?? { id, nameKo: id, roleKo: '', placeKo: '', color: '#999' };
}
