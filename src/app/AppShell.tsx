import { NavLink, Outlet, useLocation } from 'react-router';
import { UpdateBanner } from './UpdateBanner';

const TABS = [
  { to: '/', label: '오늘', icon: '☀️', end: true },
  { to: '/town', label: '마을', icon: '🗺️' },
  { to: '/skills', label: '실력', icon: '📈' },
  { to: '/collection', label: '도감', icon: '🎒' },
];

export function AppShell() {
  const loc = useLocation();
  const inMission = loc.pathname.startsWith('/mission') || loc.pathname.startsWith('/review');
  return (
    <div className="shell">
      {/* a button, not href="#main": with hash routing an in-page anchor would change the route */}
      <button type="button" className="skip" onClick={() => document.getElementById('main')?.focus()}>
        본문으로 건너뛰기
      </button>
      <header className="topbar">
        <NavLink to="/" className="brand" aria-label="SpeakQuest 홈">
          SpeakQuest <span className="small muted">영어회화 마을</span>
        </NavLink>
        <NavLink to="/settings" className="settings-link" aria-label="설정">⚙️</NavLink>
      </header>
      <UpdateBanner hidden={inMission} />
      <main id="main" tabIndex={-1}>
        <Outlet />
      </main>
      <nav className="tabbar" aria-label="주요 화면">
        {TABS.map((t) => (
          <NavLink key={t.to} to={t.to} end={t.end} className={({ isActive }) => `tab ${isActive ? 'active' : ''}`}>
            <span aria-hidden="true">{t.icon}</span>
            <span>{t.label}</span>
          </NavLink>
        ))}
      </nav>
    </div>
  );
}
