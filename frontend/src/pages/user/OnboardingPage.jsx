import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { motion, AnimatePresence, useReducedMotion } from 'framer-motion';
import {
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  Check,
  ChefHat,
  Clock,
  Sparkles,
  Users,
} from 'lucide-react';
import { Button } from '../../components/ui/Button';
import { Select } from '../../components/ui/Select';
import { ChipSelector } from '../../features/auth/ChipSelector';
import {
  COMMON_ALLERGIES,
  COMMON_EXCLUSIONS,
  COOKING_EXPERIENCE_OPTIONS,
  CUISINE_CHOICES,
  DEFAULT_PREFERENCES,
  DIETARY_OPTIONS,
} from '../../features/auth/preferenceConstants';
import { useAuthStore } from '../../store/useAuthStore';

const TOTAL_STEPS = 5;

const STEP_TITLES = [
  'Dietary Preferences',
  'Preferred Cuisines',
  'Allergies & Exclusions',
  'Cooking Preferences',
  'Review & Confirm',
];

export function OnboardingPage() {
  const navigate = useNavigate();
  const prefersReducedMotion = useReducedMotion();
  const user = useAuthStore((s) => s.user);
  const completeOnboarding = useAuthStore((s) => s.completeOnboarding);
  const isLoading = useAuthStore((s) => s.isLoading);

  const [step, setStep] = useState(1);
  const [formData, setFormData] = useState(DEFAULT_PREFERENCES);
  const [submitError, setSubmitError] = useState('');

  const toggleCuisine = (cuisine) => {
    setFormData((prev) => {
      const exists = prev.preferredCuisines.includes(cuisine);
      return {
        ...prev,
        preferredCuisines: exists
          ? prev.preferredCuisines.filter((item) => item !== cuisine)
          : [...prev.preferredCuisines, cuisine],
      };
    });
  };

  const handleFinish = async () => {
    if (isLoading) return;
    setSubmitError('');

    try {
      await completeOnboarding({
        ...formData,
        defaultServings: Number(formData.defaultServings),
        maximumCookingTime: Number(formData.maximumCookingTime),
      });
      navigate('/app', { replace: true });
    } catch (err) {
      setSubmitError(
        err?.message || 'Unable to save your preferences. Please try again.'
      );
    }
  };

  const progressPercent = Math.round((step / TOTAL_STEPS) * 100);

  return (
    <div className="min-h-screen bg-bg-primary px-5 py-10 text-text-primary sm:px-8 sm:py-14">
      <div className="mx-auto max-w-3xl">
        {/* Header */}
        <div className="flex items-center justify-between gap-4">
          <div className="flex items-center gap-2.5">
            <span className="flex h-9 w-9 items-center justify-center rounded-full bg-accent-primary text-text-on-accent">
              <ChefHat className="h-5 w-5" aria-hidden="true" />
            </span>
            <span className="font-display text-xl font-extrabold tracking-tight">
              fridgechef<span className="text-accent-primary">.</span>
            </span>
          </div>
          <span className="rounded-full border border-border-primary bg-surface-primary px-3.5 py-1 text-xs font-medium text-text-secondary">
            Step {step} of {TOTAL_STEPS}
          </span>
        </div>

        {/* Progress Bar */}
        <div className="mt-6">
          <div
            className="h-2 w-full overflow-hidden rounded-full bg-surface-primary"
            role="progressbar"
            aria-valuenow={step}
            aria-valuemin={1}
            aria-valuemax={TOTAL_STEPS}
            aria-label="Onboarding progress"
          >
            <div
              className="h-full rounded-full bg-accent-primary transition-all duration-300"
              style={{ width: `${progressPercent}%` }}
            />
          </div>
          <div className="mt-3 flex items-center justify-between text-xs text-text-secondary">
            <span>{STEP_TITLES[step - 1]}</span>
            <span>{progressPercent}%</span>
          </div>
        </div>

        {/* Step Content */}
        <div className="mt-8 rounded-3xl border border-border-primary bg-bg-secondary p-6 sm:p-10">
          <AnimatePresence mode="wait">
            <motion.div
              key={step}
              initial={prefersReducedMotion ? false : { opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={prefersReducedMotion ? undefined : { opacity: 0, y: -10 }}
              transition={{ duration: 0.2 }}
            >
              {step === 1 && (
                <div>
                  <h1 className="font-display text-2xl font-extrabold text-text-primary sm:text-3xl">
                    Welcome{user?.fullName ? `, ${user.fullName.split(' ')[0]}` : ''}.
                    <span className="text-accent-primary"> Choose your diet.</span>
                  </h1>
                  <p className="mt-2 text-sm text-text-secondary">
                    This guides future recipe discovery and ingredient filtering.
                  </p>

                  <div className="mt-6 grid grid-cols-1 gap-3.5 sm:grid-cols-2">
                    {DIETARY_OPTIONS.map((option) => {
                      const selected = formData.dietaryPreference === option.value;
                      return (
                        <button
                          key={option.value}
                          type="button"
                          onClick={() =>
                            setFormData((prev) => ({
                              ...prev,
                              dietaryPreference: option.value,
                            }))
                          }
                          aria-pressed={selected}
                          className={`flex flex-col items-start rounded-2xl border p-5 text-left transition-colors ${
                            selected
                              ? 'border-accent-primary bg-accent-primary text-text-on-accent'
                              : 'border-border-primary bg-surface-primary text-text-primary hover:border-accent-primary/50'
                          }`}
                        >
                          <div className="flex w-full items-center justify-between">
                            <span className="font-display text-base font-bold">
                              {option.label}
                            </span>
                            {selected && <Check className="h-4 w-4" aria-hidden="true" />}
                          </div>
                          <p
                            className={`mt-1.5 text-xs ${
                              selected ? 'text-text-on-accent/80' : 'text-text-secondary'
                            }`}
                          >
                            {option.description}
                          </p>
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}

              {step === 2 && (
                <div>
                  <h1 className="font-display text-2xl font-extrabold text-text-primary sm:text-3xl">
                    Preferred <span className="text-accent-primary">Cuisines</span>
                  </h1>
                  <p className="mt-2 text-sm text-text-secondary">
                    Select any cuisines you enjoy cooking or want to explore.
                  </p>

                  <div className="mt-6 flex flex-wrap gap-3">
                    {CUISINE_CHOICES.map((cuisine) => {
                      const selected = formData.preferredCuisines.includes(cuisine);
                      return (
                        <button
                          key={cuisine}
                          type="button"
                          onClick={() => toggleCuisine(cuisine)}
                          aria-pressed={selected}
                          className={`inline-flex min-h-[44px] items-center gap-2 rounded-full border px-5 py-2.5 text-sm font-semibold transition-colors ${
                            selected
                              ? 'border-accent-primary bg-accent-primary text-text-on-accent'
                              : 'border-border-primary bg-surface-primary text-text-primary hover:border-accent-primary/50'
                          }`}
                        >
                          {selected && <Check className="h-4 w-4" aria-hidden="true" />}
                          <span>{cuisine}</span>
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}

              {step === 3 && (
                <div className="space-y-6">
                  <div>
                    <h1 className="font-display text-2xl font-extrabold text-text-primary sm:text-3xl">
                      Allergies &amp;{' '}
                      <span className="text-accent-primary">Exclusions</span>
                    </h1>
                    <p className="mt-2 text-sm text-text-secondary">
                      Allergies and disliked ingredients are stored separately so
                      critical sensitivities stay distinct from taste preferences.
                    </p>
                  </div>

                  <div
                    role="note"
                    className="flex items-start gap-3 rounded-2xl border border-accent-primary/30 bg-accent-primary/5 p-4 text-xs text-text-secondary"
                  >
                    <AlertTriangle
                      className="mt-0.5 h-4 w-4 shrink-0 text-accent-primary"
                      aria-hidden="true"
                    />
                    <span>
                      <strong>Allergen Safety Notice:</strong> Recipe filters are
                      informational aids and cannot guarantee allergen safety or
                      prevent cross-contamination. Always verify packaged
                      ingredient labels independently.
                    </span>
                  </div>

                  <ChipSelector
                    id="onboarding-allergies"
                    label="Food Allergies"
                    placeholder="Add an allergy (e.g., Peanuts)"
                    suggestions={COMMON_ALLERGIES}
                    selected={formData.allergies}
                    onChange={(allergies) =>
                      setFormData((prev) => ({ ...prev, allergies }))
                    }
                    variant="danger"
                  />

                  <div className="border-t border-border-primary pt-5">
                    <ChipSelector
                      id="onboarding-exclusions"
                      label="Excluded Ingredients (Dislikes / Avoid)"
                      placeholder="Add an ingredient to avoid"
                      suggestions={COMMON_EXCLUSIONS}
                      selected={formData.excludedIngredients}
                      onChange={(excludedIngredients) =>
                        setFormData((prev) => ({ ...prev, excludedIngredients }))
                      }
                    />
                  </div>
                </div>
              )}

              {step === 4 && (
                <div className="space-y-6">
                  <div>
                    <h1 className="font-display text-2xl font-extrabold text-text-primary sm:text-3xl">
                      Cooking <span className="text-accent-primary">Preferences</span>
                    </h1>
                    <p className="mt-2 text-sm text-text-secondary">
                      Tell us your comfort level, typical portion size, and time budget.
                    </p>
                  </div>

                  <div>
                    <span className="block text-xs font-medium uppercase tracking-wider text-text-secondary">
                      Cooking Experience
                    </span>
                    <div className="mt-2.5 grid grid-cols-1 gap-3 sm:grid-cols-3">
                      {COOKING_EXPERIENCE_OPTIONS.map((exp) => {
                        const selected = formData.cookingExperience === exp.value;
                        return (
                          <button
                            key={exp.value}
                            type="button"
                            onClick={() =>
                              setFormData((prev) => ({
                                ...prev,
                                cookingExperience: exp.value,
                              }))
                            }
                            aria-pressed={selected}
                            className={`rounded-2xl border p-4 text-left transition-colors ${
                              selected
                                ? 'border-accent-primary bg-accent-primary text-text-on-accent'
                                : 'border-border-primary bg-surface-primary text-text-primary hover:border-accent-primary/50'
                            }`}
                          >
                            <div className="font-display text-sm font-bold">
                              {exp.label}
                            </div>
                            <p
                              className={`mt-1 text-xs ${
                                selected ? 'text-text-on-accent/80' : 'text-text-secondary'
                              }`}
                            >
                              {exp.description}
                            </p>
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                    <Select
                      id="onboarding-servings"
                      label="Default Servings"
                      value={String(formData.defaultServings)}
                      onChange={(e) =>
                        setFormData((prev) => ({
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
                      id="onboarding-max-time"
                      label="Maximum Cooking Time"
                      value={String(formData.maximumCookingTime)}
                      onChange={(e) =>
                        setFormData((prev) => ({
                          ...prev,
                          maximumCookingTime: Number(e.target.value),
                        }))
                      }
                      options={[
                        { value: '15', label: '15 minutes' },
                        { value: '30', label: '30 minutes' },
                        { value: '45', label: '45 minutes' },
                        { value: '60', label: '60 minutes' },
                        { value: '90', label: '90 minutes' },
                        { value: '120', label: '120 minutes' },
                      ]}
                    />
                  </div>

                  <label className="flex cursor-pointer items-center justify-between rounded-2xl border border-border-primary bg-surface-primary p-4">
                    <div>
                      <span className="font-display text-sm font-bold text-text-primary">
                        Prefer High-Protein Meals
                      </span>
                      <p className="mt-0.5 text-xs text-text-secondary">
                        Optional emphasis on protein-rich recipe ideas.
                      </p>
                    </div>
                    <input
                      type="checkbox"
                      checked={formData.preferHighProtein}
                      onChange={(e) =>
                        setFormData((prev) => ({
                          ...prev,
                          preferHighProtein: e.target.checked,
                        }))
                      }
                      className="h-5 w-5 accent-accent-primary"
                    />
                  </label>
                </div>
              )}

              {step === 5 && (
                <div className="space-y-6">
                  <div>
                    <h1 className="font-display text-2xl font-extrabold text-text-primary sm:text-3xl">
                      Review &amp; <span className="text-accent-primary">Confirm</span>
                    </h1>
                    <p className="mt-2 text-sm text-text-secondary">
                      Verify your kitchen profile before entering your workspace.
                    </p>
                  </div>

                  <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                    <div className="rounded-2xl border border-border-primary bg-surface-primary p-4">
                      <span className="text-xs uppercase tracking-wider text-text-secondary">
                        Dietary Preference
                      </span>
                      <p className="mt-1 font-display text-base font-bold capitalize text-text-primary">
                        {formData.dietaryPreference}
                      </p>
                    </div>

                    <div className="rounded-2xl border border-border-primary bg-surface-primary p-4">
                      <span className="text-xs uppercase tracking-wider text-text-secondary">
                        Cooking Experience
                      </span>
                      <p className="mt-1 font-display text-base font-bold capitalize text-text-primary">
                        {formData.cookingExperience}
                      </p>
                    </div>

                    <div className="rounded-2xl border border-border-primary bg-surface-primary p-4">
                      <span className="flex items-center gap-1.5 text-xs uppercase tracking-wider text-text-secondary">
                        <Users className="h-3.5 w-3.5 text-accent-primary" aria-hidden="true" />
                        Default Servings
                      </span>
                      <p className="mt-1 font-display text-base font-bold text-text-primary">
                        {formData.defaultServings}{' '}
                        {formData.defaultServings === 1 ? 'serving' : 'servings'}
                      </p>
                    </div>

                    <div className="rounded-2xl border border-border-primary bg-surface-primary p-4">
                      <span className="flex items-center gap-1.5 text-xs uppercase tracking-wider text-text-secondary">
                        <Clock className="h-3.5 w-3.5 text-accent-primary" aria-hidden="true" />
                        Max Cooking Time
                      </span>
                      <p className="mt-1 font-display text-base font-bold text-text-primary">
                        {formData.maximumCookingTime} minutes
                      </p>
                    </div>
                  </div>

                  <div className="rounded-2xl border border-border-primary bg-surface-primary p-4">
                    <span className="text-xs uppercase tracking-wider text-text-secondary">
                      Preferred Cuisines
                    </span>
                    <p className="mt-1.5 text-sm text-text-primary">
                      {formData.preferredCuisines.length > 0
                        ? formData.preferredCuisines.join(', ')
                        : 'No specific cuisines selected'}
                    </p>
                  </div>

                  <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                    <div className="rounded-2xl border border-border-primary bg-surface-primary p-4">
                      <span className="text-xs uppercase tracking-wider text-text-secondary">
                        Allergies
                      </span>
                      <p className="mt-1.5 text-sm text-text-primary">
                        {formData.allergies.length > 0
                          ? formData.allergies.join(', ')
                          : 'None specified'}
                      </p>
                    </div>

                    <div className="rounded-2xl border border-border-primary bg-surface-primary p-4">
                      <span className="text-xs uppercase tracking-wider text-text-secondary">
                        Excluded Ingredients
                      </span>
                      <p className="mt-1.5 text-sm text-text-primary">
                        {formData.excludedIngredients.length > 0
                          ? formData.excludedIngredients.join(', ')
                          : 'None specified'}
                      </p>
                    </div>
                  </div>

                  <div className="rounded-2xl border border-border-primary bg-surface-primary p-4 text-sm text-text-primary">
                    <span className="text-xs uppercase tracking-wider text-text-secondary">
                      High-Protein Preference:
                    </span>{' '}
                    <strong>{formData.preferHighProtein ? 'Enabled' : 'Standard'}</strong>
                  </div>

                  {submitError && (
                    <div
                      role="alert"
                      className="rounded-xl border border-error/40 bg-error/10 px-4 py-3 text-xs text-text-primary"
                    >
                      {submitError}
                    </div>
                  )}
                </div>
              )}
            </motion.div>
          </AnimatePresence>

          {/* Navigation Footer */}
          <div className="mt-8 flex items-center justify-between gap-4 border-t border-border-primary pt-6">
            <Button
              variant="secondary"
              icon={ArrowLeft}
              onClick={() => setStep((s) => Math.max(1, s - 1))}
              disabled={step === 1 || isLoading}
            >
              Back
            </Button>

            {step < TOTAL_STEPS ? (
              <Button
                variant="primary"
                icon={ArrowRight}
                iconPosition="right"
                onClick={() => setStep((s) => Math.min(TOTAL_STEPS, s + 1))}
              >
                Continue
              </Button>
            ) : (
              <Button
                variant="primary"
                icon={Sparkles}
                onClick={handleFinish}
                disabled={isLoading}
              >
                {isLoading ? 'Saving Profile...' : 'Complete Setup'}
              </Button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
