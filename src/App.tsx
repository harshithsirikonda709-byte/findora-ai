import React from 'react';
import { MotionConfig } from 'motion/react';
import { FindoraProvider, useFindora } from './context/FindoraContext';
import { AuthModal } from './components/AuthModal';
import { LandingScreen } from './screens/LandingScreen';
import { InvestigationSelectionScreen } from './screens/InvestigationSelectionScreen';
import { LostItemReportingScreen } from './screens/LostItemReportingScreen';
import { FoundItemReportingScreen } from './screens/FoundItemReportingScreen';
import { AIMatchResultsScreen } from './screens/AIMatchResultsScreen';
import { ItemMatchDetailsScreen } from './screens/ItemMatchDetailsScreen';
import { OwnershipVerificationScreen } from './screens/OwnershipVerificationScreen';
import { RecoveryConfirmationScreen } from './screens/RecoveryConfirmationScreen';
import { UserDashboardScreen } from './screens/UserDashboardScreen';
import { NotificationsScreen } from './screens/NotificationsScreen';

const FindoraRouter: React.FC = () => {
  const { route } = useFindora();

  switch (route) {
    case 'selection':
      return <InvestigationSelectionScreen />;
    case 'lost-report':
      return <LostItemReportingScreen />;
    case 'found-report':
      return <FoundItemReportingScreen />;
    case 'ai-matches':
      return <AIMatchResultsScreen />;
    case 'match-details':
      return <ItemMatchDetailsScreen />;
    case 'verification':
      return <OwnershipVerificationScreen />;
    case 'recovery':
      return <RecoveryConfirmationScreen />;
    case 'dashboard':
      return <UserDashboardScreen />;
    case 'notifications':
      return <NotificationsScreen />;
    case 'landing':
    default:
      return <LandingScreen />;
  }
};

export default function App() {
  return (
    <MotionConfig reducedMotion="user">
      <FindoraProvider>
        <FindoraRouter />
        <AuthModal />
      </FindoraProvider>
    </MotionConfig>
  );
}
