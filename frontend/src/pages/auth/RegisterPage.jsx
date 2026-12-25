import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { ArrowLeft, AlertCircle, UserPlus } from 'lucide-react';
import { Button } from '../../components/ui/Button';
import { Input } from '../../components/ui/Input';
import { PasswordInput } from '../../components/ui/PasswordInput';
import { HeroArtwork } from '../../components/ui/HeroArtwork';
import { getUtf8ByteLength } from '../../features/auth/preferenceConstants';
import { useAuthStore } from '../../store/useAuthStore';

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const MIN_PASSWORD_LENGTH = 12;
const MAX_PASSWORD_BYTES = 72;

export function RegisterPage() {
  const navigate = useNavigate();
  const register = useAuthStore((s) => s.register);
  const isLoading = useAuthStore((s) => s.isLoading);

  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [errors, setErrors] = useState({});
  const [serverError, setServerError] = useState('');

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (isLoading) return;
    setServerError('');

    const nextErrors = {};
    const trimmedName = fullName.trim();
    const trimmedEmail = email.trim();

    if (trimmedName.length < 2 || trimmedName.length > 100) {
      nextErrors.fullName = 'Full name must be between 2 and 100 characters.';
    }
    if (!EMAIL_REGEX.test(trimmedEmail) || trimmedEmail.length > 254) {
      nextErrors.email = 'Please enter a valid email address.';
    }
    if (password.length < MIN_PASSWORD_LENGTH) {
      nextErrors.password = `Password must be at least ${MIN_PASSWORD_LENGTH} characters.`;
    } else if (getUtf8ByteLength(password) > MAX_PASSWORD_BYTES) {
      nextErrors.password = `Password must not exceed ${MAX_PASSWORD_BYTES} bytes.`;
    }
    if (confirmPassword !== password) {
      nextErrors.confirmPassword = 'Passwords do not match.';
    }

    setErrors(nextErrors);
    if (Object.keys(nextErrors).length > 0) {
      const form = e.currentTarget;
      window.requestAnimationFrame(() => form.querySelector('[aria-invalid="true"]')?.focus());
      return;
    }

    try {
      await register({
        fullName: trimmedName,
        email: trimmedEmail,
        password,
        confirmPassword,
      });
      navigate('/onboarding', { replace: true });
    } catch (err) {
      setServerError(
        err?.message || 'Unable to create your account. Please try again.'
      );
    }
  };

  return (
    <section className="mx-auto max-w-container px-5 py-12 sm:px-8 sm:py-16">
      <div className="grid grid-cols-1 items-center gap-12 lg:grid-cols-12">
        {/* Form Column */}
        <div className="mx-auto w-full max-w-md lg:col-span-6">
          <Link
            to="/"
            className="inline-flex min-h-[44px] items-center gap-2 text-sm font-medium text-text-secondary transition-colors hover:text-text-primary"
          >
            <ArrowLeft className="h-4 w-4 text-accent-primary" aria-hidden="true" />
            <span>Return to Homepage</span>
          </Link>

          <h1 className="section-heading mt-6 font-display text-text-primary">
            Create Your Account<span className="text-accent-primary">.</span>
          </h1>
          <p className="mt-2 text-sm text-text-secondary">
            Set up your FridgeChef AI account and personalize your kitchen preferences.
          </p>

          <form onSubmit={handleSubmit} noValidate className="mt-8 space-y-4">
            <Input
              id="register-name"
              type="text"
              label="Full Name"
              placeholder="Alex Morgan"
              value={fullName}
              onChange={(e) => setFullName(e.target.value)}
              error={errors.fullName}
              autoComplete="name"
              maxLength={100}
              disabled={isLoading}
              required
            />

            <Input
              id="register-email"
              type="email"
              label="Email Address"
              placeholder="chef@example.com"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              error={errors.email}
              autoComplete="email"
              maxLength={254}
              disabled={isLoading}
              required
            />

            <PasswordInput
              id="register-password"
              label="Password"
              placeholder="Minimum 12 characters"
              helperText="Use at least 12 characters (up to 72 bytes). Mix letters, numbers, and symbols."
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              error={errors.password}
              autoComplete="new-password"
              disabled={isLoading}
              required
            />

            <PasswordInput
              id="register-confirm-password"
              label="Confirm Password"
              placeholder="Re-enter your password"
              value={confirmPassword}
              onChange={(e) => setConfirmPassword(e.target.value)}
              error={errors.confirmPassword}
              autoComplete="new-password"
              disabled={isLoading}
              required
            />

            {serverError && (
              <div
                role="alert"
                className="flex items-start gap-2.5 rounded-xl border border-error/40 bg-error/10 px-4 py-3 text-xs text-text-primary"
              >
                <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-error" aria-hidden="true" />
                <span>{serverError}</span>
              </div>
            )}

            <Button
              type="submit"
              variant="primary"
              icon={UserPlus}
              disabled={isLoading}
              className="w-full"
            >
              {isLoading ? 'Creating Account...' : 'Create Account'}
            </Button>
          </form>

          <p className="mt-6 text-center text-sm text-text-secondary">
            Already have an account?{' '}
            <Link to="/login" className="inline-flex min-h-11 items-center font-semibold text-accent-primary hover:text-accent-hover">
              Sign in
            </Link>
          </p>
        </div>

        {/* Visual Column */}
        <div className="hidden lg:col-span-6 lg:block">
          <HeroArtwork />
        </div>
      </div>
    </section>
  );
}
