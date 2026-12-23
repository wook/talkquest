import { lazy, Suspense } from 'react';
import { useOnline } from './online.ts';
import { createBrowserRouter, RouterProvider, Link, Outlet, useRouteError } from 'react-router';
import { useSettings } from './settings.ts';
import { HomePage } from '../pages/HomePage.tsx';
import { PlayPage } from '../pages/PlayPage.tsx';
import { ExamPage } from '../pages/ExamPage.tsx';
import { ProgressPage } from '../pages/ProgressPage.tsx';
import { GaragePage } from '../pages/GaragePage.tsx';
import { SettingsPage } from '../pages/SettingsPage.tsx';
import { AboutPage } from '../pages/AboutPage.tsx';
import { StartPage } from '../pages/StartPage.tsx';
import { CardsPage } from '../pages/CardsPage.tsx';

const AdminPage = lazy(() => import('../pages/AdminPage.tsx'));

/** Router basename = Vite base without the trailing slash (guide §11). */
export const BASENAME = import.meta.env.BASE_URL.replace(/\/$/, '');

function Shell() {
  const s = useSettings();
  const online = useOnline();
  return (
    <div className={`app${s.largeText ? ' large-text' : ''}${s.reducedMotion ? ' reduced-motion' : ''}`}>
      <header className="topbar">
        <Link to="/" className="brand" aria-label="부릉면허 처음으로">
          <span aria-hidden>🚗</span> 부릉면허
        </Link>
        <nav aria-label="주요 메뉴">
          <Link to="/cards">도감</Link>
          <Link to="/progress">진도</Link>
          <Link to="/garage">차고</Link>
          <Link to="/settings">설정</Link>
        </nav>
      </header>
      <main>
        {!online && (
          <p className="card warn" role="status" data-testid="offline">
            오프라인이에요. 채점과 기록은 서버에서 하므로 학습·연습 평가는 연결된 뒤에 이어서 할 수 있어요. 보낸 답은 이 기기에 보관했다가 다시 보내요.
          </p>
        )}
        <Outlet />
      </main>
    </div>
  );
}

function ErrorPage() {
  const e = useRouteError() as { status?: number } | undefined;
  return (
    <div className="card">
      <h1>{e?.status === 404 ? '길을 잃었어요' : '문제가 생겼어요'}</h1>
      <p>
        <Link to="/">처음 화면으로 돌아가기</Link>
      </p>
    </div>
  );
}

const router = createBrowserRouter(
  [
    {
      path: '/',
      element: <Shell />,
      errorElement: <ErrorPage />,
      children: [
        { index: true, element: <HomePage /> },
        { path: 'start', element: <StartPage /> },
        { path: 'cards', element: <CardsPage /> },
        { path: 'cards/:cardId', element: <CardsPage /> },
        { path: 'play/zone/:zoneId', element: <PlayPage mode="zone" /> },
        { path: 'play/bank', element: <PlayPage mode="bank" /> },
        { path: 'play/review', element: <PlayPage mode="review" /> },
        { path: 'exam', element: <ExamPage /> },
        { path: 'exam/:examId', element: <ExamPage /> },
        { path: 'progress', element: <ProgressPage /> },
        { path: 'garage', element: <GaragePage /> },
        { path: 'settings', element: <SettingsPage /> },
        { path: 'about', element: <AboutPage /> },
        {
          path: 'admin',
          element: (
            <Suspense fallback={<p className="muted">불러오는 중…</p>}>
              <AdminPage />
            </Suspense>
          ),
        },
        { path: '*', element: <ErrorPage /> },
      ],
    },
  ],
  { basename: BASENAME },
);

export function App() {
  return <RouterProvider router={router} />;
}
