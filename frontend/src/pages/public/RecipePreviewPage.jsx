import { Link, useParams } from 'react-router-dom';
import { ArrowLeft, Clock, Info } from 'lucide-react';
import { RecipePhoto } from '../../features/recipes/RecipePhoto';
import { getRecipeBySlug } from '../../constants/recipesData';
import { Button } from '../../components/ui/Button';

export function RecipePreviewPage() {
  const { slug } = useParams();
  const recipe = getRecipeBySlug(slug);

  if (!recipe) {
    return (
      <section className="mx-auto max-w-container px-5 py-20 text-center sm:px-8">
        <h1 className="section-heading font-display text-text-primary">
          Recipe Preview Not Found<span className="text-accent-primary">.</span>
        </h1>
        <p className="mt-4 text-text-secondary">
          The requested sample recipe could not be located.
        </p>
        <div className="mt-8 flex justify-center">
          <Link to="/">
            <Button variant="primary" icon={ArrowLeft}>
              Back to Home
            </Button>
          </Link>
        </div>
      </section>
    );
  }

  return (
    <section className="mx-auto max-w-container px-5 py-12 sm:px-8 sm:py-16">
      <Link
        to="/#recipes"
        className="inline-flex min-h-[44px] items-center gap-2 text-sm font-medium text-text-secondary transition-colors hover:text-text-primary"
      >
        <ArrowLeft className="h-4 w-4 text-accent-primary" aria-hidden="true" />
        <span>Back to Recipe Previews</span>
      </Link>

      <div className="mt-6 rounded-2xl border border-accent-primary/30 bg-accent-primary/5 px-4 py-3 text-xs text-text-secondary sm:flex sm:items-center sm:gap-2.5">
        <Info className="h-4 w-4 shrink-0 text-accent-primary" aria-hidden="true" />
        <span>
          <strong>Illustrative Recipe Preview:</strong> Sample ingredients and preparation steps are
          static Phase 2 preview content, not live AI-generated output.
        </span>
      </div>

      <div className="mt-8 grid grid-cols-1 gap-10 lg:grid-cols-12">
        {/* Visual Card */}
        <div className="lg:col-span-5">
          <div className="aspect-[4/3] overflow-hidden rounded-card-lg border border-border-primary bg-bg-secondary">
            <RecipePhoto recipe={recipe} eager />
          </div>
        </div>

        {/* Details */}
        <div className="lg:col-span-7">
          <p className="text-xs font-semibold uppercase tracking-[0.2em] text-accent-primary">
            {recipe.category}
          </p>
          <h1 className="section-heading mt-3 font-display text-text-primary">
            {recipe.title}
            <span className="text-accent-primary">.</span>
          </h1>
          <p className="mt-4 text-base leading-relaxed text-text-secondary">{recipe.summary}</p>

          <div className="mt-5 inline-flex items-center gap-2 rounded-full border border-border-primary bg-surface-primary px-4 py-2 text-xs font-medium text-text-primary">
            <Clock className="h-4 w-4 text-accent-primary" aria-hidden="true" />
            <span>Estimated Prep Time: {recipe.prepTime}</span>
          </div>

          <div className="mt-10 grid grid-cols-1 gap-8 md:grid-cols-2">
            <div className="rounded-card border border-border-primary bg-surface-primary p-6">
              <h2 className="font-display text-lg font-bold text-text-primary">
                Sample Ingredients
              </h2>
              <ul className="mt-4 space-y-2.5 text-sm text-text-secondary">
                {recipe.ingredients.map((item) => (
                  <li key={item} className="flex items-start gap-2.5">
                    <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-accent-primary" />
                    <span>{item}</span>
                  </li>
                ))}
              </ul>
            </div>

            <div className="rounded-card border border-border-primary bg-surface-primary p-6">
              <h2 className="font-display text-lg font-bold text-text-primary">
                Illustrative Steps
              </h2>
              <ol className="mt-4 space-y-3 text-sm text-text-secondary">
                {recipe.steps.map((step, idx) => (
                  <li key={step} className="flex items-start gap-3">
                    <span className="font-display text-xs font-bold text-accent-primary">
                      0{idx + 1}
                    </span>
                    <span>{step}</span>
                  </li>
                ))}
              </ol>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
