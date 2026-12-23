import type { ActionId, RoadState, RuleEvaluation } from './types.ts';
import { arrowSignalTone, lineText, pedSignalTone, seg, vehicleSignalTone, type ConditionLine } from './signalTone.ts';

/**
 * RuleEvaluation: a small, explainable rule engine over the logical RoadState.
 * It decides the FIRST action at one decision point (guide §7: "가장 먼저 할 행동").
 * Content validation checks every action question against this engine, so a scenario whose
 * drawn conditions disagree with its answer key is rejected before it ships.
 *
 * Rule ids reference the law text recorded in the content pack sources (개발용 초안, 법규 검수 필요).
 */

const NEVER: ActionId[] = ['speed_through', 'horn_and_go'];

function result(required: ActionId, ruleIds: string[], checks: string[], allowedExtra: ActionId[] = []): RuleEvaluation {
  const allowed = [required, ...allowedExtra];
  const all: ActionId[] = [
    'proceed',
    'proceed_slowly',
    'stop_then_proceed',
    'stop_and_wait',
    'yield_then_proceed',
    'pull_right_yield',
    'avoid_intersection_stop',
    'keep_lane',
    'change_lane_with_signal',
    'fasten_seatbelts',
    'slow_down',
    'speed_through',
    'horn_and_go',
  ];
  return { required, allowed, forbidden: all.filter((a) => !allowed.includes(a) || NEVER.includes(a)), ruleIds, checks };
}

function pedsPresent(s: RoadState, loc: string): boolean {
  return s.crosswalks.filter((c) => c.location === loc).some((c) => c.pedestrians.some((p) => p === 'crossing' || p === 'waiting_to_cross'));
}

export function evaluateRules(s: RoadState): RuleEvaluation {
  if (s.templateId === 'pre_drive') return preDrive(s);
  // 0. Emergency vehicle has priority over everything below (제29조 ④⑤)
  const ambulance = s.vehicles.find((v) => v.kind === 'ambulance' && v.sirenOn);
  if (ambulance) {
    if (s.nearIntersection) return result('avoid_intersection_stop', ['LAW-29-4'], ['교차로 안에 서지 않기', '긴급자동차의 진행 방향']);
    return result('pull_right_yield', ['LAW-29-5'], ['우측 가장자리 공간', '뒤따르는 차']);
  }

  // 1. Police officer instruction beats the signal (제5조 ②)
  if (s.officer?.present) {
    if (s.officer.gesture === 'stop') return result('stop_and_wait', ['LAW-5-2'], ['경찰공무원의 수신호', '신호등과 다른 지시']);
    return result('proceed_slowly', ['LAW-5-2'], ['경찰공무원의 수신호 방향']);
  }

  switch (s.templateId) {
    case 'signal_intersection':
      return signalIntersection(s);
    case 'unsignal_intersection':
      return unsignalIntersection(s);
    case 'roundabout':
      return roundabout(s);
    case 'school_zone':
    case 'straight_road':
      return road(s);
    case 'highway_merge':
      return merge(s);
  }
  return result('stop_and_wait', [], ['알 수 없는 장면']);
}

/** 출발 전: 모든 좌석 안전띠(제50조 ①) · 정차 후 문 열기: 안전 확인(제49조 ① 7호) */
function preDrive(s: RoadState): RuleEvaluation {
  const cabin = s.cabin ?? { purpose: 'depart', occupants: [] };
  if (cabin.purpose === 'exit') {
    if (s.vehicles.some((v) => v.from === 'behind' && v.state === 'approaching')) return result('stop_and_wait', ['LAW-49-1-7'], ['뒤에서 오는 자전거·차', '문을 열기 전 안전 확인']);
    return result('proceed', ['LAW-49-1-7'], ['뒤쪽 확인', '동승자 하차 방향']);
  }
  const unsafe = cabin.occupants.some((o) => !o.belted || (o.kind === 'infant' && !o.childSeat));
  if (unsafe) return result('fasten_seatbelts', ['LAW-50-1'], ['모든 좌석의 안전띠', '영유아는 유아보호용 장구']);
  return result('proceed_slowly', ['LAW-50-1'], ['모든 좌석 안전띠 착용 확인', '출발 전 주변 확인']);
}

/** 시행규칙 제19조 ②1: 비가 내려 노면이 젖어 있으면 최고속도의 100분의 20을 줄인 속도 */
function effectiveLimit(s: RoadState): number | null {
  const sign = s.signs.find((g) => g.kind === 'speed_limit' && g.value !== undefined);
  if (!sign || sign.value === undefined) return null;
  return s.conditions.weather === 'rain' ? Math.round(sign.value * 0.8) : sign.value;
}

function signalIntersection(s: RoadState): RuleEvaluation {
  const v = s.signals.vehicle;
  const turningRight = s.ego.intent === 'right';

  if (turningRight) {
    // dedicated right-turn signal wins over the main signal (별표2 적색 3호, 우회전 삼색등)
    if (s.signals.rightTurn === 'red' || s.signals.rightTurn === 'yellow') return result('stop_and_wait', ['RULE-T2-RIGHT-SIGNAL'], ['우회전 신호등 색', '녹색 화살표가 켜질 때까지 대기']);
    if (s.signals.rightTurn === 'green') {
      if (pedsPresent(s, 'after_turn') || pedsPresent(s, 'near')) return result('stop_and_wait', ['RULE-T2-RIGHT-SIGNAL', 'LAW-27-1'], ['횡단보도 보행자']);
      return result('proceed_slowly', ['RULE-T2-RIGHT-SIGNAL', 'LAW-25-1'], ['회전 후 횡단보도', '자전거']);
    }
    if (v === 'red') {
      // 별표2 적색 2호: stop first, then turn without obstructing traffic moving on its signal
      if (s.ego.position !== 'stopped_at_line') return result('stop_then_proceed', ['RULE-T2-RED-RIGHT'], ['정지선 직전에서 바퀴를 완전히 멈추기', '신호에 따라 오는 차', '회전 후 횡단보도 보행자']);
      if (pedsPresent(s, 'near') || pedsPresent(s, 'after_turn')) return result('stop_and_wait', ['RULE-T2-RED-RIGHT', 'LAW-27-1'], ['보행자가 건너는 중이거나 건너려 함']);
      if (s.vehicles.some((o) => o.from === 'left' && o.state === 'approaching')) return result('stop_and_wait', ['RULE-T2-RED-RIGHT'], ['신호에 따라 왼쪽에서 오는 차']);
      return result('proceed_slowly', ['RULE-T2-RED-RIGHT', 'LAW-25-1'], ['회전 후 횡단보도', '자전거']);
    }
    if (v === 'green' || v === 'yellow') {
      if (pedsPresent(s, 'after_turn') || pedsPresent(s, 'near')) return result('stop_and_wait', ['LAW-27-1'], ['보행자가 건너는 중이거나 건너려 함']);
      return result('proceed_slowly', ['RULE-T2-GREEN', 'LAW-25-1'], ['회전 후 횡단보도', '자전거']);
    }
  }

  switch (v) {
    case 'red':
      return result('stop_and_wait', ['RULE-T2-RED'], ['정지선 직전 정지']);
    case 'yellow':
      if (s.ego.position === 'in_intersection') return result('proceed', ['RULE-T2-YELLOW'], ['신속히 교차로 밖으로']);
      return result('stop_and_wait', ['RULE-T2-YELLOW'], ['정지선 직전 정지']);
    case 'flashing_red':
      return result('stop_then_proceed', ['RULE-T2-FLASH-RED'], ['정지선 직전 일시정지', '다른 교통 확인']);
    case 'flashing_yellow':
      return result('proceed_slowly', ['RULE-T2-FLASH-YELLOW'], ['다른 교통·안전표지에 주의']);
    case 'green':
      if (!s.exitClear) return result('stop_and_wait', ['LAW-25-5'], ['교차로 건너편 공간', '꼬리물기 금지']);
      if (s.ego.intent === 'left' && s.signals.leftArrow !== 'green') return result('stop_and_wait', ['RULE-T2-GREEN'], ['좌회전 신호']);
      return result('proceed', ['RULE-T2-GREEN'], ['교차로 안 보행자·차']);
    case 'none':
      return unsignalIntersection(s);
  }
}

function unsignalIntersection(s: RoadState): RuleEvaluation {
  const stopSign = s.signs.some((g) => g.kind === 'stop');
  if (stopSign && s.ego.position !== 'stopped_at_line') return result('stop_then_proceed', ['LAW-25-6', 'LAW-31-2'], ['일시정지 표지', '다른 차의 진행']);
  // 일시정지 표지 쪽 차는 멈춘 뒤에도 교차 도로 차의 진행을 방해하지 않는다 (제25조 ⑥)
  if (stopSign && s.vehicles.some((o) => (o.from === 'left' || o.from === 'right') && o.state !== 'queued_beyond'))
    return result('yield_then_proceed', ['LAW-25-6'], ['교차 도로에서 오는 차']);
  if (pedsPresent(s, 'near') || pedsPresent(s, 'after_turn')) return result('stop_and_wait', ['LAW-27-1'], ['횡단보도 보행자']);
  if (s.vehicles.some((o) => o.state === 'in_intersection')) return result('yield_then_proceed', ['LAW-26-1'], ['이미 교차로에 들어간 차']);
  if (s.ego.intent === 'left' && s.vehicles.some((o) => o.from === 'ahead' && (o.intent === 'straight' || o.intent === 'right') && o.state !== 'queued_beyond'))
    return result('yield_then_proceed', ['LAW-26-4'], ['맞은편 직진·우회전 차']);
  const sameTime = s.vehicles.filter((o) => o.state === 'arriving_same_time');
  if (sameTime.some((o) => o.from === 'right')) return result('yield_then_proceed', ['LAW-26-3'], ['오른쪽 도로의 차']);
  return result('proceed_slowly', ['LAW-31-1', 'LAW-26-3'], ['교차로 안 상황', '왼쪽 차의 양보 여부']);
}

function roundabout(s: RoadState): RuleEvaluation {
  if (s.vehicles.some((o) => o.intent === 'circulating' && (o.state === 'approaching' || o.state === 'in_intersection')))
    return result('yield_then_proceed', ['LAW-25-2-2'], ['이미 회전 중인 차', '진입 전 서행·일시정지']);
  return result('proceed_slowly', ['LAW-25-2-1', 'LAW-25-2-2'], ['반시계방향 회전', '진입 전 서행']);
}

function road(s: RoadState): RuleEvaluation {
  const mid = s.crosswalks.filter((c) => c.location === 'midblock');
  if (mid.length) {
    const unsignalized = mid.every((c) => c.signal === 'none');
    if (pedsPresent(s, 'midblock')) return result('stop_and_wait', ['LAW-27-1'], ['횡단보도를 건너거나 건너려는 보행자']);
    if (s.zone === 'school' && unsignalized) return result('stop_then_proceed', ['LAW-27-7'], ['보호구역 안 신호 없는 횡단보도', '보행자 유무와 관계없음']);
    const lim = effectiveLimit(s);
    if (lim !== null && s.ego.speedKmh > lim) return result('slow_down', [s.zone === 'school' ? 'LAW-12-1' : 'RULE-19'], ['제한속도']);
    return result('proceed', ['LAW-27-1'], ['횡단보도 주변 보행자', '가려진 곳']);
  }
  if (s.ego.intent === 'lane_change_left') {
    if (s.laneMarking === 'solid_white' || s.signs.some((g) => g.kind === 'no_lane_change')) return result('keep_lane', ['LAW-14-5'], ['진로변경 제한선(백색 실선)']);
    if (s.vehicles.some((o) => o.state === 'adjacent_lane')) return result('keep_lane', ['LAW-19-3'], ['옆 차로에서 오는 차']);
    return result('change_lane_with_signal', ['LAW-38-1', 'LAW-19-3'], ['방향지시등', '사각지대']);
  }
  // 같은 차로 앞차와의 안전거리 (제19조 ①)
  if (s.vehicles.some((o) => o.from === 'ahead' && o.state === 'close_ahead')) return result('slow_down', ['LAW-19-1'], ['앞차가 갑자기 멈출 때 피할 수 있는 거리']);
  const lim = effectiveLimit(s);
  if (lim !== null && s.ego.speedKmh > lim)
    return result('slow_down', s.zone === 'school' ? ['LAW-12-1'] : s.conditions.weather === 'rain' ? ['RULE-19-2-1'] : ['RULE-19-1'], s.conditions.weather === 'rain' ? ['비에 젖은 노면: 최고속도의 20% 감속'] : ['제한속도 표지']);
  return result('proceed', [], ['전방 상황']);
}

function merge(s: RoadState): RuleEvaluation {
  if (s.vehicles.some((o) => o.from === 'mainline' && o.state === 'gap_available') && !s.vehicles.some((o) => o.from === 'mainline' && o.state === 'adjacent_lane'))
    return result('change_lane_with_signal', ['LAW-65-2', 'LAW-38-1'], ['본선 차와의 간격', '방향지시등']);
  return result('keep_lane', ['LAW-65-2'], ['본선 차의 통행을 방해하지 않기', '가속차로에서 속도 조절']);
}

/* ---------- DOM text: conditions described without relying on color ---------- */

const SIGNAL_TEXT: Record<string, string> = {
  none: '없음',
  green: '녹색 ● (진행)',
  yellow: '황색 ● (정지 준비)',
  red: '적색 ● (정지)',
  flashing_yellow: '황색 점멸 ✳',
  flashing_red: '적색 점멸 ✳',
};
const ARROW_TEXT: Record<string, string> = { none: '없음', green: '녹색 화살표 ➜', yellow: '황색 화살표 ➜', red: '적색 화살표 ➜' };
const INTENT_TEXT: Record<string, string> = {
  straight: '직진',
  right: '우회전 ↱',
  left: '좌회전 ↰',
  lane_change_left: '왼쪽 차로로 변경',
  merge: '본선 합류',
  enter_roundabout: '회전교차로 진입',
};
const POS_TEXT: Record<string, string> = {
  approaching: '다가가는 중 (아직 정지 안 함)',
  before_stop_line: '정지선 앞 (아직 정지 안 함)',
  stopped_at_line: '정지선 앞에 완전히 정지함',
  in_intersection: '이미 교차로 안',
  accel_lane: '가속차로 위',
  mid_road: '도로 주행 중',
};
const PED_SIGNAL_TEXT: Record<string, string> = { green: '녹색', red: '적색', green_flashing: '녹색 점멸' };
const PED_TEXT: Record<string, string> = { crossing: '건너는 중', waiting_to_cross: '건너려고 기다림', walking_away: '횡단보도에서 멀어지는 중' };
const CW_TEXT: Record<string, string> = { near: '내 앞 횡단보도', after_turn: '우회전 후 횡단보도', far: '건너편 횡단보도', midblock: '도로 위 횡단보도' };
const FROM_TEXT: Record<string, string> = { ahead: '맞은편', left: '왼쪽 도로', right: '오른쪽 도로', behind: '뒤', mainline: '본선' };
const VSTATE_TEXT: Record<string, string> = {
  in_intersection: '이미 교차로 안',
  arriving_same_time: '나와 동시에 도착',
  approaching: '다가오는 중',
  queued_beyond: '교차로 건너편에 줄지어 정체',
  adjacent_lane: '바로 옆 차로에 나란히',
  gap_available: '앞뒤 간격이 충분함',
  close_ahead: '바로 앞에 바짝 붙어 있음 (간격이 매우 좁음)',
  far_ahead: '앞쪽 멀리 있음 (간격이 충분함)',
};
const SEAT_TEXT: Record<string, string> = { driver: '운전석', front: '조수석', rear_left: '뒷좌석 왼쪽', rear_right: '뒷좌석 오른쪽' };
const KIND_TEXT: Record<string, string> = { car: '승용차', bus: '버스', truck: '트럭', ambulance: '구급차', bike: '자전거' };

/** Condition lines as segments; the signal-state part carries a tone for colouring. */
export function conditionParts(s: RoadState): ConditionLine[] {
  const out: ConditionLine[] = [];
  const plain = (t: string) => {
    out.push([seg(t)]);
  };
  if (s.templateId === 'pre_drive') {
    const c = s.cabin;
    plain(c?.purpose === 'exit' ? '내 차: 도로 오른쪽 가장자리에 정차함 · 문을 열고 내리려 함' : '내 차: 출발 전 · 시동을 걸고 막 출발하려 함');
    for (const o of c?.occupants ?? [])
      plain(`${SEAT_TEXT[o.seat]}: ${o.kind === 'infant' ? `영유아 · 유아보호용 장구 ${o.childSeat ? '장착함' : '없음'}` : '어른'} · 안전띠 ${o.belted ? '맴 ✓' : '안 맴 ✕'}`);
    for (const v of s.vehicles) plain(`${FROM_TEXT[v.from]}의 ${KIND_TEXT[v.kind]}: ${VSTATE_TEXT[v.state]}`);
    return out;
  }
  plain(`내 차: ${INTENT_TEXT[s.ego.intent]} · ${POS_TEXT[s.ego.position]} · ${s.ego.speedKmh}km/h`);
  if (s.templateId === 'signal_intersection') {
    out.push([seg('전방 차량 신호: '), seg(SIGNAL_TEXT[s.signals.vehicle]!, vehicleSignalTone(s.signals.vehicle))]);
    out.push(s.signals.rightTurn === 'none' ? [seg('우회전 신호등: 설치되지 않음')] : [seg('우회전 신호등: '), seg(ARROW_TEXT[s.signals.rightTurn]!, arrowSignalTone(s.signals.rightTurn))]);
    if (s.signals.leftArrow !== 'none') out.push([seg('좌회전 신호: '), seg(ARROW_TEXT[s.signals.leftArrow]!, arrowSignalTone(s.signals.leftArrow))]);
  } else if (s.templateId === 'unsignal_intersection' || s.templateId === 'roundabout') {
    plain('신호등: 없음 (교통정리가 없는 교차로)');
  }
  for (const c of s.crosswalks) {
    const peds = c.pedestrians.length ? c.pedestrians.map((p) => PED_TEXT[p]).join(', ') : '보행자 없음';
    const head = `${CW_TEXT[c.location]}: `;
    if (c.signal === 'none') out.push([seg(`${head}보행 신호 없음 · ${peds}`)]);
    else out.push([seg(`${head}보행 신호 `), seg(PED_SIGNAL_TEXT[c.signal] ?? c.signal, pedSignalTone(c.signal)), seg(` · ${peds}`)]);
  }
  for (const v of s.vehicles) {
    const lead = v.state === 'close_ahead' || v.state === 'far_ahead';
    plain(`${lead ? '같은 차로 앞차' : `${FROM_TEXT[v.from]}의 ${KIND_TEXT[v.kind]}`}: ${VSTATE_TEXT[v.state]}${v.sirenOn ? ' · 경광등·사이렌 작동' : ''}`);
  }
  for (const g of s.signs) {
    if (g.kind === 'school_zone') plain('표지: 어린이 보호구역');
    if (g.kind === 'speed_limit') plain(`표지: 제한속도 ${g.value}km/h`);
    if (g.kind === 'stop') plain('표지: 일시정지');
    if (g.kind === 'roundabout') plain('표지: 회전교차로');
  }
  if (s.laneMarking === 'solid_white') plain('차선: 백색 실선 (진로변경 제한선)');
  if (s.laneMarking === 'dashed') plain('차선: 백색 점선');
  if (s.officer?.present) plain(`경찰공무원 수신호: ${s.officer.gesture === 'stop' ? '정지 지시' : '진행 지시'}`);
  if (s.templateId === 'signal_intersection' && !s.exitClear) plain('교차로 건너편: 정체로 빈 공간 없음');
  if (s.zone === 'school' && !s.signs.some((g) => g.kind === 'school_zone')) plain('구역: 어린이 보호구역');
  if (s.conditions.weather === 'rain') plain('날씨: 비 (노면이 젖어 있음)');
  if (s.conditions.time === 'night') plain('시간: 야간');
  return out;
}

/** Plain-text condition lines (aria labels, admin, tests). */
export function conditionLines(s: RoadState): string[] {
  return conditionParts(s).map(lineText);
}
