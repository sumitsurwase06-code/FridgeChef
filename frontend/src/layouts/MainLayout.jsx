import { SkipLink } from '../components/common/SkipLink';
import { Link } from 'react-router-dom';
import { Navbar } from '../components/navigation/Navbar';
import { APP_META, SECTION_IDS } from '../constants/appConstants';

export function MainLayout({ children }) {
  return (
    <div className="flex min-h-screen flex-col bg-bg-primary text-text-primary">
      <SkipLink />

      <Navbar />

      <main id="main-content" tabIndex={-1} className="flex-1">
        {children}
      </main>

      <footer className="border-t border-border-primary/70 bg-bg-primary py-12">
        <div className="mx-auto max-w-container px-5 sm:px-8">
          <div className="flex flex-col justify-between gap-8 md:flex-row md:items-center">
            <div className="max-w-sm">
              <Link
                to="/"
                className="font-display text-xl font-extrabold tracking-tight text-text-primary"
              >
                {APP_META.BRAND_MARK}
                <span className="text-accent-primary">.</span>
              </Link>
              <p className="mt-2 text-sm text-text-secondary">
                {APP_META.SUB_TAGLINE} Plan meals around what you already have.
              </p>
            </div>

            <nav
              aria-label="Footer navigation"
              className="flex flex-wrap items-center gap-x-6 gap-y-2 text-sm text-text-secondary"
            >
              <Link to={`/#${SECTION_IDS.RECIPES}`} className="py-2 hover:text-text-primary">
                Explore Recipes
              </Link>
              <Link to={`/#${SECTION_IDS.HOW_IT_WORKS}`} className="py-2 hover:text-text-primary">
                How It Works
              </Link>
              <Link to={`/#${SECTION_IDS.FEATURES}`} className="py-2 hover:text-text-primary">
                Features
              </Link>
              <Link to="/login" className="py-2 hover:text-text-primary">
                Login
              </Link>
              <Link to="/register" className="py-2 hover:text-text-primary">
                Get Started
              </Link>
              <Link to="/status" className="py-2 text-accent-primary hover:text-accent-hover">
                System Status
              </Link>
            </nav>
          </div>

          <div className="mt-8 flex flex-col items-start justify-between gap-2 border-t border-border-primary/60 pt-6 text-xs text-text-secondary sm:flex-row sm:items-center">
            <p>&copy; {new Date().getFullYear()} {APP_META.NAME}. All rights reserved.</p>
            <nav aria-label="Help and policies" className="flex flex-wrap gap-x-5 text-sm">
              <Link className="py-3 hover:underline" to="/#faq">FAQ</Link>
              <Link className="py-3 hover:underline" to="/privacy">Privacy policy</Link>
              <Link className="py-3 hover:underline" to="/terms">Terms and conditions</Link>
              <Link className="py-3 hover:underline" to="/support">Support</Link>
            </nav>
          </div>
        </div>
      </footer>
    </div>
  );
}
