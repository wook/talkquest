import { createHashRouter, RouterProvider } from 'react-router';
import { AppShell } from './AppShell';
import { SettingsProvider } from './settings';
import { HomePage } from '../features/home/HomePage';
import { TownPage } from '../features/town/TownPage';
import { MissionPage } from '../features/mission/MissionPage';
import { ResultsPage } from '../features/results/ResultsPage';
import { SkillsPage } from '../features/skills/SkillsPage';
import { CollectionPage } from '../features/collection/CollectionPage';
import { SettingsPage } from '../features/settings/SettingsPage';
import { ReviewPage } from '../features/review/ReviewPage';
import { ErrorPage } from './ErrorPage';

const router = createHashRouter([
  {
    path: '/',
    element: <AppShell />,
    errorElement: <ErrorPage />,
    children: [
      { index: true, element: <HomePage /> },
      { path: 'town', element: <TownPage /> },
      { path: 'mission/:missionId', element: <MissionPage /> },
      { path: 'results/:sessionId', element: <ResultsPage /> },
      { path: 'review', element: <ReviewPage /> },
      { path: 'skills', element: <SkillsPage /> },
      { path: 'collection', element: <CollectionPage /> },
      { path: 'settings', element: <SettingsPage /> },
      { path: '*', element: <ErrorPage /> },
    ],
  },
]);

export function App() {
  return (
    <SettingsProvider>
      <RouterProvider router={router} />
    </SettingsProvider>
  );
}
