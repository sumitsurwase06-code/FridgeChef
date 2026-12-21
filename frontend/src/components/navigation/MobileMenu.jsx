import { Link } from 'react-router-dom';
import { Button } from '../ui/Button';

/**
 * Accessible mobile navigation drawer for the public Navbar.
 */
export function MobileMenu({
  isOpen,
  links,
  isAuthenticated = false,
  appTarget = '/app',
  onNavigateSection,
  onClose,
}) {
  if (!isOpen) return null;

  return (
    <div
      id="mobile-navigation-menu"
      className="border-t border-border-primary bg-bg-secondary px-5 py-5 md:hidden"
    >
      <div className="flex flex-col gap-1.5">
        {links.map((item) => (
          <a
            key={item.id}
            href={`/#${item.id}`}
            onClick={(e) => {
              e.preventDefault();
              onNavigateSection(item.id);
            }}
            className="flex min-h-[44px] items-center rounded-xl px-4 text-base font-medium text-text-secondary transition-colors hover:bg-surface-primary hover:text-text-primary"
          >
            {item.label}
          </a>
        ))}

        {isAuthenticated ? (
          <div className="pt-3">
            <Link to={appTarget} onClick={onClose} className="block">
              <Button variant="primary" className="w-full">
                Dashboard
              </Button>
            </Link>
          </div>
        ) : (
          <>
            <Link
              to="/login"
              onClick={onClose}
              className="flex min-h-[44px] items-center rounded-xl px-4 text-base font-medium text-text-secondary transition-colors hover:bg-surface-primary hover:text-text-primary"
            >
              Login
            </Link>

            <div className="pt-3">
              <Link to="/register" onClick={onClose} className="block">
                <Button variant="primary" className="w-full">
                  Get Started
                </Button>
              </Link>
            </div>
          </>
        )}
      </div>
    </div>
  );
}
