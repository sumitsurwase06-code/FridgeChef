import { lazy, Suspense } from 'react';
import { BrowserRouter, Outlet, Routes, Route } from 'react-router-dom';
import { MainLayout } from '../layouts/MainLayout';
import { LoadingSpinner } from '../components/common/LoadingSpinner';
import { LandingPage } from '../pages/public/LandingPage';
import { ProtectedRoute } from './ProtectedRoute';
import { PublicRoute } from './PublicRoute';

const RecipePreviewPage = lazy(() =>
  import('../pages/public/RecipePreviewPage').then((m) => ({
    default: m.RecipePreviewPage,
  }))
);
const LoginPage = lazy(() =>
  import('../pages/auth/LoginPage').then((m) => ({ default: m.LoginPage }))
);
const RegisterPage = lazy(() =>
  import('../pages/auth/RegisterPage').then((m) => ({ default: m.RegisterPage }))
);
const StatusPage = lazy(() =>
  import('../pages/public/StatusPage').then((m) => ({ default: m.StatusPage }))
);
const NotFoundPage = lazy(() =>
  import('../pages/public/NotFoundPage').then((m) => ({
    default: m.NotFoundPage,
  }))
);
const OnboardingPage = lazy(() =>
  import('../pages/user/OnboardingPage').then((m) => ({
    default: m.OnboardingPage,
  }))
);
const DashboardPage = lazy(() =>
  import('../pages/user/DashboardPage').then((m) => ({
    default: m.DashboardPage,
  }))
);
const ProfilePage = lazy(() =>
  import('../pages/user/ProfilePage').then((m) => ({ default: m.ProfilePage }))
);
const SettingsPage = lazy(() =>
  import('../pages/user/SettingsPage').then((m) => ({
    default: m.SettingsPage,
  }))
);
const ScanIngredientsPage = lazy(() =>
  import('../pages/user/ScanIngredientsPage').then((m) => ({
    default: m.ScanIngredientsPage,
  }))
);
const ScanResultsPage = lazy(() =>
  import('../pages/user/ScanResultsPage').then((m) => ({
    default: m.ScanResultsPage,
  }))
);
const ScanHistoryPage = lazy(() =>
  import('../pages/user/ScanHistoryPage').then((m) => ({
    default: m.ScanHistoryPage,
  }))
);

const PantryPage = lazy(() => import('../pages/user/PantryPage'));
const RecipesPage = lazy(() => import('../pages/user/RecipesPage'));
function RouteFallback() {
  return (
    <div className="flex min-h-[50vh] items-center justify-center">
      <LoadingSpinner label="Loading view..." size="lg" />
    </div>
  );
}

function PublicLayoutWrapper() {
  return (
    <MainLayout>
      <Outlet />
    </MainLayout>
  );
}

export function AppRouter() {
  return (
    <BrowserRouter>
      <Suspense fallback={<RouteFallback />}>
        <Routes>
          {/* Public Website Shell */}
          <Route element={<PublicLayoutWrapper />}>
            <Route path="/" element={<LandingPage />} />
            <Route path="/recipes/:slug" element={<RecipePreviewPage />} />
            <Route path="/status" element={<StatusPage />} />

            <Route element={<PublicRoute />}>
              <Route path="/login" element={<LoginPage />} />
              <Route path="/register" element={<RegisterPage />} />
            </Route>

            <Route path="*" element={<NotFoundPage />} />
          </Route>

          {/* Authenticated Onboarding */}
          <Route element={<ProtectedRoute requireOnboardingIncomplete />}>
            <Route path="/onboarding" element={<OnboardingPage />} />
          </Route>

          {/* Authenticated Application Shell */}
          <Route element={<ProtectedRoute requireOnboarding />}>
            <Route path="/app" element={<DashboardPage />} />
            <Route path="/app/pantry" element={<PantryPage />} />
            <Route path="/app/recipes" element={<RecipesPage />} />
            <Route path="/app/saved" element={<RecipesPage key="saved" savedOnly />} />
            <Route path="/app/scan" element={<ScanIngredientsPage />} />
            <Route path="/app/scans" element={<ScanHistoryPage />} />
            <Route path="/app/scans/:scanId" element={<ScanResultsPage />} />
            <Route path="/app/profile" element={<ProfilePage />} />
            <Route path="/app/settings" element={<SettingsPage />} />
          </Route>
        </Routes>
      </Suspense>
    </BrowserRouter>
  );
}
