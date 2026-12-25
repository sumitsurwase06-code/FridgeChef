import { useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { ArrowLeft, AlertCircle, LogIn } from 'lucide-react';
import { Button } from '../../components/ui/Button';
import { Input } from '../../components/ui/Input';
import { PasswordInput } from '../../components/ui/PasswordInput';
import { HeroArtwork } from '../../components/ui/HeroArtwork';
import { useAuthStore } from '../../store/useAuthStore';

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export function LoginPage() {
  const navigate = useNavigate();
  const location = useLocation();
  const login = useAuthStore((s) => s.login);
  const isLoading = useAuthStore((s) => s.isLoading);

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [errors, setErrors] = useState({});
  const [serverError, setServerError] = useState('');

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (isLoading) return;
    setServerError('');

    const nextErrors = {};
    if (!EMAIL_REGEX.test(email.trim())) {
      nextErrors.email = 'Please enter a valid email address.';
    }
    if (!password) {
      nextErrors.password = 'Please enter your password.';
    }

    setErrors(nextErrors);
    if (Object.keys(nextErrors).length > 0) {
      const form = e.currentTarget;
      window.requestAnimationFrame(() => form.querySelector('[aria-invalid="true"]')?.focus());
      return;
    }

    try {
      const user = await login({ email: email.trim(), password });
      if (user.role === 'admin' && location.state?.from?.pathname === '/admin') {
        navigate('/admin', { replace: true });
        return;
      }
      if (!user.onboardingCompleted) {
        navigate('/onboarding', { replace: true });
        return;
      }
      const from = location.state?.from;
      const target = from?.pathname === '/app' || from?.pathname?.startsWith('/app/')
        ? { pathname: from.pathname, search: from.search, hash: from.hash }
        : '/app';
      navigate(target, { replace: true });
    } catch (err) {
      setServerError(err?.message || 'Unable to sign in. Please try again.');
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
            Welcome Back<span className="text-accent-primary">.</span>
          </h1>
          <p className="mt-2 text-sm text-text-secondary">
            Sign in to access your FridgeChef AI kitchen workspace and preferences.
          </p>

          <form onSubmit={handleSubmit} noValidate className="mt-8 space-y-5">
            <Input
              id="login-email"
              type="email"
              label="Email Address"
              placeholder="chef@example.com"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              error={errors.email}
              autoComplete="email"
              disabled={isLoading}
              required
            />

            <PasswordInput
              id="login-password"
              label="Password"
              placeholder="Enter your password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              error={errors.password}
              autoComplete="current-password"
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
              icon={LogIn}
              disabled={isLoading}
              className="w-full"
            >
              {isLoading ? 'Signing In...' : 'Sign In'}
            </Button>
          </form>

          <p className="mt-6 text-center text-sm text-text-secondary">
            Don&apos;t have an account?{' '}
            <Link
              to="/register"
              className="inline-flex min-h-11 items-center font-semibold text-accent-primary hover:text-accent-hover"
            >
              Create one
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
