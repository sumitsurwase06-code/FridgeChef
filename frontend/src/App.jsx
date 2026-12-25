import { ConnectionNotice } from './components/common/RequestState';
import { useEffect } from 'react';
import { ErrorBoundary } from './components/common/ErrorBoundary';
import { AppRouter } from './routes/AppRouter';
import { useAuthStore } from './store/useAuthStore';

export default function App() {
  const initializeAuth = useAuthStore((s) => s.initializeAuth);

  useEffect(() => {
    initializeAuth();
  }, [initializeAuth]);

  return (
    <ErrorBoundary>
      <ConnectionNotice />
      <AppRouter />
    </ErrorBoundary>
  );
}
