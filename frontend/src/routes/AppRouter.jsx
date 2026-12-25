import { lazyView } from './lazyView';
import { RouteFocus } from './RouteFocus';
import { Suspense, useEffect, useState } from 'react';
import { createBrowserRouter, createRoutesFromElements, Outlet, RouterProvider, Route } from 'react-router-dom';
import { MainLayout } from '../layouts/MainLayout';
import { LoadingState } from '../components/common/RequestState';
import { ErrorBoundary } from '../components/common/ErrorBoundary';
import { NavigationGuard } from './NavigationGuard';
import { LandingPage } from '../pages/public/LandingPage';
import { ProtectedRoute } from './ProtectedRoute';
import { PublicRoute } from './PublicRoute';

const InformationPage = lazyView(() => import('../pages/public/InformationPage'));
const RecipePreviewPage = lazyView(() =>
  import('../pages/public/RecipePreviewPage').then((m) => ({
    default: m.RecipePreviewPage,
  }))
);
const LoginPage = lazyView(() =>
  import('../pages/auth/LoginPage').then((m) => ({ default: m.LoginPage }))
);
const RegisterPage = lazyView(() =>
  import('../pages/auth/RegisterPage').then((m) => ({ default: m.RegisterPage }))
);
const StatusPage = lazyView(() =>
  import('../pages/public/StatusPage').then((m) => ({ default: m.StatusPage }))
);
const NotFoundPage = lazyView(() =>
  import('../pages/public/NotFoundPage').then((m) => ({
    default: m.NotFoundPage,
  }))
);
const OnboardingPage = lazyView(() =>
  import('../pages/user/OnboardingPage').then((m) => ({
    default: m.OnboardingPage,
  }))
);
const DashboardPage = lazyView(() =>
  import('../pages/user/DashboardPage').then((m) => ({
    default: m.DashboardPage,
  }))
);
const ProfilePage = lazyView(() =>
  import('../pages/user/ProfilePage').then((m) => ({ default: m.ProfilePage }))
);
const FeedbackPage = lazyView(() => import('../pages/TesterFeedback'));
const SettingsPage = lazyView(() =>
  import('../pages/user/SettingsPage').then((m) => ({
    default: m.SettingsPage,
  }))
);
const ScanIngredientsPage = lazyView(() =>
  import('../pages/user/ScanIngredientsPage').then((m) => ({
    default: m.ScanIngredientsPage,
  }))
);
const ScanResultsPage = lazyView(() =>
  import('../pages/user/ScanResultsPage').then((m) => ({
    default: m.ScanResultsPage,
  }))
);
const ScanHistoryPage = lazyView(() =>
  import('../pages/user/ScanHistoryPage').then((m) => ({
    default: m.ScanHistoryPage,
  }))
);

const AdminPage = lazyView(() => import('../pages/AdminPage'));
const PantryPage = lazyView(() => import('../pages/user/PantryPage'));
const ChefPage = lazyView(() => import('../pages/user/ChefPage'));
const CookingPage = lazyView(() => import('../pages/user/CookingPage'));
const RecipesPage = lazyView(() => import('../pages/user/RecipesPage'));
const NutritionPage = lazyView(() => import('../pages/user/NutritionPage'));
const MealPlannerPage = lazyView(() => import('../pages/user/MealPlannerPage'));
const ShoppingListPage = lazyView(() => import('../pages/user/ShoppingListPage'));
const FoodDiaryPage = lazyView(() => import('../pages/user/FoodDiaryPage'));
function RouteFallback() {
  return (
    <div className="mx-auto max-w-3xl p-6">
      <LoadingState label="Loading view..." />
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

function RoutedLayout() {
  return (
    <ErrorBoundary>
      <NavigationGuard>
        <Suspense fallback={<RouteFallback />}>
          <RouteFocus />
          <Outlet />
        </Suspense>
      </NavigationGuard>
    </ErrorBoundary>
  );
}

const routes = createRoutesFromElements(
  <Route element={<RoutedLayout />}>
    {/* Public Website Shell */}
    <Route element={<PublicLayoutWrapper />}>
      <Route path="/" element={<LandingPage />} />
      <Route path="/recipes/:slug" element={<RecipePreviewPage />} />
      <Route path="/privacy" element={<InformationPage page="privacy" />} />
      <Route path="/terms" element={<InformationPage page="terms" />} />
      <Route path="/support" element={<InformationPage page="support" />} />
      <Route path="/status" element={<StatusPage />} />

      <Route element={<PublicRoute />}>
        <Route path="/login" element={<LoginPage />} />
        <Route path="/register" element={<RegisterPage />} />
      </Route>

      <Route path="*" element={<NotFoundPage />} />
    </Route>

    <Route element={<ProtectedRoute requireAdmin />}>
      <Route path="/admin" element={<AdminPage />} />
    </Route>

    {/* Authenticated Onboarding */}
    <Route element={<ProtectedRoute requireOnboardingIncomplete />}>
      <Route path="/onboarding" element={<OnboardingPage />} />
    </Route>

    {/* Authenticated Application Shell */}
    <Route element={<ProtectedRoute requireOnboarding />}>
      <Route path="/app" element={<DashboardPage />} />
      <Route path="/app/pantry" element={<PantryPage />} />
      <Route path="/app/ai-chef" element={<ChefPage />} />
      <Route path="/app/cooking/:id?" element={<CookingPage />} />
      <Route path="/app/recipes" element={<RecipesPage />} />
      <Route path="/app/nutrition" element={<NutritionPage />} />
      <Route path="/app/meal-planner" element={<MealPlannerPage />} />
      <Route path="/app/shopping-list" element={<ShoppingListPage />} />
      <Route path="/app/nutrition/diary" element={<FoodDiaryPage />} />
      <Route path="/app/saved" element={<RecipesPage key="saved" savedOnly />} />
      <Route path="/app/scan" element={<ScanIngredientsPage />} />
      <Route path="/app/scans" element={<ScanHistoryPage />} />
      <Route path="/app/scans/:scanId" element={<ScanResultsPage />} />
      <Route path="/app/profile" element={<ProfilePage />} />
      <Route path="/app/feedback" element={<FeedbackPage />} />
      <Route path="/app/settings" element={<SettingsPage />} />
    </Route>
  </Route>
);

export function AppRouter() {
  const [router, setRouter] = useState(null);
  useEffect(() => {
    const instance = createBrowserRouter(routes);
    setRouter(instance);
    return () => instance.dispose();
  }, []);
  return router ? <RouterProvider router={router} /> : <RouteFallback />;
}
