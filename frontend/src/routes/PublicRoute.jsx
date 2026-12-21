import { Navigate, Outlet } from 'react-router-dom';
import { LoadingSpinner } from '../components/common/LoadingSpinner';
import { useAuthStore } from '../store/useAuthStore';

export function PublicRoute() {
  const isInitializing = useAuthStore((s) => s.isInitializing);
  const isAuthenticated = useAuthStore((s) => s.isAuthenticated);
  const user = useAuthStore((s) => s.user);

  if (isInitializing) {
    return (
      <div className="flex min-h-[60vh] items-center justify-center">
        <LoadingSpinner label="Checking session..." size="lg" />
      </div>
    );
  }

  if (isAuthenticated) {
    const target = user?.onboardingCompleted ? '/app' : '/onboarding';
    return <Navigate to={target} replace />;
  }

  return <Outlet />;
}
