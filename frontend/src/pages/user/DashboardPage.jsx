import { useEffect } from 'react';
import { Link } from 'react-router-dom';
import { Clock, Users, Utensils } from 'lucide-react';
import { AppLayout } from '../../layouts/AppLayout';
import { useAuthStore } from '../../store/useAuthStore';
import { KitchenOverview } from '../../features/dashboard/KitchenOverview';

export function DashboardPage() {
  const user = useAuthStore((s) => s.user);
  const preferences = useAuthStore((s) => s.preferences);
  const fetchPreferences = useAuthStore((s) => s.fetchPreferences);

  useEffect(() => {
    if (!preferences) {
      fetchPreferences().catch(() => {});
    }
  }, [preferences, fetchPreferences]);

  const firstName = user?.fullName?.split(' ')[0] || 'Chef';

  return (
    <AppLayout title="Dashboard" activeItem="dashboard">
      <div className="space-y-8">
        <KitchenOverview key={user?.id} firstName={firstName} />

        {/* Preferences & Account Overview */}
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
          <section className="rounded-3xl border border-border-primary bg-bg-secondary p-6 lg:col-span-7">
            <div className="flex items-center justify-between gap-4">
              <h3 className="font-display text-lg font-bold text-text-primary">
                Cooking Preferences Summary
              </h3>
              <Link
                to="/app/settings"
                className="text-xs font-semibold text-accent-primary hover:text-accent-hover"
              >
                Update
              </Link>
            </div>

            {preferences ? (
              <div className="mt-5 grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div className="rounded-2xl border border-border-primary bg-surface-primary p-4">
                  <span className="flex items-center gap-1.5 text-xs uppercase tracking-wider text-text-secondary">
                    <Utensils className="h-3.5 w-3.5 text-accent-primary" aria-hidden="true" />
                    Dietary Style
                  </span>
                  <p className="mt-1.5 font-display text-base font-bold capitalize text-text-primary">
                    {preferences.dietaryPreference}
                  </p>
                </div>

                <div className="rounded-2xl border border-border-primary bg-surface-primary p-4">
                  <span className="flex items-center gap-1.5 text-xs uppercase tracking-wider text-text-secondary">
                    <Clock className="h-3.5 w-3.5 text-accent-primary" aria-hidden="true" />
                    Time &amp; Skill
                  </span>
                  <p className="mt-1.5 font-display text-base font-bold capitalize text-text-primary">
                    {preferences.maximumCookingTime} min &bull;{' '}
                    {preferences.cookingExperience}
                  </p>
                </div>

                <div className="rounded-2xl border border-border-primary bg-surface-primary p-4">
                  <span className="flex items-center gap-1.5 text-xs uppercase tracking-wider text-text-secondary">
                    <Users className="h-3.5 w-3.5 text-accent-primary" aria-hidden="true" />
                    Default Servings
                  </span>
                  <p className="mt-1.5 font-display text-base font-bold text-text-primary">
                    {preferences.defaultServings}{' '}
                    {preferences.defaultServings === 1 ? 'serving' : 'servings'}
                    {preferences.preferHighProtein ? ' • High-Protein' : ''}
                  </p>
                </div>

                <div className="rounded-2xl border border-border-primary bg-surface-primary p-4">
                  <span className="text-xs uppercase tracking-wider text-text-secondary">
                    Preferred Cuisines
                  </span>
                  <p className="mt-1.5 text-sm text-text-primary">
                    {preferences.preferredCuisines?.length > 0
                      ? preferences.preferredCuisines.join(', ')
                      : 'No cuisines selected'}
                  </p>
                </div>

                <div className="rounded-2xl border border-border-primary bg-surface-primary p-4 sm:col-span-2">
                  <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                    <div>
                      <span className="text-xs uppercase tracking-wider text-text-secondary">
                        Allergies
                      </span>
                      <p className="mt-1 text-sm text-text-primary">
                        {preferences.allergies?.length > 0
                          ? preferences.allergies.join(', ')
                          : 'None specified'}
                      </p>
                    </div>
                    <div>
                      <span className="text-xs uppercase tracking-wider text-text-secondary">
                        Excluded Ingredients
                      </span>
                      <p className="mt-1 text-sm text-text-primary">
                        {preferences.excludedIngredients?.length > 0
                          ? preferences.excludedIngredients.join(', ')
                          : 'None specified'}
                      </p>
                    </div>
                  </div>
                </div>
              </div>
            ) : (
              <p className="mt-4 text-sm text-text-secondary">
                No cooking preferences saved yet. Visit Settings to configure your
                dietary profile.
              </p>
            )}
          </section>

          <section className="rounded-3xl border border-border-primary bg-bg-secondary p-6 lg:col-span-5">
            <h3 className="font-display text-lg font-bold text-text-primary">
              <Link to="/app/profile" className="hover:text-accent-primary">Account Information</Link>
            </h3>
            <dl className="mt-5 space-y-3 text-sm [overflow-wrap:anywhere]">
              <div className="flex items-center justify-between gap-4 border-b border-border-primary/70 pb-3">
                <dt className="text-text-secondary">Full Name</dt>
                <dd className="font-medium text-text-primary">{user?.fullName}</dd>
              </div>
              <div className="flex items-center justify-between border-b border-border-primary/70 pb-3">
                <dt className="text-text-secondary">Email</dt>
                <dd className="font-medium text-text-primary">{user?.email}</dd>
              </div>
              <div className="flex items-center justify-between border-b border-border-primary/70 pb-3">
                <dt className="text-text-secondary">Role</dt>
                <dd className="capitalize font-medium text-accent-primary">
                  {user?.role}
                </dd>
              </div>
              <div className="flex items-center justify-between border-b border-border-primary/70 pb-3">
                <dt className="text-text-secondary">Account Status</dt>
                <dd className="capitalize font-medium text-success">
                  {user?.status}
                </dd>
              </div>
              <div className="flex items-center justify-between">
                <dt className="text-text-secondary">Last Login</dt>
                <dd className="text-text-primary">
                  {user?.lastLoginAt
                    ? new Date(user.lastLoginAt).toLocaleString()
                    : 'Current session'}
                </dd>
              </div>
            </dl>
          </section>
        </div>

      </div>
    </AppLayout>
  );
}
