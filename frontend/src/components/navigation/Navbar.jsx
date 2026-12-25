import { useState, useEffect, useRef } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { Menu, X, ChefHat } from 'lucide-react';
import { APP_META, SECTION_IDS } from '../../constants/appConstants';
import { useAuthStore } from '../../store/useAuthStore';
import { MobileMenu } from './MobileMenu';

const NAV_SECTIONS = [
  { id: SECTION_IDS.RECIPES, label: 'Explore Recipes' },
  { id: SECTION_IDS.HOW_IT_WORKS, label: 'How It Works' },
  { id: SECTION_IDS.FEATURES, label: 'Features' },
];

export function Navbar() {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const toggle = useRef(null);
  const location = useLocation();
  const navigate = useNavigate();
  const isAuthenticated = useAuthStore((s) => s.isAuthenticated);
  const user = useAuthStore((s) => s.user);

  useEffect(() => {
    const handleKeyDown = (event) => {
      if (mobileMenuOpen && event.key === 'Escape') {
        toggle.current?.focus();
        setMobileMenuOpen(false);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [mobileMenuOpen]);

  const navigateToSection = (sectionId) => {
    setMobileMenuOpen(false);

    if (location.pathname !== '/') {
      navigate('/', { state: { scrollTo: sectionId } });
      return;
    }

    const el = document.getElementById(sectionId);
    if (el) {
      el.focus({ preventScroll: true });
      el.scrollIntoView();
    }
  };

  return (
    <header className="sticky top-0 z-40 border-b border-border-primary/70 bg-bg-primary/90 backdrop-blur-md">
      <nav
        className="mx-auto flex max-w-container items-center justify-between px-5 py-4 sm:px-8"
        aria-label="Primary navigation"
      >
        {/* Brand Logo */}
        <Link
          to="/"
          onClick={() => setMobileMenuOpen(false)}
          className="inline-flex items-center gap-2.5 rounded-full py-1 text-text-primary transition-opacity hover:opacity-90"
          aria-label="FridgeChef AI Home"
        >
          <span className="flex h-9 w-9 items-center justify-center rounded-full bg-accent-primary text-text-on-accent">
            <ChefHat className="h-5 w-5" aria-hidden="true" />
          </span>
          <span className="font-display text-xl font-extrabold tracking-tight text-text-primary sm:text-2xl">
            {APP_META.BRAND_MARK}
            <span className="text-accent-primary">.</span>
          </span>
        </Link>

        {/* Desktop Links */}
        <div className="hidden items-center gap-7 md:flex">
          {NAV_SECTIONS.map((item) => (
            <a
              key={item.id}
              href={`/#${item.id}`}
              onClick={(e) => {
                e.preventDefault();
                navigateToSection(item.id);
              }}
              className="inline-flex min-h-[44px] items-center text-sm font-medium text-text-secondary transition-colors hover:text-text-primary"
            >
              {item.label}
            </a>
          ))}

          {isAuthenticated ? (
            <Link to={user?.onboardingCompleted ? '/app' : '/onboarding'} className="ui-button ui-primary px-6">Dashboard</Link>
          ) : (
            <>
              <Link
                to="/login"
                className={`inline-flex min-h-[44px] items-center text-sm font-medium transition-colors ${
                  location.pathname === '/login'
                    ? 'text-accent-primary'
                    : 'text-text-secondary hover:text-text-primary'
                }`}
              >
                Login
              </Link>

              <Link to="/register" className="ui-button ui-primary px-6">Get Started</Link>
            </>
          )}
        </div>

        {/* Mobile Menu Toggle */}
        <button
          type="button"
          onClick={() => setMobileMenuOpen((prev) => !prev)}
          className="inline-flex min-h-[44px] min-w-[44px] items-center justify-center rounded-full border border-border-primary bg-surface-primary text-text-primary transition-colors hover:border-accent-primary/60 md:hidden"
          ref={toggle}
          aria-expanded={mobileMenuOpen}
          aria-controls={mobileMenuOpen ? "mobile-navigation-menu" : undefined}
          aria-label={mobileMenuOpen ? 'Close navigation menu' : 'Open navigation menu'}
        >
          {mobileMenuOpen ? (
            <X className="h-5 w-5" aria-hidden="true" />
          ) : (
            <Menu className="h-5 w-5" aria-hidden="true" />
          )}
        </button>
      </nav>

      <MobileMenu
        isOpen={mobileMenuOpen}
        links={NAV_SECTIONS}
        isAuthenticated={isAuthenticated}
        appTarget={user?.onboardingCompleted ? '/app' : '/onboarding'}
        onNavigateSection={navigateToSection}
        onClose={() => setMobileMenuOpen(false)}
      />
    </header>
  );
}
