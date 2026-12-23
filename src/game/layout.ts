/**
 * Pure scene model: turns a logical RoadState into drawable geometry (no Phaser here, unit-testable).
 * The renderer only draws this model, so the picture cannot show a condition the RoadState lacks.
 * Right-hand traffic: the ego car comes from the bottom (south) heading north.
 */
import type { ActionId, RoadState } from '../../shared/license/types.ts';

export const W = 360;
export const H = 300;

export interface Pt {
  x: number;
  y: number;
}
export interface Actor {
  id: string;
  type: 'car' | 'bus' | 'truck' | 'ambulance' | 'bike' | 'pedestrian' | 'officer';
  x: number;
  y: number;
  /** heading in degrees, 0 = north/up, 90 = east */
  heading: number;
  state?: string;
  /** where the actor goes when the scene plays */
  path?: Pt[];
}
export interface Crosswalk {
  id: string;
  x: number;
  y: number;
  w: number;
  h: number;
  vertical: boolean;
  signal: string;
}
export interface SignalHead {
  x: number;
  y: number;
  kind: 'main' | 'rightTurn';
  state: string;
  leftArrow?: string;
}
export type LampTone = 'red' | 'yellow' | 'green';
export interface Lamp {
  tone: LampTone;
  /** arrow lamp (drawn with an arrow so meaning never depends on colour alone) */
  arrow: 'left' | 'right' | null;
  on: boolean;
  flashing: boolean;
}

/**
 * Which lamps a signal head has and which are lit, in Korean order.
 * 3색: 적·황·녹 / 4색(좌회전 화살표 있음): 적·황·녹색 화살표·녹 / 우회전 삼색등: 적·황·녹 화살표.
 * A 4색 head has no separate red/yellow arrow lamp, so a red/yellow left arrow lights the red/yellow lamp.
 */
export function signalLamps(h: Pick<SignalHead, 'kind' | 'state' | 'leftArrow'>): Lamp[] {
  const tones: LampTone[] = ['red', 'yellow', 'green'];
  if (h.kind === 'rightTurn') return tones.map((tone) => ({ tone, arrow: 'right', on: h.state === tone, flashing: false }));
  const flashing = h.state === 'flashing_red' || h.state === 'flashing_yellow';
  const veh: LampTone | null = h.state === 'red' || h.state === 'flashing_red' ? 'red' : h.state === 'yellow' || h.state === 'flashing_yellow' ? 'yellow' : h.state === 'green' ? 'green' : null;
  const arrow = h.leftArrow && h.leftArrow !== 'none' ? h.leftArrow : null;
  const lamps: Lamp[] = [
    { tone: 'red', arrow: null, on: veh === 'red' || arrow === 'red', flashing: flashing && veh === 'red' },
    { tone: 'yellow', arrow: null, on: veh === 'yellow' || arrow === 'yellow', flashing: flashing && veh === 'yellow' },
  ];
  if (arrow) lamps.push({ tone: 'green', arrow: 'left', on: arrow === 'green', flashing: false });
  lamps.push({ tone: 'green', arrow: null, on: veh === 'green', flashing: false });
  return lamps;
}

export interface SignModel {
  x: number;
  y: number;
  kind: string;
  value?: number;
}
export interface SceneModel {
  template: RoadState['templateId'];
  /** road rectangles */
  roads: { x: number; y: number; w: number; h: number }[];
  roundabout?: { cx: number; cy: number; r: number; island: number };
  laneLines: { x1: number; y1: number; x2: number; y2: number; style: 'center' | 'dashed' | 'solid_white' }[];
  stopLines: { x1: number; y1: number; x2: number; y2: number }[];
  crosswalks: Crosswalk[];
  signals: SignalHead[];
  signs: SignModel[];
  actors: Actor[];
  schoolZone: boolean;
  ego: Actor;
  /** point where the ego car must stop (stop line / before crosswalk / roundabout entry) */
  egoStop: Pt;
  /** full route if it proceeds */
  egoRoute: Pt[];
  buildings: { x: number; y: number; w: number; h: number; color: number; roof: number }[];
  /** pre_drive: 차 안 좌석 그림 */
  cabin?: RoadState['cabin'];
  rain: boolean;
  night: boolean;
}

const SIDE_BUILDINGS = (rightX: number) => [
  { x: 8, y: 14, w: 76, h: 70, color: 0xffe0b2, roof: 0xff8a65 },
  { x: rightX, y: 14, w: 352 - rightX, h: 70, color: 0xfff9c4, roof: 0x81c784 },
  { x: 8, y: 218, w: 76, h: 70, color: 0xe1bee7, roof: 0x9575cd },
  { x: rightX, y: 150, w: 352 - rightX, h: 60, color: 0xb3e5fc, roof: 0x4fc3f7 },
];

const BUILDINGS = [
  { x: 14, y: 14, w: 96, h: 70, color: 0xffe0b2, roof: 0xff8a65 },
  { x: 250, y: 14, w: 96, h: 70, color: 0xfff9c4, roof: 0x81c784 },
  { x: 14, y: 218, w: 96, h: 70, color: 0xe1bee7, roof: 0x9575cd },
  { x: 274, y: 228, w: 72, h: 60, color: 0xb3e5fc, roof: 0x4fc3f7 },
];

/** pedestrians: positions per crosswalk location and state */
function pedPos(loc: string, state: string, i: number): Pt {
  const o = i * 12;
  switch (loc) {
    case 'near':
      return state === 'crossing' ? { x: 186 + o, y: 207 } : state === 'waiting_to_cross' ? { x: 232 + o, y: 207 } : { x: 120 - o, y: 207 };
    case 'after_turn':
      return state === 'crossing' ? { x: 233, y: 160 - o } : state === 'waiting_to_cross' ? { x: 233, y: 198 + o } : { x: 233, y: 96 - o };
    case 'far':
      return state === 'crossing' ? { x: 180 + o, y: 93 } : { x: 236 + o, y: 93 };
    default: // midblock on straight roads
      return state === 'crossing' ? { x: 200 + o, y: 148 } : state === 'waiting_to_cross' ? { x: 276 + o, y: 148 } : { x: 80 - o, y: 148 };
  }
}

export function buildScene(s: RoadState): SceneModel {
  const m: SceneModel = {
    template: s.templateId,
    roads: [],
    laneLines: [],
    stopLines: [],
    crosswalks: [],
    signals: [],
    signs: [],
    actors: [],
    schoolZone: s.zone === 'school',
    ego: { id: 'ego', type: 'car', x: 200, y: 262, heading: 0 },
    egoStop: { x: 200, y: 232 },
    egoRoute: [],
    buildings: BUILDINGS,
    rain: s.conditions.weather === 'rain',
    night: s.conditions.time === 'night',
  };

  const intersection = s.templateId === 'signal_intersection' || s.templateId === 'unsignal_intersection';
  if (intersection) {
    m.roads.push({ x: 140, y: 0, w: 80, h: H }, { x: 0, y: 110, w: W, h: 80 });
    m.laneLines.push({ x1: 180, y1: 222, x2: 180, y2: H, style: 'center' }, { x1: 180, y1: 0, x2: 180, y2: 86, style: 'center' });
    m.laneLines.push({ x1: 0, y1: 150, x2: 126, y2: 150, style: 'center' }, { x1: 246, y1: 150, x2: W, y2: 150, style: 'center' });
    m.stopLines.push({ x1: 180, y1: 222, x2: 220, y2: 222 });
    m.egoStop = { x: 200, y: 236 };
    const route: Record<string, Pt[]> = {
      straight: [{ x: 200, y: 262 }, { x: 200, y: 236 }, { x: 200, y: 150 }, { x: 200, y: -40 }],
      right: [{ x: 200, y: 262 }, { x: 200, y: 236 }, { x: 206, y: 196 }, { x: 226, y: 176 }, { x: 260, y: 170 }, { x: 400, y: 170 }],
      left: [{ x: 200, y: 262 }, { x: 200, y: 236 }, { x: 196, y: 170 }, { x: 170, y: 140 }, { x: 120, y: 130 }, { x: -40, y: 130 }],
    };
    m.egoRoute = route[s.ego.intent] ?? route.straight!;
  } else if (s.templateId === 'roundabout') {
    m.roads.push({ x: 160, y: 200, w: 70, h: 100 }, { x: 160, y: 0, w: 70, h: 90 }, { x: 0, y: 120, w: 80, h: 60 }, { x: 280, y: 120, w: 80, h: 60 });
    m.roundabout = { cx: 195, cy: 150, r: 92, island: 40 };
    m.ego = { id: 'ego', type: 'car', x: 212, y: 270, heading: 0 };
    m.egoStop = { x: 212, y: 246 };
    m.egoRoute = [{ x: 212, y: 270 }, { x: 212, y: 246 }, { x: 250, y: 200 }, { x: 262, y: 140 }, { x: 230, y: 92 }, { x: 212, y: 60 }, { x: 212, y: -40 }];
    m.stopLines.push({ x1: 195, y1: 240, x2: 230, y2: 240 });
  } else if (s.templateId === 'highway_merge') {
    m.roads.push({ x: 140, y: 0, w: 100, h: H }, { x: 240, y: 110, w: 50, h: H - 110 });
    m.laneLines.push({ x1: 190, y1: 0, x2: 190, y2: H, style: 'dashed' }, { x1: 240, y1: 110, x2: 240, y2: H, style: 'dashed' });
    m.buildings = SIDE_BUILDINGS(300);
    m.ego = { id: 'ego', type: 'car', x: 265, y: 240, heading: 0 };
    m.egoStop = { x: 265, y: 200 };
    m.egoRoute = [{ x: 265, y: 240 }, { x: 265, y: 190 }, { x: 240, y: 150 }, { x: 215, y: 120 }, { x: 215, y: -40 }];
  } else if (s.templateId === 'pre_drive') {
    // parked at the right edge of a two-way road; the cabin panel on the left shows the seats
    m.roads.push({ x: 120, y: 0, w: 140, h: H });
    m.buildings = [{ x: 276, y: 20, w: 76, h: 90, color: 0xfff9c4, roof: 0x81c784 }, { x: 276, y: 190, w: 76, h: 90, color: 0xb3e5fc, roof: 0x4fc3f7 }];
    m.laneLines.push({ x1: 190, y1: 0, x2: 190, y2: H, style: 'center' });
    m.ego = { id: 'ego', type: 'car', x: 246, y: 170, heading: 0 };
    m.egoStop = { x: 246, y: 170 };
    m.egoRoute = [{ x: 246, y: 170 }, { x: 236, y: 120 }, { x: 226, y: -40 }];
    m.cabin = s.cabin;
  } else {
    // straight road (일반 도로 / 보호구역): two lanes each way, center line at x=180
    m.roads.push({ x: 100, y: 0, w: 160, h: H });
    m.buildings = SIDE_BUILDINGS(276);
    m.laneLines.push({ x1: 180, y1: 0, x2: 180, y2: H, style: 'center' });
    m.laneLines.push({ x1: 140, y1: 0, x2: 140, y2: H, style: 'dashed' });
    m.laneLines.push({ x1: 220, y1: 0, x2: 220, y2: H, style: s.laneMarking === 'solid_white' ? 'solid_white' : 'dashed' });
    // someone behind (e.g. an ambulance) must be visible: move the ego car up the road
    const behind = s.vehicles.some((v) => v.from === 'behind');
    const egoY = behind ? 214 : 262;
    m.ego = { id: 'ego', type: 'car', x: 240, y: egoY, heading: 0 };
    m.egoStop = { x: 240, y: 178 };
    if (s.nearIntersection) {
      m.roads.push({ x: 0, y: 20, w: W, h: 60 });
      m.egoStop = { x: 240, y: 112 };
      m.stopLines.push({ x1: 180, y1: 92, x2: 260, y2: 92 });
    }
    if (s.ego.intent === 'lane_change_left') m.egoRoute = [{ x: 240, y: egoY }, { x: 240, y: 200 }, { x: 200, y: 130 }, { x: 200, y: -40 }];
    else m.egoRoute = [{ x: 240, y: egoY }, { x: 240, y: Math.min(egoY - 30, 178) }, { x: 240, y: -40 }];
    if (s.crosswalks.some((c) => c.location === 'midblock')) m.stopLines.push({ x1: 180, y1: 166, x2: 260, y2: 166 });
  }

  for (const c of s.crosswalks) {
    if (c.location === 'near') m.crosswalks.push({ id: c.id, x: 140, y: 198, w: 80, h: 18, vertical: false, signal: c.signal });
    else if (c.location === 'after_turn') m.crosswalks.push({ id: c.id, x: 224, y: 110, w: 18, h: 80, vertical: true, signal: c.signal });
    else if (c.location === 'far') m.crosswalks.push({ id: c.id, x: 140, y: 86, w: 80, h: 18, vertical: false, signal: c.signal });
    else m.crosswalks.push({ id: c.id, x: 100, y: 140, w: 160, h: 18, vertical: false, signal: c.signal });
    c.pedestrians.forEach((p, i) => {
      const pos = pedPos(c.location, p, i);
      const heading = c.location === 'after_turn' ? 0 : 270;
      const path: Pt[] =
        p === 'crossing' || p === 'waiting_to_cross'
          ? c.location === 'after_turn'
            ? [pos, { x: pos.x, y: 96 }]
            : [pos, { x: c.location === 'midblock' ? 90 : 128, y: pos.y }]
          : [pos, { x: pos.x - (c.location === 'after_turn' ? 0 : 20), y: pos.y - (c.location === 'after_turn' ? 20 : 0) }];
      m.actors.push({ id: `${c.id}-p${i}`, type: 'pedestrian', x: pos.x, y: pos.y, heading, state: p, path });
    });
  }

  if (s.templateId === 'signal_intersection') {
    m.signals.push({ x: 236, y: 62, kind: 'main', state: s.signals.vehicle, leftArrow: s.signals.leftArrow });
    if (s.signals.rightTurn !== 'none') m.signals.push({ x: 300, y: 98, kind: 'rightTurn', state: s.signals.rightTurn });
  }

  s.signs.forEach((g, i) => {
    if (g.kind === 'school_zone') m.signs.push({ x: 296, y: 200 - i * 4, kind: g.kind });
    else if (g.kind === 'speed_limit') m.signs.push({ x: 296, y: 244, kind: g.kind, value: g.value });
    else m.signs.push({ x: 262, y: 236, kind: g.kind });
  });

  s.vehicles.forEach((v, i) => {
    let a: Actor;
    const type = v.kind === 'ambulance' ? 'ambulance' : v.kind === 'bus' ? 'bus' : v.kind === 'truck' ? 'truck' : v.kind === 'bike' ? 'bike' : 'car';
    if (v.state === 'queued_beyond') a = { id: v.id, type, x: 200, y: 64 - i * 44, heading: 0 };
    else if (v.state === 'close_ahead') a = { id: v.id, type, x: m.ego.x, y: m.ego.y - 40, heading: 0, path: [{ x: m.ego.x, y: m.ego.y - 40 }, { x: m.ego.x, y: -60 }] };
    else if (v.state === 'far_ahead') a = { id: v.id, type, x: m.ego.x, y: 40, heading: 0, path: [{ x: m.ego.x, y: 40 }, { x: m.ego.x, y: -60 }] };
    else if (s.templateId === 'pre_drive' && v.from === 'behind') a = { id: v.id, type, x: 216, y: 270, heading: 0, path: [{ x: 216, y: 270 }, { x: 216, y: -60 }] };
    else if (v.state === 'adjacent_lane') a = { id: v.id, type, x: 215, y: m.ego.y - 4, heading: 0, path: [{ x: 215, y: m.ego.y - 4 }, { x: 215, y: -60 }] };
    else if (v.state === 'gap_available') a = { id: v.id, type, x: 165, y: 70, heading: 0, path: [{ x: 165, y: 70 }, { x: 165, y: -60 }] };
    else if (v.from === 'behind') a = { id: v.id, type, x: m.ego.x, y: m.ego.y + 56, heading: 0, path: [{ x: m.ego.x, y: m.ego.y + 56 }, { x: m.ego.x - 40, y: 150 }, { x: m.ego.x - 40, y: -60 }] };
    else if (v.intent === 'circulating') a = { id: v.id, type, x: 112, y: 176, heading: 150, path: [{ x: 112, y: 176 }, { x: 150, y: 236 }, { x: 230, y: 238 }, { x: 280, y: 160 }] };
    else if (v.from === 'left') {
      const inX = v.state === 'in_intersection' ? 168 : v.state === 'arriving_same_time' ? 118 : 60;
      a = { id: v.id, type, x: inX, y: 170, heading: 90, path: [{ x: inX, y: 170 }, { x: 420, y: 170 }] };
    } else if (v.from === 'right') {
      const inX = v.state === 'in_intersection' ? 192 : v.state === 'arriving_same_time' ? 244 : 300;
      a = { id: v.id, type, x: inX, y: 130, heading: 270, path: [{ x: inX, y: 130 }, { x: -60, y: 130 }] };
    } else {
      // ahead / oncoming
      const inY = v.state === 'in_intersection' ? 140 : 70;
      a = { id: v.id, type, x: 160, y: inY, heading: 180, path: [{ x: 160, y: inY }, { x: 160, y: 360 }] };
    }
    a.state = v.state;
    m.actors.push(a);
  });

  if (s.officer?.present) m.actors.push({ id: 'officer', type: 'officer', x: 180, y: 150, heading: 180, state: s.officer.gesture });
  if (!m.egoRoute.length) m.egoRoute = [{ x: m.ego.x, y: m.ego.y }, { x: m.ego.x, y: -40 }];
  return m;
}

/** How the ego car moves for an action (replayed after feedback). Wrong choices freeze before the conflict. */
export function egoMotion(m: SceneModel, action: ActionId | 'unknown', safe: boolean): { path: Pt[]; pauseAt?: number; freeze: boolean } {
  const route = m.egoRoute;
  const toStop = [route[0]!, m.egoStop];
  if (m.template === 'pre_drive' && (action === 'stop_and_wait' || action === 'fasten_seatbelts' || (m.cabin?.purpose === 'exit' && action !== 'unknown')))
    return { path: [route[0]!, route[0]!], freeze: !safe };
  switch (action) {
    case 'slow_down':
      return { path: [route[0]!, { x: m.ego.x, y: m.ego.y - 24 }], freeze: !safe };
    case 'fasten_seatbelts':
      return { path: [route[0]!, route[0]!], freeze: false };
    case 'stop_and_wait':
    case 'avoid_intersection_stop':
      return { path: toStop, freeze: false };
    case 'pull_right_yield':
      return { path: [route[0]!, { x: m.ego.x + 18, y: m.ego.y - 30 }], freeze: false };
    case 'keep_lane':
      return { path: [route[0]!, { x: m.ego.x, y: m.ego.y - 60 }], freeze: false };
    case 'stop_then_proceed':
    case 'yield_then_proceed':
      return safe ? { path: route, pauseAt: 1, freeze: false } : { path: route.slice(0, 3), pauseAt: 1, freeze: true };
    default:
      // proceed / proceed_slowly / change_lane / speed_through / horn_and_go
      return safe ? { path: route, freeze: false } : { path: route.slice(0, Math.min(3, route.length)), freeze: true };
  }
}
