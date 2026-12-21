import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { KeyRound, LogOut, Save, ShieldAlert } from 'lucide-react';
import { AppLayout } from '../../layouts/AppLayout';
import { Button } from '../../components/ui/Button';
import { PasswordInput } from '../../components/ui/PasswordInput';
import { Select } from '../../components/ui/Select';
import { Toast } from '../../components/ui/Toast';
import { ChipSelector } from '../../features/auth/ChipSelector';
import {
  COMMON_ALLERGIES,
  COMMON_EXCLUSIONS,
  COOKING_EXPERIENCE_OPTIONS,
  CUISINE_CHOICES,
  DEFAULT_PREFERENCES,
  DIETARY_OPTIONS,
  getUtf8ByteLength,
} from '../../features/auth/preferenceConstants';
import { useAuthStore } from '../../store/useAuthStore';

const MIN_PASSWORD_LENGTH = 12;
const MAX_PASSWORD_BYTES = 72;

export function SettingsPage() {
  const navigate = useNavigate();
  const preferences = useAuthStore((s) => s.preferences);
  const fetchPreferences = useAuthStore((s) => s.fetchPreferences);
  const savePreferences = useAuthStore((s) => s.savePreferences);
  const changePassword = useAuthStore((s) => s.changePassword);
  const logout = useAuthStore((s) => s.logout);
  const logoutAll = useAuthStore((s) => s.logoutAll);
  const isLoading = useAuthStore((s) => s.isLoading);

  const [prefForm, setPrefForm] = useState(DEFAULT_PREFERENCES);
  const [passwordForm, setPasswordForm] = useState({
    currentPassword: '',
    newPassword: '',
    confirmNewPassword: '',
  });
  const [passwordErrors, setPasswordErrors] = useState({});
  const [toast, setToast] = useState({ message: '', type: 'info' });

  useEffect(() => {
    if (!preferences) {
      fetchPreferences().catch(() => {});
    } else {
      setPrefForm({
        dietaryPreference: preferences.dietaryPreference || 'omnivore',
        preferredCuisines: preferences.preferredCuisines || [],
        allergies: preferences.allergies || [],
        excludedIngredients: preferences.excludedIngredients || [],
        defaultServings: preferences.defaultServings || 2,
        maximumCookingTime: preferences.maximumCookingTime || 45,
        cookingExperience: preferences.cookingExperience || 'beginner',
        preferHighProtein: Boolean(preferences.preferHighProtein),
      });
    }
  }, [preferences, fetchPreferences]);

  const toggleCuisine = (cuisine) => {
    setPrefForm((prev) => {
      const exists = prev.preferredCuisines.includes(cuisine);
      return {
        ...prev,
        preferredCuisines: exists
          ? prev.preferredCuisines.filter((item) => item !== cuisine)
          : [...prev.preferredCuisines, cuisine],
      };
    });
  };

  const handleSavePreferences = async (e) => {
    e.preventDefault();
    if (isLoading) return;

    try {
      await savePreferences({
        ...prefForm,
        defaultServings: Number(prefForm.defaultServings),
        maximumCookingTime: Number(prefForm.maximumCookingTime),
      });
      setToast({ message: 'Culinary preferences updated.', type: 'success' });
    } catch (err) {
      setToast({
        message: err?.message || 'Unable to save preferences.',
        type: 'error',
      });
    }
  };

  const handleChangePassword = async (e) => {
    e.preventDefault();
    if (isLoading) return;

    const nextErrors = {};
    if (!passwordForm.currentPassword) {
      nextErrors.currentPassword = 'Current password is required.';
    }
    if (passwordForm.newPassword.length < MIN_PASSWORD_LENGTH) {
      nextErrors.newPassword = `New password must be at least ${MIN_PASSWORD_LENGTH} characters.`;
    } else if (
      getUtf8ByteLength(passwordForm.newPassword) > MAX_PASSWORD_BYTES
    ) {
      nextErrors.newPassword = `New password must not exceed ${MAX_PASSWORD_BYTES} bytes.`;
    }
    if (passwordForm.confirmNewPassword !== passwordForm.newPassword) {
      nextErrors.confirmNewPassword = 'New passwords do not match.';
    }

    setPasswordErrors(nextErrors);
    if (Object.keys(nextErrors).length > 0) return;

    try {
      await changePassword(passwordForm);
      setPasswordForm({
        currentPassword: '',
        newPassword: '',
        confirmNewPassword: '',
      });
      setToast({
        message: 'Password updated and all other sessions signed out.',
        type: 'success',
      });
    } catch (err) {
      setToast({
        message: err?.message || 'Unable to change password.',
        type: 'error',
      });
    }
  };

  const handleLogout = async () => {
    await logout();
    navigate('/', { replace: true });
  };

  const handleLogoutAll = async () => {
    await logoutAll();
    navigate('/', { replace: true });
  };

  return (
    <AppLayout title="Settings" activeItem="settings">
      <div className="mx-auto max-w-3xl space-y-8">
        {/* Culinary Preferences */}
        <section className="rounded-3xl border border-border-primary bg-bg-secondary p-6 sm:p-8">
          <h2 className="font-display text-xl font-extrabold text-text-primary">
            Culinary &amp; Dietary Preferences
          </h2>
          <p className="mt-1 text-sm text-text-secondary">
            Update your dietary style, cuisines, allergies, and cooking constraints.
          </p>

          <form onSubmit={handleSavePreferences} className="mt-6 space-y-6">
            <div>
              <span className="block text-xs font-medium uppercase tracking-wider text-text-secondary">
                Dietary Preference
              </span>
              <div className="mt-2 grid grid-cols-2 gap-2.5 sm:grid-cols-4">
                {DIETARY_OPTIONS.map((option) => {
                  const selected = prefForm.dietaryPreference === option.value;
                  return (
                    <button
                      key={option.value}
                      type="button"
                      onClick={() =>
                        setPrefForm((prev) => ({
                          ...prev,
                          dietaryPreference: option.value,
                        }))
                      }
                      aria-pressed={selected}
                      className={`min-h-[44px] rounded-xl border px-3 py-2 text-sm font-semibold transition-colors ${
                        selected
                          ? 'border-accent-primary bg-accent-primary text-text-on-accent'
                          : 'border-border-primary bg-surface-primary text-text-primary hover:border-accent-primary/50'
                      }`}
                    >
                      {option.label}
                    </button>
                  );
                })}
              </div>
            </div>

            <div>
              <span className="block text-xs font-medium uppercase tracking-wider text-text-secondary">
                Preferred Cuisines
              </span>
              <div className="mt-2 flex flex-wrap gap-2">
                {CUISINE_CHOICES.map((cuisine) => {
                  const selected = prefForm.preferredCuisines.includes(cuisine);
                  return (
                    <button
                      key={cuisine}
                      type="button"
                      onClick={() => toggleCuisine(cuisine)}
                      aria-pressed={selected}
                      className={`min-h-[40px] rounded-full border px-4 py-1.5 text-xs font-semibold transition-colors ${
                        selected
                          ? 'border-accent-primary bg-accent-primary text-text-on-accent'
                          : 'border-border-primary bg-surface-primary text-text-secondary hover:text-text-primary'
                      }`}
                    >
                      {cuisine}
                    </button>
                  );
                })}
              </div>
            </div>

            <ChipSelector
              id="settings-allergies"
              label="Food Allergies"
              placeholder="Add an allergy"
              suggestions={COMMON_ALLERGIES}
              selected={prefForm.allergies}
              onChange={(allergies) =>
                setPrefForm((prev) => ({ ...prev, allergies }))
              }
              variant="danger"
            />

            <ChipSelector
              id="settings-exclusions"
              label="Excluded Ingredients"
              placeholder="Add an ingredient to exclude"
              suggestions={COMMON_EXCLUSIONS}
              selected={prefForm.excludedIngredients}
              onChange={(excludedIngredients) =>
                setPrefForm((prev) => ({ ...prev, excludedIngredients }))
              }
            />

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
              <Select
                id="settings-experience"
                label="Cooking Experience"
                value={prefForm.cookingExperience}
                onChange={(e) =>
                  setPrefForm((prev) => ({
                    ...prev,
                    cookingExperience: e.target.value,
                  }))
                }
                options={COOKING_EXPERIENCE_OPTIONS.map((o) => ({
                  value: o.value,
                  label: o.label,
                }))}
              />

              <Select
                id="settings-servings"
                label="Default Servings"
                value={String(prefForm.defaultServings)}
                onChange={(e) =>
                  setPrefForm((prev) => ({
                    ...prev,
                    defaultServings: Number(e.target.value),
                  }))
                }
                options={[1, 2, 3, 4, 5, 6, 8].map((n) => ({
                  value: String(n),
                  label: `${n} ${n === 1 ? 'serving' : 'servings'}`,
                }))}
              />

              <Select
                id="settings-max-time"
                label="Max Cooking Time"
                value={String(prefForm.maximumCookingTime)}
                onChange={(e) =>
                  setPrefForm((prev) => ({
                    ...prev,
                    maximumCookingTime: Number(e.target.value),
                  }))
                }
                options={[15, 30, 45, 60, 90, 120].map((m) => ({
                  value: String(m),
                  label: `${m} minutes`,
                }))}
              />
            </div>

            <label className="flex cursor-pointer items-center justify-between rounded-2xl border border-border-primary bg-surface-primary p-4">
              <span className="text-sm font-medium text-text-primary">
                Prefer High-Protein Meals
              </span>
              <input
                type="checkbox"
                checked={prefForm.preferHighProtein}
                onChange={(e) =>
                  setPrefForm((prev) => ({
                    ...prev,
                    preferHighProtein: e.target.checked,
                  }))
                }
                className="h-5 w-5 accent-accent-primary"
              />
            </label>

            <Button type="submit" variant="primary" icon={Save} disabled={isLoading}>
              {isLoading ? 'Saving...' : 'Save Preferences'}
            </Button>
          </form>
        </section>

        {/* Security & Password */}
        <section className="rounded-3xl border border-border-primary bg-bg-secondary p-6 sm:p-8">
          <h2 className="font-display text-xl font-extrabold text-text-primary">
            Password &amp; Security
          </h2>
          <p className="mt-1 text-sm text-text-secondary">
            Updating your password revokes all other active browser sessions.
          </p>

          <form onSubmit={handleChangePassword} noValidate className="mt-6 space-y-4">
            <PasswordInput
              id="settings-current-password"
              label="Current Password"
              value={passwordForm.currentPassword}
              onChange={(e) =>
                setPasswordForm((prev) => ({
                  ...prev,
                  currentPassword: e.target.value,
                }))
              }
              error={passwordErrors.currentPassword}
              autoComplete="current-password"
              disabled={isLoading}
            />

            <PasswordInput
              id="settings-new-password"
              label="New Password"
              placeholder="Minimum 12 characters"
              value={passwordForm.newPassword}
              onChange={(e) =>
                setPasswordForm((prev) => ({
                  ...prev,
                  newPassword: e.target.value,
                }))
              }
              error={passwordErrors.newPassword}
              autoComplete="new-password"
              disabled={isLoading}
            />

            <PasswordInput
              id="settings-confirm-new-password"
              label="Confirm New Password"
              value={passwordForm.confirmNewPassword}
              onChange={(e) =>
                setPasswordForm((prev) => ({
                  ...prev,
                  confirmNewPassword: e.target.value,
                }))
              }
              error={passwordErrors.confirmNewPassword}
              autoComplete="new-password"
              disabled={isLoading}
            />

            <Button type="submit" variant="secondary" icon={KeyRound} disabled={isLoading}>
              Update Password
            </Button>
          </form>
        </section>

        {/* Session Controls */}
        <section className="rounded-3xl border border-border-primary bg-bg-secondary p-6 sm:p-8">
          <h2 className="font-display text-xl font-extrabold text-text-primary">
            Active Sessions
          </h2>
          <p className="mt-1 text-sm text-text-secondary">
            Sign out of this browser or revoke all active refresh sessions across
            every device. Note: short-lived access tokens expire naturally within 15
            minutes.
          </p>

          <div className="mt-5 flex flex-wrap gap-3">
            <Button variant="secondary" icon={LogOut} onClick={handleLogout}>
              Sign Out (This Device)
            </Button>
            <Button variant="secondary" icon={ShieldAlert} onClick={handleLogoutAll}>
              Sign Out From All Sessions
            </Button>
          </div>
        </section>
      </div>

      <Toast
        message={toast.message}
        type={toast.type}
        onDismiss={() => setToast({ message: '', type: 'info' })}
      />
    </AppLayout>
  );
}
