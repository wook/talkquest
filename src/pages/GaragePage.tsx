import { useEffect, useState } from 'react';
import { api, ensureGuest } from '../api.ts';
import { CAR_COLORS, setSettings, useSettings } from '../app/settings.ts';

/** 차고: colours unlock with concepts that reached 확인 중 or 익숙함 — safe judgement, never speed. */
export function GaragePage() {
  const s = useSettings();
  const [earned, setEarned] = useState(0);
  useEffect(() => {
    ensureGuest()
      .then(() => api.progress())
      .then((p) => setEarned(p.concepts.filter((c) => c.state === 'checking' || c.state === 'familiar').length))
      .catch(() => {});
  }, []);
  return (
    <div>
      <h1>차고</h1>
      <p className="small">다른 장면에서도 이유까지 맞힌 개념(확인 중·익숙함)이 늘면 새 색이 열려요. 지금 {earned}개.</p>
      <div className="garage">
        {CAR_COLORS.map((c) => {
          const open = earned >= c.need;
          const hex = '#' + c.color.toString(16).padStart(6, '0');
          return (
            <button key={c.color} type="button" className={`swatch${s.carColor === c.color ? ' on' : ''}`} disabled={!open} aria-pressed={s.carColor === c.color} onClick={() => setSettings({ carColor: c.color })}>
              <span className="dot" style={{ background: hex }} aria-hidden />
              {c.name}
              {!open && <span className="small muted"> · 개념 {c.need}개</span>}
            </button>
          );
        })}
      </div>
    </div>
  );
}
