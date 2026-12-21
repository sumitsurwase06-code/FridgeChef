import { Link } from 'react-router-dom';
import { ArrowLeft } from 'lucide-react';
import { Button } from '../../components/ui/Button';

export function NotFoundPage() {
  return (
    <section className="flex min-h-[70vh] items-center justify-center px-5 py-20">
      <div className="mx-auto max-w-lg text-center">
        <p className="font-display text-sm font-bold uppercase tracking-[0.25em] text-accent-primary">
          Error 404
        </p>
        <h1 className="hero-headline mt-4 font-display text-text-primary">
          Page Not Found<span className="text-accent-primary">.</span>
        </h1>
        <p className="mt-5 text-base text-text-secondary">
          The page you are looking for does not exist or has not been implemented yet.
        </p>
        <div className="mt-8 flex justify-center">
          <Link to="/">
            <Button variant="primary" icon={ArrowLeft}>
              Back to Home
            </Button>
          </Link>
        </div>
      </div>
    </section>
  );
}
