import { useEffect } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { motion, useReducedMotion } from 'framer-motion';
import {
  ArrowDown,
  ArrowRight,
  Camera,
  Sparkles,
  ChefHat,
  Package,
  Compass,
  Wand2,
  Leaf,
  CalendarDays,
  CheckCircle2,
} from 'lucide-react';
import { APP_META, SECTION_IDS } from '../../constants/appConstants';
import { SAMPLE_RECIPES } from '../../constants/recipesData';
import { Button } from '../../components/ui/Button';
import { HeroArtwork } from '../../components/ui/HeroArtwork';
import { SectionHeading } from '../../components/ui/SectionHeading';
import { RecipeCard } from '../../components/ui/RecipeCard';
import { FeatureCard } from '../../components/ui/FeatureCard';

const WORKFLOW_STEPS = [
  {
    label: 'Step 1 — Scan',
    description:
      'Capture or upload photographs of available kitchen ingredients to prepare your visual inventory.',
    icon: Camera,
  },
  {
    label: 'Step 2 — Discover',
    description:
      'Receive personalized meal suggestions tailored to your confirmed pantry ingredients.',
    icon: Sparkles,
  },
  {
    label: 'Step 3 — Cook',
    description:
      'Follow clear recipe instructions and transform everyday ingredients into complete meals.',
    icon: ChefHat,
  },
];

const PLANNED_FEATURES = [
  {
    title: 'AI Ingredient Recognition',
    description:
      'Identify common kitchen staples from photographs with user confirmation before saving.',
    icon: Camera,
    phaseLabel: 'Requires Gemini',
  },
  {
    title: 'Smart Pantry Management',
    description:
      'Track quantities, categories, and user-recorded expiry dates in one structured workspace.',
    icon: Package,
    phaseLabel: 'Available',
  },
  {
    title: 'Intelligent Recipe Recommendations',
    description:
      'Match available pantry items against curated recipes to minimize missing ingredients.',
    icon: Compass,
    phaseLabel: 'Planned',
  },
  {
    title: 'Personalized Recipe Generation',
    description:
      'Generate custom step-by-step recipes adapted to dietary preferences and available tools.',
    icon: Wand2,
    phaseLabel: 'Planned',
  },
  {
    title: 'Zero-Waste Cooking',
    description:
      'Surface dishes that prioritize ingredients approaching their user-recorded expiry dates.',
    icon: Leaf,
    phaseLabel: 'Planned',
  },
  {
    title: 'Smart Meal Planning',
    description:
      'Organize weekly menus and generate consolidated grocery lists from planned meals.',
    icon: CalendarDays,
    phaseLabel: 'Planned',
  },
];

const ZERO_WASTE_POINTS = [
  'Organize available pantry ingredients in one central inventory.',
  'Prioritize ingredients approaching user-recorded expiry dates.',
  'Suggest practical meals built around what you already have on hand.',
  'Reduce unnecessary duplicate grocery purchases each week.',
];

export function LandingPage() {
  const prefersReducedMotion = useReducedMotion();
  const location = useLocation();

  const scrollTo = (id) => {
    const el = document.getElementById(id);
    if (el) {
      el.scrollIntoView({ behavior: prefersReducedMotion ? 'auto' : 'smooth' });
    }
  };

  useEffect(() => {
    const targetId =
      location.state?.scrollTo || (location.hash ? location.hash.replace('#', '') : null);
    if (targetId) {
      const el = document.getElementById(targetId);
      if (el) {
        el.scrollIntoView({ behavior: prefersReducedMotion ? 'auto' : 'smooth' });
      }
    }
  }, [location, prefersReducedMotion]);

  return (
    <>
      {/* 1. Cinematic Hero Section */}
      <section className="relative overflow-hidden py-12 sm:py-16 lg:py-24">
        <div className="mx-auto grid max-w-container grid-cols-1 items-center gap-12 px-5 sm:px-8 lg:grid-cols-12 lg:gap-10">
          <motion.div
            initial={prefersReducedMotion ? false : { opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.6, ease: [0.16, 1, 0.3, 1] }}
            className="lg:col-span-6"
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
          </motion.div>

          <div className="lg:col-span-6">
            <HeroArtwork />
          </div>
        </div>
      </section>

      {/* 2. How It Works Section */}
      <section
        id={SECTION_IDS.HOW_IT_WORKS}
        aria-labelledby="how-it-works-heading"
        className="border-t border-border-primary/70 bg-bg-secondary/50 py-16 sm:py-24"
      >
        <div className="mx-auto max-w-container px-5 sm:px-8">
          <div className="flex flex-col justify-between gap-4 md:flex-row md:items-end">
            <SectionHeading
              id="how-it-works-heading"
              eyebrow="How it works"
              title="From Fridge to Feast"
              description="A streamlined three-step workflow designed to turn ingredients on hand into confident home cooking."
            />
            <span className="self-start rounded-full border border-border-primary bg-surface-primary px-3.5 py-1.5 text-xs font-medium text-text-secondary md:self-auto">
              Scan now / Recipe matching planned
            </span>
          </div>

          <div className="mt-12 grid grid-cols-1 gap-6 md:grid-cols-3">
            {WORKFLOW_STEPS.map((step, index) => {
              const Icon = step.icon;
              return (
                <motion.article
                  key={step.label}
                  initial={prefersReducedMotion ? false : { opacity: 0, y: 16 }}
                  whileInView={{ opacity: 1, y: 0 }}
                  viewport={{ once: true, amount: 0.25 }}
                  transition={{ duration: 0.45, delay: prefersReducedMotion ? 0 : index * 0.08 }}
                  className="relative rounded-card-lg border border-border-primary bg-surface-primary p-7"
                >
                  <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-accent-primary text-text-on-accent">
                    <Icon className="h-5 w-5" aria-hidden="true" />
                  </div>
                  <h3 className="mt-6 font-display text-xl font-bold text-text-primary">
                    {step.label}
                  </h3>
                  <p className="mt-2.5 text-sm leading-relaxed text-text-secondary">
                    {step.description}
                  </p>
                </motion.article>
              );
            })}
          </div>
        </div>
      </section>

      {/* 3. Recipe Discovery Preview Section */}
      <section
        id={SECTION_IDS.RECIPES}
        aria-labelledby="recipes-preview-heading"
        className="border-t border-border-primary/70 py-16 sm:py-24"
      >
        <div className="mx-auto max-w-container px-5 sm:px-8">
          <div className="flex flex-col justify-between gap-4 md:flex-row md:items-end">
            <SectionHeading
              id="recipes-preview-heading"
              eyebrow="Illustrative Recipe Previews"
              title="Explore What You Can Cook"
              description="Preview curated sample dishes below. Live personalized matching and nutrition analysis will launch in upcoming phases."
            />
          </div>

          <div className="mt-12 grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3">
            {SAMPLE_RECIPES.map((recipe) => (
              <RecipeCard key={recipe.slug} recipe={recipe} />
            ))}
          </div>
        </div>
      </section>

      {/* 4. Planned Product Features Section (Editorial Layout) */}
      <section
        id={SECTION_IDS.FEATURES}
        aria-labelledby="features-heading"
        className="border-t border-border-primary/70 bg-bg-secondary/50 py-16 sm:py-24"
      >
        <div className="mx-auto grid max-w-container grid-cols-1 gap-12 px-5 sm:px-8 lg:grid-cols-12 lg:gap-16">
          <div className="lg:col-span-5">
            <SectionHeading
              id="features-heading"
              eyebrow="Product Roadmap"
              title="Designed for Intelligent Kitchens"
              description="Review ingredient scans and track your pantry today. Meal planning is coming later."
            />

            <div className="mt-8 rounded-card-lg border border-border-primary bg-surface-primary p-6">
              <p className="text-xs font-semibold uppercase tracking-[0.2em] text-accent-primary">
                Transparency Note
              </p>
              <p className="mt-2 text-sm leading-relaxed text-text-secondary">
                Photo recognition requires a configured Gemini key. You can also enter ingredients manually.
              </p>
            </div>
          </div>

          <div className="flex flex-col gap-6 lg:col-span-7">
            {PLANNED_FEATURES.map((feature) => (
              <FeatureCard
                key={feature.title}
                icon={feature.icon}
                title={feature.title}
                description={feature.description}
                phaseLabel={feature.phaseLabel}
              />
            ))}
          </div>
        </div>
      </section>

      {/* 5. Zero-Waste Cooking Section */}
      <section
        id={SECTION_IDS.ZERO_WASTE}
        aria-labelledby="zero-waste-heading"
        className="border-t border-border-primary/70 py-16 sm:py-24"
      >
        <div className="mx-auto max-w-container px-5 sm:px-8">
          <div className="grid grid-cols-1 items-center gap-10 rounded-card-lg border border-border-primary bg-surface-primary p-8 sm:p-12 lg:grid-cols-12">
            <div className="lg:col-span-7">
              <SectionHeading
                id="zero-waste-heading"
                eyebrow="Zero-Waste Philosophy"
                title="Cook Smarter. Waste Less"
                description="FridgeChef AI is designed to help households use ingredients before they go unused—relying on your recorded pantry dates rather than guessing freshness from photos."
              />

              <ul className="mt-7 space-y-3">
                {ZERO_WASTE_POINTS.map((point) => (
                  <li key={point} className="flex items-start gap-3 text-sm text-text-secondary sm:text-base">
                    <CheckCircle2
                      className="mt-0.5 h-5 w-5 shrink-0 text-accent-primary"
                      aria-hidden="true"
                    />
                    <span>{point}</span>
                  </li>
                ))}
              </ul>

              <div className="mt-8">
                <Button
                  variant="secondary"
                  icon={ArrowRight}
                  iconPosition="right"
                  onClick={() => scrollTo(SECTION_IDS.RECIPES)}
                >
                  Browse Sample Dishes
                </Button>
              </div>
            </div>

            <div className="flex items-center justify-center lg:col-span-5">
              <div className="relative flex aspect-square w-full max-w-[280px] items-center justify-center rounded-full border border-border-primary bg-bg-primary p-8">
                <div className="flex h-44 w-44 flex-col items-center justify-center rounded-full bg-accent-primary text-center text-text-on-accent shadow-[0_20px_48px_rgba(255,214,0,0.22)]">
                  <Leaf className="h-10 w-10" aria-hidden="true" />
                  <span className="mt-2 font-display text-lg font-extrabold tracking-tight">
                    Zero-Waste
                  </span>
                  <span className="text-xs font-semibold uppercase tracking-wider opacity-80">
                    Pantry First
                  </span>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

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
          <div className="mt-9 flex justify-center">
            <Link to="/register">
              <Button variant="primary" icon={ArrowRight} iconPosition="right">
                Get Started
              </Button>
            </Link>
          </div>
        </div>
      </section>
    </>
  );
}
