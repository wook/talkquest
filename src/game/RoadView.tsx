import { forwardRef, useEffect, useImperativeHandle, useRef, useState } from 'react';
import type { RoadState, ActionId } from '../../shared/license/types.ts';
import { buildScene, H, signalLamps, W } from './layout.ts';
import type { RoadScene } from './RoadScene.ts';

export interface RoadViewHandle {
  playOutcome: (action: ActionId | 'unknown', safe: boolean) => Promise<void>;
}

interface Props {
  roadState: RoadState;
  carColor: number;
  reducedMotion: boolean;
  label: string;
}

/**
 * React ↔ Phaser boundary (guide §10): React owns questions and input; Phaser only draws and replays.
 * Phaser is loaded lazily, one game per mounted view, destroyed (with its timers and listeners) on unmount
 * or when the scene changes, so events from a previous scene never fire twice.
 */
export const RoadView = forwardRef<RoadViewHandle, Props>(function RoadView({ roadState, carColor, reducedMotion, label }, ref) {
  const host = useRef<HTMLDivElement>(null);
  const sceneRef = useRef<RoadScene | null>(null);
  const [status, setStatus] = useState<'loading' | 'ready' | 'failed'>('loading');
  const key = JSON.stringify(roadState);
  // lit lamps per head (e.g. "main:red rightTurn:green"), mirrors what the canvas draws; used by tests
  const lit = buildScene(roadState)
    .signals.map((h) => `${h.kind}:${signalLamps(h).filter((l) => l.on).map((l) => (l.arrow ? `${l.tone}-arrow` : l.tone)).join('+') || 'off'}`)
    .join(' ');

  useEffect(() => {
    let game: import('phaser').Game | null = null;
    let cancelled = false;
    setStatus('loading');
    (async () => {
      try {
        const [{ default: Phaser }, { RoadScene }] = await Promise.all([import('phaser'), import('./RoadScene.ts')]);
        if (cancelled || !host.current) return;
        const scene = new RoadScene();
        game = new Phaser.Game({
          type: Phaser.AUTO,
          parent: host.current,
          width: W,
          height: H,
          backgroundColor: '#cfe8b8',
          banner: false,
          audio: { noAudio: true },
          scale: { mode: Phaser.Scale.FIT, autoCenter: Phaser.Scale.CENTER_HORIZONTALLY },
          render: { antialias: true, roundPixels: false },
          scene: [],
        });
        game.events.once('SCENARIO_READY', () => !cancelled && setStatus('ready'));
        game.scene.add('road', scene, true, { model: buildScene(JSON.parse(key) as RoadState), carColor, reducedMotion });
        sceneRef.current = scene;
      } catch {
        if (!cancelled) setStatus('failed');
      }
    })();
    return () => {
      cancelled = true;
      sceneRef.current = null;
      game?.destroy(true);
    };
  }, [key, carColor, reducedMotion]);

  useImperativeHandle(ref, () => ({
    playOutcome: (action, safe) => sceneRef.current?.playOutcome(action, safe) ?? Promise.resolve(),
  }));

  return (
    <div className="roadview">
      <div ref={host} className="roadview-canvas" role="img" aria-label={label} data-status={status} data-lit={lit || undefined} />
      {status === 'loading' && <div className="roadview-note">도로를 그리는 중…</div>}
      {status === 'failed' && <div className="roadview-note">그림을 불러오지 못했어요. 아래 조건 설명으로 판단할 수 있어요.</div>}
    </div>
  );
});
