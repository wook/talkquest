import { Link } from 'react-router';
import { clearToken } from '../api.ts';
import { setSettings, useSettings } from '../app/settings.ts';

export function SettingsPage() {
  const s = useSettings();
  return (
    <div>
      <h1>설정</h1>
      <section className="card">
        <label className="toggle">
          <input type="checkbox" checked={s.reducedMotion} onChange={(e) => setSettings({ reducedMotion: e.target.checked })} />
          움직임·깜빡임 줄이기 (점멸 신호는 글자로 표시)
        </label>
        <label className="toggle">
          <input type="checkbox" checked={s.largeText} onChange={(e) => setSettings({ largeText: e.target.checked })} />
          큰 글자
        </label>
      </section>
      <section className="card">
        <h2>게스트 기록</h2>
        <p className="small">
          회원가입 없이 이 기기에 저장된 게스트 열쇠로 서버에 진도를 저장해요. 브라우저 데이터를 지우면 이 열쇠가 사라져 기존 기록을 다시 불러올 수 없어요. 이름·생년월일은 받지 않아요.
        </p>
        <button
          type="button"
          className="btn"
          onClick={() => {
            if (confirm('새 게스트로 시작할까요? 지금 기록은 이 기기에서 더 이상 열 수 없어요.')) {
              clearToken();
              location.assign(import.meta.env.BASE_URL);
            }
          }}
        >
          새 게스트로 시작
        </button>
      </section>
      <p>
        <Link to="/about">자료 출처와 안내</Link>
      </p>
    </div>
  );
}
