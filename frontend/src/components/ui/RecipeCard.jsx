import { Link } from 'react-router-dom';
import { motion, useReducedMotion } from 'framer-motion';
import { ArrowUpRight, Clock } from 'lucide-react';
import { lazy, Suspense } from 'react';

const RecipePhoto = lazy(() => import('../../features/recipes/RecipePhoto')
  .then(module => ({ default: module.RecipePhoto })));

/**
 * Reusable RecipeCard for recipe discovery previews.
 * Displays dark surface, studio-inspired culinary visual, title, prep time,
 * cuisine/dietary category, and View Recipe link. No fabricated AI metrics.
 */
export function RecipeCard({ recipe }) {
  const prefersReducedMotion = useReducedMotion();

  return (
    <motion.article
      whileHover={prefersReducedMotion ? undefined : { y: -4 }}
      transition={{ duration: 0.2 }}
      className="group flex flex-col overflow-hidden rounded-card-lg border border-border-primary bg-surface-primary transition-colors hover:border-accent-primary/45"
    >
      {/* Studio-Inspired Culinary Visual Header */}
      <div className="relative aspect-[16/10] overflow-hidden bg-bg-secondary">
        <Suspense fallback={null}>
          <RecipePhoto recipe={recipe} />
        </Suspense>
        <span className="absolute left-4 top-4 rounded-full border border-border-primary bg-bg-primary/90 px-3 py-1 text-[11px] font-medium uppercase tracking-wider text-text-secondary">
          Preview
        </span>
      </div>

      {/* Card Content */}
      <div className="flex flex-1 flex-col p-6">
        <p className="text-xs font-medium uppercase tracking-wider text-accent-primary">
          {recipe.category}
        </p>
        <h3 className="mt-2 font-display text-xl font-bold text-text-primary">
          {recipe.title}
        </h3>
        <p className="mt-2 line-clamp-2 flex-1 text-sm leading-relaxed text-text-secondary">
          {recipe.summary}
        </p>

        <div className="mt-5 flex items-center justify-between border-t border-border-primary/70 pt-4">
          <span className="inline-flex items-center gap-1.5 text-xs font-medium text-text-secondary">
            <Clock className="h-3.5 w-3.5 text-accent-primary" aria-hidden="true" />
            <span>{recipe.prepTime}</span>
          </span>

          <Link
            to={`/recipes/${recipe.slug}`}
            className="inline-flex min-h-[44px] items-center gap-1.5 rounded-full px-3 text-sm font-semibold text-text-primary transition-colors hover:text-accent-primary"
          >
            <span>View Recipe</span>
            <ArrowUpRight className="h-4 w-4 text-accent-primary" aria-hidden="true" />
          </Link>
        </div>
      </div>
    </motion.article>
  );
}
