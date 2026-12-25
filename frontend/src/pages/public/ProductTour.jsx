import { useState } from 'react';
import { Link } from 'react-router-dom';
import { SectionHeading } from '../../components/ui/SectionHeading';
import { SECTION_IDS } from '../../constants/appConstants';

const steps = [
  ['pantry', 'Check your pantry', 'See the eggs marked “Expires today”? Start there. Track quantities and dates for each batch you add.', 'Inventory showing four eggs and 1.5 litres of milk'],
  ['recipes', 'Find a recipe', 'Compare egg dosa and masala omelette. The yellow bars show how much of each recipe you already have.', 'Recipe explorer with pantry match percentages and missing ingredients'],
  ['guided-cooking', 'Cook step by step', 'Open guided cooking for a dish like paneer bhurji. Check quantities, follow one instruction at a time and pause when you need to.', 'Guided cooking showing the first step for paneer bhurji'],
];

export function ProductTour() {
  const [current, select] = useState(0);
  const [id, , , alt] = steps[current];
  return (
    <section id={SECTION_IDS.HOW_IT_WORKS} tabIndex={-1} aria-labelledby="tour-title"
      className="border-y border-border-primary bg-bg-secondary/50 py-16">
      <div className="mx-auto max-w-container px-5 sm:px-8">
        <SectionHeading id="tour-title" eyebrow="Interactive tour" title="From Fridge to Feast"
          description="Choose a step to see FridgeChef in action with a sample kitchen." />
        <div className="mt-9 grid items-center gap-8 lg:grid-cols-[2fr_3fr]">
          <div className="grid gap-3">
            {steps.map(([key, title, description], index) => (
              <button key={key} type="button" aria-pressed={index === current} aria-controls="tour-image"
                onClick={() => select(index)}
                className="rounded-2xl border border-border-primary p-5 text-left hover:bg-surface-primary aria-pressed:border-accent-primary aria-pressed:bg-accent-primary/5">
                <span className="mr-3 text-sm text-accent-primary">0{index + 1}</span>
                <span className="font-display text-lg font-bold">{title}</span>
                <span className="mt-2 block text-sm leading-relaxed text-text-secondary">{description}</span>
              </button>
            ))}
          </div>
          <figure id="tour-image" aria-live="polite">
            <a href={`/tour-${id}-1360.webp`} target="_blank" rel="noopener noreferrer" className="block text-center">
              <picture>
                <source media="(max-width: 639px)" srcSet={`/tour-${id}-375.webp`} width="375" height="812" />
                <img src={`/tour-${id}-1360.webp`} loading="lazy" decoding="async" width="1360" height="950"
                  alt={alt} className="mx-auto w-full max-w-[300px] rounded-2xl border border-border-primary sm:max-w-none" />
              </picture>
              <span className="mt-3 inline-block text-sm text-accent-primary">Open full desktop view in a new tab ↗</span>
            </a>
          </figure>
        </div>
      </div>
    </section>
  );
}

const questions = [
  ['Can I try FridgeChef without an account?', 'Open any sample recipe on this page. Create an account to save your pantry, get personal matches and plan meals.'],
  ['Do I need to use my camera?', 'No. Enter ingredients by hand or upload a photo. Review the suggested items and correct quantities before adding them.'],
  ['What does a pantry match mean?', 'It shows the share of recipe ingredients found in your pantry. Check the amounts and missing items before you start cooking.'],
  ['How do I install the app?', 'When available, choose Install FridgeChef below or use your browser’s install menu. On iPhone, open Safari, tap Share and choose Add to Home Screen.'],
  ['What works offline?', 'After your first online visit in a supported browser, the offline page offers a kitchen measurement guide. Your account and recipes need a connection.'],
  ['How can I delete my account?', 'Open Settings, choose Account deletion and confirm your request with your password. You can withdraw a pending request before an administrator processes it.'],
];

export function Questions() {
  return (
    <section id="faq" tabIndex={-1} aria-labelledby="faq-title" className="mx-auto max-w-3xl px-5 py-16">
      <SectionHeading id="faq-title" eyebrow="FAQ" title="Frequently asked questions" />
      <div className="my-7 divide-y divide-border-primary">
        {questions.map(([question, answer]) => (
          <details key={question} className="group">
            <summary className="flex cursor-pointer items-center justify-between gap-4 py-5 font-semibold">
              {question}<span aria-hidden="true" className="text-xl text-accent-primary group-open:rotate-45">+</span>
            </summary>
            <p className="pb-5 leading-relaxed text-text-secondary">{answer}</p>
          </details>
        ))}
      </div>
      <Link className="text-accent-primary underline" to="/support">Contact support</Link>
    </section>
  );
}
