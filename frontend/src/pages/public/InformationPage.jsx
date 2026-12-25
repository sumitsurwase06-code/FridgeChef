import { useEffect } from 'react';
import { Link } from 'react-router-dom';

const pages = {
  privacy: {
    title: 'Privacy policy',
    sections: [
      ['Your account and kitchen', 'FridgeChef uses your name, email, password hash and session records to manage access. Your preferences, dietary restrictions, pantry, scan results, recipe activity, meal plans, shopping lists and nutrition entries help provide your personal kitchen and recommendations.'],
      ['Photos, AI and voice', 'Photo recognition sends the submitted image to Google Gemini. AI features can also send your questions and relevant kitchen or dietary details to Gemini. Keep personal details out of photos and prompts. Manual ingredient entry is available. Voice commands may send audio to your browser’s speech recognition provider.'],
      ['Your browser', 'A session cookie helps keep you signed in. Local storage remembers display choices like shopping list grouping. The offline page contains a public measuring guide. Fonts load from Google Fonts, which receives connection information such as your IP address.'],
      ['Optional testing', 'Tester reports are linked to your account. Administrators can read your task results, browser and device selections and comments. Reports are removed with your account.'],
      ['Access and retention', 'Administrators can manage accounts and review operational records. FridgeChef keeps saved records so you can return to them. You can remove individual scans from Scan History and update your profile.'],
      ['Account deletion', 'In Settings, choose Account deletion and confirm your password. Administrators review requests. Approved deletion removes associated application records and sessions. Audit events may retain account IDs. Backups and records held by external providers are outside this deletion process.'],
    ],
  },
  terms: {
    title: 'Terms and conditions',
    sections: [
      ['Using FridgeChef', 'By using FridgeChef you agree to these terms. Use your own account, keep login details private and report unexpected access. Do not interfere with the service, bypass access controls or access another person’s data.'],
      ['Your contributions', 'Only upload photos and text you have permission to use. You allow FridgeChef to process them to provide the features you choose. Keep reviews relevant and avoid sharing private information.'],
      ['Recipes and estimates', 'Ingredient recognition, AI responses, dates and nutrition estimates can contain errors. Review suggested ingredients and amounts before saving them. A recipe match or dietary filter cannot guarantee allergen safety. FridgeChef does not provide medical advice.'],
      ['Availability and account closure', 'Features depend on connectivity, browser support and external services. Administrators may restrict accounts for misuse. You can request account deletion in Settings.'],
    ],
  },
  support: {
    title: 'Contact and support',
    sections: [
      ['Trouble signing in?', <>Check <Link to="/status" className="underline">system status</Link> and your connection, then <Link to="/login" className="underline">try signing in again</Link>. For installation and account deletion, visit the <Link to="/#faq" className="underline">FAQ</Link>.</>],
      ['Scan didn’t work?', 'Check camera permissions or select a photo from your device. If recognition is unavailable, add the ingredients manually and review quantities before saving.'],
    ],
  },
};

const email = import.meta.env.VITE_SUPPORT_EMAIL?.trim();
const repository = 'https://github.com/sumitsurwase06-code/FridgeChef';

export default function InformationPage({ page }) {
  const { title, sections } = pages[page];
  useEffect(() => { window.scrollTo?.(0, 0); }, [page]);
  return (
    <article className="mx-auto max-w-3xl px-5 py-12 sm:py-20">
      <Link to="/" className="text-sm text-accent-primary">← Back to FridgeChef</Link>
      <h1 className="my-8 font-display text-4xl font-extrabold">{title}</h1>
      {sections.map(([heading, content]) => (
        <section key={heading} className="border-t border-border-primary py-6">
          <h2 className="font-display text-xl font-bold">{heading}</h2>
          <p className="mt-2 leading-7 text-text-secondary">{content}</p>
        </section>
      ))}
      {page === 'support' ? (
        <div className="space-y-5 rounded-2xl border border-border-primary bg-surface-primary p-5">
          <h2 className="font-display text-xl font-bold">Contact the team</h2>
          {email ? <a className="block break-all text-accent-primary underline" href={'mailto:' + email}>Email {email}</a>
            : <p>Private email support is unavailable here. For account questions, contact the person who provided your access.</p>}
          <p>GitHub issues are public. Include your browser, the steps you took and what happened. Leave out names, email addresses, passwords, screenshots with personal data and security details.</p>
          <a className="ui-button ui-primary px-5" href={repository + '/issues/new'}>Report a public issue</a>
          <p>For security concerns, check the <a className="underline" href={repository + '/security'}>project’s security page</a> for private reporting options.</p>
        </div>
      ) : (
        <div className="mt-5 flex flex-wrap gap-5 text-accent-primary">
          <Link to="/support">Contact support</Link>
          <Link to={page === 'privacy' ? '/terms' : '/privacy'}>{page === 'privacy' ? pages.terms.title : pages.privacy.title}</Link>
        </div>
      )}
    </article>
  );
}
