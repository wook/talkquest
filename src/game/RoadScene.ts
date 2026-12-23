/**
 * Renderer: a Phaser scene that draws a SceneModel (built from RoadState) with vector shapes only.
 * Signal colours, arrows, crosswalks and signs are drawn from the model; no generated images.
 * It only replays outcomes — grading happens on the server.
 */
import Phaser from 'phaser';
import { egoMotion, H, W, type Actor, type Pt, type SceneModel } from './layout.ts';
import type { ActionId } from '../../shared/license/types.ts';

export interface RoadSceneData {
  model: SceneModel;
  carColor: number;
  reducedMotion: boolean;
}

const C = {
  grass: 0xcfe8b8,
  road: 0x8a8f98,
  roadSchool: 0xc9726b,
  yellow: 0xffd54f,
  white: 0xffffff,
  sidewalk: 0xf3e5d0,
  dark: 0x37474f,
  red: 0xe53935,
  amber: 0xffb300,
  green: 0x2e9d4f,
  dim: 0x4a5056,
};

export class RoadScene extends Phaser.Scene {
  private data0!: RoadSceneData;
  private ego!: Phaser.GameObjects.Container;
  private actors = new Map<string, Phaser.GameObjects.Container>();
  private world!: Phaser.GameObjects.Container;

  constructor() {
    super('road');
  }

  init(data: RoadSceneData) {
    this.data0 = data;
    this.actors.clear();
  }

  create() {
    const { model } = this.data0;
    // 2.5D: the whole world is drawn slightly squashed vertically, buildings get a front face
    this.world = this.add.container(0, 12).setScale(1, 0.94);
    const g = this.add.graphics();
    this.world.add(g);
    g.fillStyle(C.grass).fillRect(0, -20, W, H + 40);
    g.fillStyle(C.sidewalk);
    for (const r of model.roads) g.fillRect(r.x - 8, r.y, r.w + 16, r.h);
    for (const b of model.buildings) {
      g.fillStyle(0x000000, 0.12).fillRoundedRect(b.x + 4, b.y + 8, b.w, b.h, 10);
      g.fillStyle(Phaser.Display.Color.ValueToColor(b.color).darken(12).color).fillRoundedRect(b.x, b.y + 10, b.w, b.h - 10, 10);
      g.fillStyle(b.color).fillRoundedRect(b.x, b.y, b.w, b.h - 14, 10);
      g.fillStyle(b.roof).fillRoundedRect(b.x + 6, b.y + 4, b.w - 12, 16, 8);
      g.fillStyle(0xfff8e1);
      for (let i = 0; i < 3; i++) g.fillRoundedRect(b.x + 12 + i * ((b.w - 24) / 3), b.y + 28, 14, 14, 4);
    }
    const roadColor = model.schoolZone ? C.roadSchool : C.road;
    g.fillStyle(roadColor);
    for (const r of model.roads) g.fillRect(r.x, r.y, r.w, r.h);
    if (model.roundabout) {
      const rb = model.roundabout;
      g.fillStyle(C.road).fillCircle(rb.cx, rb.cy, rb.r);
      g.fillStyle(0x9ccc65).fillCircle(rb.cx, rb.cy, rb.island);
      g.lineStyle(3, C.white, 0.9).strokeCircle(rb.cx, rb.cy, rb.island + 4);
      // counter-clockwise arrows on the ring
      g.fillStyle(C.white, 0.9);
      for (const a of [0, 90, 180, 270]) {
        const rad = Phaser.Math.DegToRad(a);
        const x = rb.cx + Math.cos(rad) * (rb.island + 26);
        const y = rb.cy + Math.sin(rad) * (rb.island + 26);
        const t = rad - Math.PI / 2; // tangent pointing counter-clockwise on screen
        g.fillTriangle(x + Math.cos(t) * 8, y + Math.sin(t) * 8, x + Math.cos(t + 2.4) * 6, y + Math.sin(t + 2.4) * 6, x + Math.cos(t - 2.4) * 6, y + Math.sin(t - 2.4) * 6);
      }
    }
    for (const l of model.laneLines) {
      if (l.style === 'center') {
        g.lineStyle(2, C.yellow);
        const vertical = l.x1 === l.x2;
        g.lineBetween(l.x1 - (vertical ? 2 : 0), l.y1 - (vertical ? 0 : 2), l.x2 - (vertical ? 2 : 0), l.y2 - (vertical ? 0 : 2));
        g.lineBetween(l.x1 + (vertical ? 2 : 0), l.y1 + (vertical ? 0 : 2), l.x2 + (vertical ? 2 : 0), l.y2 + (vertical ? 0 : 2));
      } else if (l.style === 'solid_white') {
        g.lineStyle(3, C.white).lineBetween(l.x1, l.y1, l.x2, l.y2);
      } else {
        g.lineStyle(2, C.white, 0.9);
        const len = Math.hypot(l.x2 - l.x1, l.y2 - l.y1);
        for (let d = 0; d < len; d += 22) {
          const t1 = d / len;
          const t2 = Math.min(1, (d + 12) / len);
          g.lineBetween(l.x1 + (l.x2 - l.x1) * t1, l.y1 + (l.y2 - l.y1) * t1, l.x1 + (l.x2 - l.x1) * t2, l.y1 + (l.y2 - l.y1) * t2);
        }
      }
    }
    g.lineStyle(4, C.white);
    for (const s of model.stopLines) g.lineBetween(s.x1, s.y1, s.x2, s.y2);
    for (const cw of model.crosswalks) {
      g.fillStyle(C.white, 0.95);
      if (cw.vertical) for (let y = cw.y + 2; y < cw.y + cw.h; y += 10) g.fillRect(cw.x, y, cw.w, 5);
      else for (let x = cw.x + 2; x < cw.x + cw.w; x += 10) g.fillRect(x, cw.y, 5, cw.h);
    }
    for (const s of model.signs) this.drawSign(s.x, s.y, s.kind, s.value);
    for (const s of model.signals) this.drawSignal(s.x, s.y, s.kind, s.state, s.leftArrow);
    for (const a of model.actors) {
      const c = this.drawActor(a);
      this.actors.set(a.id, c);
    }
    this.ego = this.drawCar(model.ego.x, model.ego.y, model.ego.heading, this.data0.carColor, true);
    if (model.rain) this.drawRain();
    if (model.night) this.add.rectangle(W / 2, H / 2, W, H, 0x0d1b2a, 0.35);
    if (model.cabin) this.drawCabin(model.cabin);
    this.game.events.emit('SCENARIO_READY');
  }

  private drawSignal(x: number, y: number, kind: 'main' | 'rightTurn', state: string, leftArrow?: string) {
    const lamps = kind === 'main' ? (leftArrow && leftArrow !== 'none' ? 4 : 3) : 3;
    const box = this.add.container(x, y);
    this.world.add(box);
    const g = this.add.graphics();
    box.add(g);
    const w = lamps * 16 + 6;
    g.fillStyle(0x263238).fillRoundedRect(-w / 2, -10, w, 20, 6);
    g.fillStyle(0x263238).fillRect(-2, 10, 4, 26);
    const colors = [C.red, C.amber, C.green, C.green];
    const lit = (i: number) => {
      if (kind === 'rightTurn') return (state === 'red' && i === 0) || (state === 'yellow' && i === 1) || (state === 'green' && i === 2);
      if (i === 3) return leftArrow === 'green';
      return ((state === 'red' || state === 'flashing_red') && i === 0) || ((state === 'yellow' || state === 'flashing_yellow') && i === 1) || (state === 'green' && i === 2);
    };
    const flashing = kind === 'main' && (state === 'flashing_red' || state === 'flashing_yellow');
    for (let i = 0; i < lamps; i++) {
      const cx = -w / 2 + 11 + i * 16;
      const on = lit(i);
      const lamp = this.add.graphics();
      lamp.fillStyle(on ? colors[i]! : C.dim).fillCircle(cx, 0, 6);
      if (on) lamp.lineStyle(2, 0xffffff, 0.8).strokeCircle(cx, 0, 7);
      box.add(lamp);
      // arrows drawn on arrow lamps so meaning never depends on colour alone
      if (kind === 'rightTurn' || i === 3) {
        const a = this.add.graphics();
        a.fillStyle(on ? 0xffffff : 0x8a9096);
        const dir = kind === 'rightTurn' ? 1 : -1;
        a.fillTriangle(cx + 4 * dir, 0, cx - 1 * dir, -4, cx - 1 * dir, 4);
        a.fillRect(dir > 0 ? cx - 4 : cx + 1, -1, 4, 2);
        box.add(a);
      }
      if (on && flashing && !this.data0.reducedMotion) this.tweens.add({ targets: lamp, alpha: 0.25, duration: 450, yoyo: true, repeat: -1 });
    }
  }

  private drawSign(x: number, y: number, kind: string, value?: number) {
    const c = this.add.container(x, y);
    this.world.add(c);
    const g = this.add.graphics();
    c.add(g);
    g.fillStyle(0x6d4c41).fillRect(-2, 0, 4, 24);
    const label = (t: string, color = '#ffffff', size = 9) => c.add(this.add.text(0, -12, t, { fontFamily: 'sans-serif', fontSize: `${size}px`, color, fontStyle: 'bold' }).setOrigin(0.5));
    if (kind === 'stop') {
      // 규제표지 227 일시정지: red octagon with "정지 STOP" (공식 문제은행 899번 그림으로 모양 확인)
      const oct = (r: number) => Array.from({ length: 8 }, (_, i) => new Phaser.Geom.Point(Math.cos(((i * 45 + 22.5) * Math.PI) / 180) * r, -14 + Math.sin(((i * 45 + 22.5) * Math.PI) / 180) * r));
      g.fillStyle(C.white).fillPoints(oct(16), true);
      g.fillStyle(C.red).fillPoints(oct(14), true);
      c.add(this.add.text(0, -18, '정지', { fontFamily: 'sans-serif', fontSize: '8px', color: '#ffffff', fontStyle: 'bold' }).setOrigin(0.5));
      c.add(this.add.text(0, -9, 'STOP', { fontFamily: 'sans-serif', fontSize: '7px', color: '#ffffff', fontStyle: 'bold' }).setOrigin(0.5));
    } else if (kind === 'school_zone') {
      g.fillStyle(0xffeb3b).fillRoundedRect(-18, -26, 36, 26, 4);
      g.lineStyle(2, 0x1a237e).strokeRoundedRect(-18, -26, 36, 26, 4);
      label('어린이', '#1a237e', 8);
    } else if (kind === 'speed_limit') {
      g.fillStyle(C.white).fillCircle(0, -14, 14);
      g.lineStyle(4, C.red).strokeCircle(0, -14, 13);
      c.add(this.add.text(0, -14, String(value ?? ''), { fontFamily: 'sans-serif', fontSize: '11px', color: '#111111', fontStyle: 'bold' }).setOrigin(0.5));
    } else if (kind === 'roundabout') {
      g.fillStyle(0x1e88e5).fillCircle(0, -14, 13);
      g.lineStyle(2, C.white).strokeCircle(0, -14, 7);
      g.fillStyle(C.white).fillTriangle(7, -18, 10, -12, 4, -12);
    }
  }

  /** Static rain streaks (no animation, so it also suits 움직임 줄이기). */
  private drawRain() {
    const g = this.add.graphics();
    g.fillStyle(0x546e7a, 0.18).fillRect(0, 0, W, H);
    g.lineStyle(1.5, 0xe3f2fd, 0.75);
    for (let i = 0; i < 70; i++) {
      const x = (i * 53) % W;
      const y = (i * 97) % H;
      g.lineBetween(x, y, x - 4, y + 12);
    }
  }

  /** 차 안 좌석 패널: belted seats show a strap ✓, unbelted show ✕; infants show the child seat or its absence. */
  private drawCabin(cabin: NonNullable<SceneModel['cabin']>) {
    const c = this.add.container(10, 96);
    const g = this.add.graphics();
    c.add(g);
    g.fillStyle(0xffffff, 0.95).fillRoundedRect(0, 0, 100, 190, 14);
    g.lineStyle(2, 0x37474f).strokeRoundedRect(0, 0, 100, 190, 14);
    c.add(this.add.text(50, 10, cabin.purpose === 'exit' ? '차 안 · 내리기 전' : '차 안 · 출발 전', { fontFamily: 'sans-serif', fontSize: '10px', color: '#37474f', fontStyle: 'bold' }).setOrigin(0.5, 0));
    g.fillStyle(this.data0.carColor, 0.25).fillRoundedRect(12, 28, 76, 150, 22);
    const pos: Record<string, { x: number; y: number }> = { driver: { x: 32, y: 64 }, front: { x: 68, y: 64 }, rear_left: { x: 32, y: 132 }, rear_right: { x: 68, y: 132 } };
    for (const [seat, p] of Object.entries(pos)) {
      g.fillStyle(0x90a4ae).fillRoundedRect(p.x - 14, p.y - 14, 28, 34, 8);
      const o = cabin.occupants.find((x) => x.seat === seat);
      if (!o) continue;
      const infant = o.kind === 'infant';
      if (infant && o.childSeat) g.fillStyle(0x1e88e5).fillRoundedRect(p.x - 12, p.y - 10, 24, 28, 10);
      g.fillStyle(0xffccbc).fillCircle(p.x, p.y - 2, infant ? 6 : 8);
      g.fillStyle(0x26a69a).fillRoundedRect(p.x - (infant ? 6 : 9), p.y + 6, infant ? 12 : 18, infant ? 8 : 12, 4);
      const ok = o.belted && (!infant || o.childSeat);
      if (o.belted) g.lineStyle(3, 0x263238).lineBetween(p.x - 9, p.y + 2, p.x + 8, p.y + 18);
      c.add(this.add.text(p.x + 10, p.y - 16, ok ? '✓' : '✕', { fontFamily: 'sans-serif', fontSize: '14px', color: ok ? '#1b7f3b' : '#c62828', fontStyle: 'bold' }));
    }
    if (cabin.purpose === 'exit') {
      g.fillStyle(0xffb300).fillTriangle(10, 56, 2, 70, 18, 70);
      c.add(this.add.text(50, 182, '운전석 문 ←', { fontFamily: 'sans-serif', fontSize: '9px', color: '#37474f' }).setOrigin(0.5, 1));
    }
  }

  private drawCar(x: number, y: number, heading: number, color: number, isEgo = false, len = 30, wid = 18) {
    const c = this.add.container(x, y);
    this.world.add(c);
    const g = this.add.graphics();
    c.add(g);
    g.fillStyle(0x000000, 0.18).fillEllipse(2, 4, wid + 6, len + 6);
    g.fillStyle(0x37474f);
    for (const [wx, wy] of [[-wid / 2 - 1, -len / 3], [wid / 2 - 3, -len / 3], [-wid / 2 - 1, len / 4], [wid / 2 - 3, len / 4]] as const) g.fillRoundedRect(wx, wy, 4, 8, 2);
    g.fillStyle(color).fillRoundedRect(-wid / 2, -len / 2, wid, len, 8);
    g.fillStyle(Phaser.Display.Color.ValueToColor(color).lighten(18).color).fillRoundedRect(-wid / 2 + 3, -len / 2 + 9, wid - 6, len / 2, 6);
    // headlight eyes at the front
    g.fillStyle(0xffffff).fillCircle(-wid / 4, -len / 2 + 4, 3.4).fillCircle(wid / 4, -len / 2 + 4, 3.4);
    g.fillStyle(0x263238).fillCircle(-wid / 4, -len / 2 + 3.4, 1.6).fillCircle(wid / 4, -len / 2 + 3.4, 1.6);
    if (isEgo) {
      g.lineStyle(2, 0xffffff, 0.9).strokeRoundedRect(-wid / 2 - 2, -len / 2 - 2, wid + 4, len + 4, 9);
    }
    c.setAngle(heading);
    return c;
  }

  private drawActor(a: Actor) {
    if (a.type === 'pedestrian') {
      const c = this.add.container(a.x, a.y);
      this.world.add(c);
      const g = this.add.graphics();
      c.add(g);
      g.fillStyle(0x000000, 0.15).fillEllipse(1, 5, 12, 6);
      g.fillStyle(a.state === 'waiting_to_cross' ? 0x7e57c2 : 0x26a69a).fillRoundedRect(-5, -4, 10, 12, 4);
      g.fillStyle(0xffccbc).fillCircle(0, -8, 5);
      c.setScale(1.5);
      return c;
    }
    if (a.type === 'officer') {
      const c = this.add.container(a.x, a.y);
      this.world.add(c);
      const g = this.add.graphics();
      c.add(g);
      g.fillStyle(0xffffff).fillCircle(0, 0, 16);
      g.fillStyle(0x1565c0).fillRoundedRect(-6, -6, 12, 16, 4);
      g.fillStyle(0xffccbc).fillCircle(0, -10, 5);
      g.fillStyle(0x0d47a1).fillRect(-6, -16, 12, 4);
      g.fillStyle(0xffffff);
      if (a.state === 'stop') g.fillRect(4, -20, 4, 12); // arm raised: stop
      else g.fillRect(6, -2, 14, 4); // arm out: go
      return c;
    }
    if (a.type === 'bike') {
      const c = this.add.container(a.x, a.y);
      this.world.add(c);
      const g = this.add.graphics();
      c.add(g);
      g.fillStyle(0x000000, 0.15).fillEllipse(1, 4, 10, 26);
      g.fillStyle(0x263238).fillRoundedRect(-2, -13, 4, 26, 2);
      g.fillStyle(0xef6c00).fillRoundedRect(-5, -4, 10, 10, 3);
      g.fillStyle(0xffccbc).fillCircle(0, -6, 4);
      c.setAngle(a.heading);
      return c;
    }
    const color = a.type === 'ambulance' ? 0xffffff : a.type === 'bus' ? 0x66bb6a : a.type === 'truck' ? 0x90a4ae : 0x5c9ded;
    const len = a.type === 'bus' || a.type === 'truck' ? 46 : 30;
    const c = this.drawCar(a.x, a.y, a.heading, color, false, len, a.type === 'bus' || a.type === 'truck' ? 20 : 18);
    if (a.type === 'ambulance') {
      const g = this.add.graphics();
      g.fillStyle(C.red).fillRect(-2, -6, 4, 12).fillRect(-6, -2, 12, 4);
      g.fillStyle(0x1e88e5).fillRect(-7, -12, 6, 3);
      g.fillStyle(C.red).fillRect(1, -12, 6, 3);
      c.add(g);
    }
    return c;
  }

  /** Replays the result. Wrong choices freeze just before the conflict (no crash animation). */
  playOutcome(action: ActionId | 'unknown', safe: boolean): Promise<void> {
    const m = this.data0.model;
    const motion = egoMotion(m, action, safe);
    const reduced = this.data0.reducedMotion;
    return new Promise((resolve) => {
      if (reduced) {
        const last = motion.path[motion.path.length - 1]!;
        this.ego.setPosition(last.x, last.y);
        this.finish(motion.freeze, resolve);
        return;
      }
      // other road users move first when the right action was to yield / wait
      for (const a of m.actors) {
        const c = this.actors.get(a.id);
        if (c && a.path && a.path.length > 1) this.followPath(c, a.path, 1400);
      }
      this.followPath(this.ego, motion.path, safe ? 1800 : 1200, motion.pauseAt).then(() => this.finish(motion.freeze, resolve));
    });
  }

  private finish(freeze: boolean, resolve: () => void) {
    if (freeze) {
      const g = this.add.graphics();
      g.lineStyle(4, 0xff1744, 1).strokeCircle(this.ego.x, this.ego.y * 0.94 + 12, 24);
      this.cameras.main.flash(reduceFlash(this.data0.reducedMotion), 255, 200, 200);
    }
    this.game.events.emit('OUTCOME_DONE', { freeze });
    resolve();
  }

  private followPath(obj: Phaser.GameObjects.Container, path: Pt[], duration: number, pauseAt?: number): Promise<void> {
    return new Promise((resolve) => {
      const steps = path.slice(1);
      const total = steps.reduce((n, p, i) => n + Math.hypot(p.x - path[i]!.x, p.y - path[i]!.y), 0) || 1;
      const go = (i: number) => {
        if (i >= steps.length) return resolve();
        const from = path[i]!;
        const to = steps[i]!;
        const d = Math.hypot(to.x - from.x, to.y - from.y);
        const angle = Phaser.Math.RadToDeg(Math.atan2(to.y - from.y, to.x - from.x)) + 90;
        if (d > 1) obj.setAngle(angle);
        this.tweens.add({
          targets: obj,
          x: to.x,
          y: to.y,
          duration: Math.max(120, (d / total) * duration),
          onComplete: () => (pauseAt === i + 1 ? this.time.delayedCall(700, () => go(i + 1)) : go(i + 1)),
        });
      };
      go(0);
    });
  }
}

const reduceFlash = (reduced: boolean) => (reduced ? 0 : 160);
