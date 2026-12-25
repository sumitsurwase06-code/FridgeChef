import { useEffect, useSyncExternalStore } from 'react';
import { canInstall, installApp, watchInstall } from '../../install';

function InstallButton() {
  const available = useSyncExternalStore(watchInstall, canInstall);
  return available ? (
    <button type="button" className="ui-button ui-secondary px-6" onClick={installApp}>
      Install FridgeChef
    </button>
  ) : null;
}
import { Link, useLocation } from 'react-router-dom';
import {
  ArrowDown,
  ArrowRight,
  Camera,
  Package,
  Compass,
  Wand2,
  Leaf,
  CalendarDays,
} from 'lucide-react';
import { APP_META, SECTION_IDS } from '../../constants/appConstants';
import { SAMPLE_RECIPES } from '../../constants/recipesData';
import { Button } from '../../components/ui/Button';
import { HeroArtwork } from '../../components/ui/HeroArtwork';
import { SectionHeading } from '../../components/ui/SectionHeading';
import { RecipeCard } from '../../components/ui/RecipeCard';
import { FeatureCard } from '../../components/ui/FeatureCard';

import { ProductTour, Questions } from './ProductTour';

const FEATURES = [
  {
    title: 'AI Ingredient Recognition',
    description:
      'Identify common kitchen staples from photographs with user confirmation before saving.',
    icon: Camera,
  },
  {
    title: 'Smart Pantry Management',
    description:
      'Track quantities, categories, and user-recorded expiry dates in one structured workspace.',
    icon: Package,
  },
  {
    title: 'Intelligent Recipe Recommendations',
    description:
      'Match available pantry items against curated recipes to minimize missing ingredients.',
    icon: Compass,
  },
  {
    title: 'Ask AI Chef',
    description:
      'Ask for dinner ideas, then refine the recipe with follow-up questions.',
    icon: Wand2,
  },
  {
    title: 'Use ingredients sooner',
    description:
      'Surface dishes that prioritize ingredients approaching their user-recorded expiry dates.',
    icon: Leaf,
  },
  {
    title: 'Smart Meal Planning',
    description:
      'Schedule recipes by day, adjust servings and move dishes between meals.',
    icon: CalendarDays,
  },
];

export function LandingPage() {
  const location = useLocation();

  const scrollTo = (id) => {
    const el = document.getElementById(id);
    if (el) {
      el.focus({ preventScroll: true });
      el.scrollIntoView();
    }
  };

  useEffect(() => {
    const targetId =
      location.state?.scrollTo || (location.hash ? location.hash.replace('#', '') : null);
    if (targetId) {
      const el = document.getElementById(targetId);
      if (el) {
        el.focus({ preventScroll: true });
        el.scrollIntoView();
      }
    }
  }, [location]);

  return (
    <>
      {/* 1. Cinematic Hero Section */}
      <section className="relative overflow-hidden py-12 sm:py-16 lg:py-24">
        <div className="mx-auto grid max-w-container grid-cols-1 items-center gap-12 px-5 sm:px-8 lg:grid-cols-12 lg:gap-10">
          <div
            className="intro-enter lg:col-span-6"
          >
            <p className="text-xs font-semibold uppercase tracking-[0.22em] text-accent-primary">
              {APP_META.TAGLINE}
            </p>

            <h1 className="hero-headline mt-5 font-display text-text-primary">
              {APP_META.HERO_HEADLINE}
              <span className="text-accent-primary">.</span>
            </h1>

            <p className="mt-6 max-w-xl text-base leading-relaxed text-text-secondary sm:text-lg">
              {APP_META.HERO_DESCRIPTION}
            </p>

            <div className="mt-9 flex flex-wrap items-center gap-4">
              <Button
                variant="primary"
                icon={ArrowRight}
                iconPosition="right"
                onClick={() => scrollTo(SECTION_IDS.RECIPES)}
              >
                Discover Recipes
              </Button>
              <Button
                variant="secondary"
                icon={ArrowDown}
                iconPosition="right"
                onClick={() => scrollTo(SECTION_IDS.HOW_IT_WORKS)}
              >
                How It Works
              </Button>
            </div>
          </div>

          <div className="lg:col-span-6">
            <HeroArtwork />
          </div>
        </div>
      </section>

      <ProductTour />

      {/* 3. Recipe Discovery Preview Section */}
      <section
        tabIndex={-1}
        id={SECTION_IDS.RECIPES}
        aria-labelledby="recipes-preview-heading"
        className="py-16 sm:py-24"
      >
        <div className="mx-auto max-w-container px-5 sm:px-8">
          <div className="flex flex-col justify-between gap-4 md:flex-row md:items-end">
            <SectionHeading
              id="recipes-preview-heading"
              eyebrow="Sample recipes"
              title="Explore What You Can Cook"
              description="Try a recipe now, or sign in to find dishes that match your pantry."
            />
          </div>

          <div className="mt-12 grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3">
            {SAMPLE_RECIPES.map((recipe) => (
              <RecipeCard key={recipe.slug} recipe={recipe} />
            ))}
          </div>
        </div>
      </section>

      {/* 4. Kitchen tools */}
      <section
        tabIndex={-1}
        id={SECTION_IDS.FEATURES}
        aria-labelledby="features-heading"
        className="border-t border-border-primary/70 bg-bg-secondary/50 py-16 sm:py-24"
      >
        <div className="mx-auto grid max-w-container grid-cols-1 gap-12 px-5 sm:px-8 lg:grid-cols-12 lg:gap-16">
          <div className="lg:col-span-5">
            <SectionHeading
              id="features-heading"
              eyebrow="Kitchen tools"
              title="Plan the week around what you have"
              description="Review ingredient scans, track your pantry and plan meals for the week."
            />

            <div className="mt-8 rounded-card-lg border border-border-primary bg-surface-primary p-6">
              <p className="text-xs font-semibold uppercase tracking-[0.2em] text-accent-primary">
                Prefer to type?
              </p>
              <p className="mt-2 text-sm leading-relaxed text-text-secondary">
                Add ingredients by hand at any time, even when photo recognition is unavailable.
              </p>
            </div>
          </div>

          <div className="flex flex-col gap-6 lg:col-span-7">
            {FEATURES.map((feature) => (
              <FeatureCard
                key={feature.title}
                icon={feature.icon}
                title={feature.title}
                description={feature.description}
              />
            ))}
          </div>
        </div>
      </section>

      <Questions />

      {/* 6. Final Call-To-Action */}
      <section className="border-t border-border-primary/70 bg-bg-primary py-20 sm:py-28">
        <div className="mx-auto max-w-container px-5 text-center sm:px-8">
          <p className="text-xs font-semibold uppercase tracking-[0.22em] text-accent-primary">
            Ready to Explore
          </p>
          <h2 className="hero-headline mx-auto mt-4 max-w-3xl font-display text-text-primary">
            Something delicious starts here<span className="text-accent-primary">.</span>
          </h2>
          <p className="mx-auto mt-5 max-w-xl text-base text-text-secondary sm:text-lg">
            Create an account to save your cooking preferences and review past scans.
          </p>
          <div className="mt-9 flex flex-wrap justify-center gap-3">
            <Link to="/register" className="ui-button ui-primary px-6">Get Started <ArrowRight aria-hidden="true" /></Link>
            <InstallButton />
          </div>
        </div>
      </section>
    </>
  );
}
