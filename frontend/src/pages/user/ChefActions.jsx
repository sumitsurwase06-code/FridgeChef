import { useEffect, useRef, useState } from 'react';
import { Mic, ThumbsDown, ThumbsUp } from 'lucide-react';
import { rateReply } from '../../services/chef';

const languages = { English: 'en-IN', Hindi: 'hi-IN', Marathi: 'mr-IN', Gujarati: 'gu-IN',
  Tamil: 'ta-IN', Telugu: 'te-IN', Bengali: 'bn-IN' };

export function Dictation({ language, setLanguage, append }) {
  const Recognition = window.SpeechRecognition || window.webkitSpeechRecognition;
  const active = useRef(null);
  const [listening, setListening] = useState(false);
  const [error, setError] = useState('');
  useEffect(() => () => {
    const previous = active.current;
    active.current = null;
    previous?.abort();
  }, []);
  function toggle() {
    if (active.current) return active.current.stop();
    setError('');
    try {
      const recognition = new Recognition();
      active.current = recognition;
      recognition.lang = languages[language] || window.navigator.language;
      recognition.onresult = event => {
        if (active.current === recognition) append(event.results[0][0].transcript);
      };
      recognition.onerror = () => {
        if (active.current === recognition) setError('Could not hear you. Check microphone access or type instead.');
      };
      recognition.onend = () => {
        if (active.current !== recognition) return;
        active.current = null;
        setListening(false);
      };
      recognition.start();
      setListening(true);
    } catch {
      active.current = null;
      setListening(false);
      setError('Voice input unavailable. Type your question instead.');
    }
  }
  return <div className="flex min-w-0 flex-wrap items-center gap-2">
    <select className="max-w-28 rounded-lg bg-bg-primary p-2" aria-label="Reply language"
      disabled={listening} value={language} onChange={e => setLanguage(e.target.value)}>
      <option value="">Auto</option>
      {Object.keys(languages).map(name => <option key={name}>{name}</option>)}
    </select>
    {Recognition && <button type="button" onClick={toggle} className="flex items-center gap-1 p-2 text-accent-primary"
      aria-label={listening ? 'Stop dictation' : 'Dictate question'}><Mic size={18} />{listening && 'Stop'}</button>}
    {error && <span role="alert">{error}</span>}
  </div>;
}

const action = 'rounded-xl border border-border-primary px-3 py-2 hover:border-accent-primary aria-pressed:text-accent-primary';

export function ReplyActions({ chatId, turn, index, latest, prepare, regenerate, disabled }) {
  const [vote, setVote] = useState(turn.feedback);
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(false);
  async function rate(value) {
    const next = vote === value ? null : value;
    setBusy(true);
    setFailed(false);
    try {
      await rateReply(chatId, index, next);
      setVote(next);
    } catch {
      setFailed(true);
    } finally { setBusy(false); }
  }
  const recipe = turn.recipe;
  return <fieldset disabled={disabled} className="flex flex-wrap items-center gap-2 text-xs text-text-secondary">
    <button className={action} onClick={() => prepare(turn.message, !!recipe)}>Edit &amp; resend</button>
    <button className={action} onClick={regenerate}>Regenerate</button>
    <button disabled={busy} className={action} aria-label="Helpful" aria-pressed={vote === 'up'} onClick={() => rate('up')}><ThumbsUp size={15} /></button>
    <button disabled={busy} className={action} aria-label="Not helpful" aria-pressed={vote === 'down'} onClick={() => rate('down')}><ThumbsDown size={15} /></button>
    {failed && <span role="alert">Feedback was not saved. Try again.</span>}
    {latest && <div className="flex w-full flex-wrap gap-2 text-accent-primary">
      {recipe ? <>
        <button className={action} onClick={() => prepare('Make a quicker version of ' + recipe.title + '.', true)}>Make it quicker</button>
        <button className={action} onClick={() => prepare('Adapt ' + recipe.title + ' for more protein.', true)}>More protein</button>
        <select aria-label="Replace ingredient" className={action + ' max-w-full bg-bg-secondary'} value=""
          onChange={e => prepare('Make ' + recipe.title + ' without ' + e.target.value + '. Use a suitable substitute.', true)}>
          <option value="" disabled>Replace ingredient</option>
          {recipe.ingredients.map((row, i) => <option key={i}>{row.name}</option>)}
        </select>
      </> : <>
        <button className={action} onClick={() => prepare('Turn your last suggestion into a complete recipe.', true)}>Create recipe</button>
        <button className={action} onClick={() => prepare('What substitutions would work for your last suggestion?', false)}>Suggest substitutes</button>
        <button className={action} onClick={() => prepare('Give me a quicker alternative to your last suggestion.', false)}>Quicker option</button>
      </>}
    </div>}
  </fieldset>;
}
