import { useEffect, useState } from 'react';
import { Link } from 'react-router';
import { ApiError, api, clearToken, ensureGuest, setToken } from '../api.ts';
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
      <TransferSection />
      <p>
        <Link to="/about">자료 출처와 안내</Link>
      </p>
    </div>
  );
}

/** 기기 이전 코드 (guide §15): 계정 없이 게스트 기록을 다른 기기로 옮긴다. 서버 발급·1회용·10분 만료·해시 저장. */
function TransferSection() {
  const [issued, setIssued] = useState<{ code: string; expiresAt: number; skew: number } | null>(null);
  const [left, setLeft] = useState(0);
  const [input, setInput] = useState('');
  const [msg, setMsg] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  useEffect(() => {
    if (!issued) return;
    const tick = () => setLeft(Math.max(0, Math.round((issued.expiresAt - (Date.now() + issued.skew)) / 1000)));
    tick();
    const t = setInterval(tick, 1000);
    return () => clearInterval(t);
  }, [issued]);
  const make = async () => {
    setMsg(null);
    try {
      await ensureGuest();
      const r = await api.createTransferCode();
      setIssued({ code: r.code, expiresAt: r.expiresAt, skew: r.serverNow - Date.now() });
    } catch (e) {
      setMsg(e instanceof ApiError && e.message !== e.code ? e.message : '코드를 만들지 못했어요.');
    }
  };
  const redeem = async () => {
    if (!confirm('이 기기에서 지금 쓰던 게스트 기록 대신, 코드를 만든 기기의 기록을 불러올까요? 두 기록은 합쳐지지 않아요.')) return;
    setBusy(true);
    setMsg(null);
    try {
      const r = await api.redeemTransferCode(input);
      setToken(r.token);
      setMsg(r.note);
      setTimeout(() => location.assign(import.meta.env.BASE_URL), 1500);
    } catch (e) {
      setMsg(e instanceof ApiError && e.message !== e.code ? e.message : '기록을 옮기지 못했어요. 연결을 확인해 주세요.');
    } finally {
      setBusy(false);
    }
  };
  return (
    <section className="card" data-testid="transfer">
      <h2>다른 기기로 기록 옮기기</h2>
      <p className="small">
        회원가입이 없어서, 진도는 이 기기에 저장된 게스트 열쇠로만 열 수 있어요. 다른 기기로 옮기려면 여기서 <strong>기기 이전 코드</strong>를 만들고, 새 기기의 같은 설정 화면에 입력하세요.
      </p>
      <ul className="small">
        <li>코드는 서버가 만들고, 10분 동안 한 번만 쓸 수 있어요. 새 코드를 만들면 전에 만든 코드는 바로 쓸 수 없어요.</li>
        <li>서버에는 코드 자체가 아니라 해시만 남아요. 코드를 다른 사람에게 보여 주지 마세요.</li>
        <li>코드를 쓰면 기록은 새 기기로 옮겨지고, 원래 기기의 열쇠는 더 이상 열리지 않아요(원래 기기는 새 게스트로 시작해요).</li>
        <li>새 기기에 있던 게스트 기록은 합치지 않아요. 같은 풀이를 두 번 세지 않기 위해서예요.</li>
        <li>
          <strong>복구의 한계</strong>: 브라우저 데이터를 지우거나 기기를 잃어버린 <em>뒤에는</em> 코드를 만들 수 없어 기록을 되찾을 수 없어요. 이름·연락처를 받지 않아 본인 확인으로 되살릴 방법도 없어요. 미리 코드를 만들어 옮겨 두세요.
        </li>
      </ul>
      <button type="button" className="btn" onClick={make} data-testid="make-code">
        이 기기의 기록을 옮길 코드 만들기
      </button>
      {issued && (
        <p className="transfer-code" aria-live="polite">
          <strong data-testid="transfer-code">{issued.code}</strong> · {left > 0 ? `${Math.floor(left / 60)}분 ${left % 60}초 남음` : '만료됨'}
        </p>
      )}
      <label className="small">
        다른 기기에서 만든 코드
        <input className="input" value={input} onChange={(e) => setInput(e.target.value)} placeholder="ABCD-EFGH-JKMN" autoCapitalize="characters" autoComplete="off" />
      </label>
      <button type="button" className="btn primary" disabled={busy || input.replace(/[^A-Za-z0-9]/g, '').length !== 12} onClick={redeem} data-testid="redeem-code">
        이 기기로 기록 가져오기
      </button>
      {msg && (
        <p className="small" role="status">
          {msg}
        </p>
      )}
    </section>
  );
}
