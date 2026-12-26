import { useState } from 'react';
import type { RouteId } from './types/domain';
import { GameProvider, useGame } from './context/GameContext';
import { Layout } from './components/Layout';
import { LevelUpModal } from './components/LevelUpModal';
import { DashboardPage } from './pages/DashboardPage';
import { ListeningPage } from './pages/ListeningPage';
import { SpeakingPage } from './pages/SpeakingPage';
import { ReadingPage } from './pages/ReadingPage';
import { WritingPage } from './pages/WritingPage';
import { PracticePage } from './pages/PracticePage';
import { AssessmentPage } from './pages/AssessmentPage';
import { MistakeVaultPage } from './pages/MistakeVaultPage';
import { LibraryPage } from './pages/LibraryPage';
import { CharacterPage } from './pages/CharacterPage';

function AppShell() {
  const [route, setRoute] = useState<RouteId>('home');
  const { levelUpEvent, clearLevelUpEvent } = useGame();

  const renderPage = () => {
    switch (route) {
      case 'listening':
        return <ListeningPage />;
      case 'speaking':
        return <SpeakingPage />;
      case 'reading':
        return <ReadingPage />;
      case 'writing':
        return <WritingPage />;
      case 'practice':
        return <PracticePage />;
      case 'assessment':
        return <AssessmentPage />;
      case 'vault':
        return <MistakeVaultPage />;
      case 'library':
        return <LibraryPage />;
      case 'character':
        return <CharacterPage />;
      case 'home':
      default:
        return <DashboardPage onNavigate={setRoute} />;
    }
  };

  return (
    <Layout route={route} onNavigate={setRoute}>
      {renderPage()}
      <LevelUpModal event={levelUpEvent} onClose={clearLevelUpEvent} />
    </Layout>
  );
}

export function App() {
  return (
    <GameProvider>
      <AppShell />
    </GameProvider>
  );
}

export default App;
