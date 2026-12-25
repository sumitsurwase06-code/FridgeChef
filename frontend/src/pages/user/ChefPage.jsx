import { Dictation, ReplyActions } from './ChefActions';
import { ChefRecipe } from '../../features/recipes/ChefRecipe';
import { memo, useEffect, useRef, useState } from 'react';
import { ArrowUp, ArrowUpRight, Check, ChefHat, Clock, Copy, LoaderCircle, MessageSquarePlus, Repeat2, Salad, Square } from 'lucide-react';
import { AppLayout } from '../../layouts/AppLayout';
import { useAuthStore } from '../../store/useAuthStore';
import ChatHistory from './ChatHistory';
import { sendQuestion } from '../../services/chef';

const starters = [
  [Salad, 'Cook from pantry', 'Suggest a recipe using my pantry, prioritizing ingredients that expire soon.'],
  [Clock, 'Quick dinner', 'Suggest a vegetarian dinner I can make in 20 minutes.'],
  [Repeat2, 'Find a substitute', 'What can I use instead of cream in a curry?'],
];

function explain(error) {
  if (error.code === 'RECIPE_CONFLICT') return 'This recipe conflicted with your saved restrictions. Try a different ingredient.';
  if (error.code === 'PREFERENCES_EMPTY') return 'Save your food preferences or nutrition goals first, or uncheck Use my preferences.';
  if (error.code === 'PANTRY_EMPTY') return 'No available pantry items match this request. Add stock in Pantry or uncheck Use my pantry and edit your question.';
  if (error.code === 'CHAT_FULL') return 'This chat has 100 replies. Start a new chat.';
  if (error.status === 409 || error.status === 404) return 'Chat changed or deleted. Reopen it from History or start a new chat.';
  if (error.code === 'AI_SERVICE_NOT_CONFIGURED') return 'AI Chef is not configured on this server.';
  if (error.status === 429) return error.code === 'RATE_LIMIT_EXCEEDED'
    ? 'Hourly chat limit reached. Please try later.' : 'AI Chef is busy or has reached its provider quota. Please try later.';
  if (error.status === 504 || error.code === 'REQUEST_TIMEOUT') return 'The reply took too long. Try again or shorten your question.';
  if (error.status === 503) return 'AI Chef is temporarily unavailable. Your draft is ready to retry.';
  if (error.status === 0) return 'Could not connect. Check your connection and try again.';
  if (error.status === 502) return 'No complete reply was available. Try rephrasing your question.';
  return 'Could not get a reply. Your question is ready to retry.';
}

function Answer({ reply }) {
  const [feedback, setFeedback] = useState('');
  async function copy() {
    try {
      await window.navigator.clipboard.writeText(reply);
      setFeedback('Copied');
    } catch {
      setFeedback('Select the text to copy it manually.');
    }
  }
  return <div className="flex items-start gap-3">
    <span className="rounded-xl bg-accent-primary/10 p-2 text-accent-primary"><ChefHat size={20} /></span>
    <div className="min-w-0 flex-1">
      <h3 className="mb-2 font-semibold">AI Chef</h3>
      <p className="whitespace-pre-wrap break-words leading-7">{reply}</p>
      <button onClick={copy} className="mt-2 inline-flex min-h-10 items-center gap-2 text-xs text-text-secondary hover:text-accent-primary">
        {feedback === 'Copied' ? <Check size={15} /> : <Copy size={15} />}{feedback || 'Copy reply'}
      </button>
    </div>
  </div>;
}

function Question({ text }) {
  return <p className="ml-auto w-fit max-w-[90%] whitespace-pre-wrap break-words rounded-2xl rounded-br-sm bg-accent-primary px-4 py-3 text-black">
    <span className="sr-only">You: </span>{text}
  </p>;
}

const TurnContent = memo(function TurnContent({ turn, chatId, index }) {
  return <>
    <Question text={turn.message} />
    {turn.recipe ? <ChefRecipe recipe={turn.recipe} chatId={chatId} index={index} /> : <Answer reply={turn.reply} />}
  </>;
});

function Chat() {
  const [language, setLanguage] = useState('');
  const [replyTo, setReplyTo] = useState(null);
  const [generateRecipe, setGenerateRecipe] = useState(false);
  const [usePreferences, setUsePreferences] = useState(false);
  const [usePantry, setUsePantry] = useState(false);
  const [draft, setDraft] = useState('');
  const [chat, setChat] = useState(null);
  const [history, setHistory] = useState(false);
  const turns = chat?.turns ?? [];
  const [pending, setPending] = useState('');
  const [error, setError] = useState('');
  const input = useRef(null);
  const log = useRef(null);
  const request = useRef(null);
  useEffect(() => () => request.current?.abort(), []);
  useEffect(() => {
    const node = log.current;
    if (node) node.scrollTop = node.scrollHeight;
  }, [pending, chat, error, history]);

  function edit(value) {
    setError('');
    setDraft(value);
    input.current?.focus();
  }
  function stop() {
    request.current?.abort();
    request.current = null;
    setPending('');
    setDraft(pending);
  }
  function prepare(index, value, recipe) {
    if (draft && !window.confirm('Replace the current draft?')) return;
    setReplyTo(index);
    setGenerateRecipe(recipe);
    edit(value);
  }
  async function send(event, retryIndex) {
    event.preventDefault();
    const original = turns[retryIndex];
    if (original && draft && !window.confirm('Replace the current draft and regenerate?')) return;
    const message = original ? original.message : draft.trim();
    if (original) {
      setGenerateRecipe(!!original.recipe);
      setReplyTo(retryIndex);
    }
    if (!message || message.length > 2000 || request.current) return;
    const controller = new window.AbortController();
    request.current = controller;
    setPending(message);
    setDraft('');
    setError('');
    try {
      const saved = await sendQuestion(message, chat, controller.signal, usePantry, usePreferences,
        original ? !!original.recipe : generateRecipe, { language, replyTo: retryIndex ?? replyTo, regenerate: !!original });
      if (!controller.signal.aborted) { setChat(saved); setReplyTo(null); setUsePantry(false); setUsePreferences(false); setGenerateRecipe(false); }
    } catch (err) {
      if (!controller.signal.aborted) {
        setDraft(message);
        setError(explain(err));
      }
    } finally {
      if (request.current === controller) {
        request.current = null;
        setPending('');
      }
    }
  }
  if (history) return <ChatHistory current={chat} onChange={value => { setChat(value); setReplyTo(null); setUsePantry(false); setUsePreferences(false); setGenerateRecipe(false); }} onClose={() => { setHistory(false); setError(''); }} />;
  return <div className="mx-auto flex h-[calc(100dvh-9rem)] min-h-[32rem] max-w-3xl flex-col gap-3">
    <div className="flex items-center justify-between gap-3 text-xs text-text-secondary">
      <button disabled={!!pending} className="min-h-10 font-semibold text-accent-primary" onClick={() => setHistory(true)}>History</button>
      <span className="truncate">{chat?.title || 'Chats save automatically'}</span>
      <button disabled={!!pending || (!turns.length && !draft)} className="inline-flex min-h-10 shrink-0 items-center gap-2 font-semibold text-accent-primary disabled:opacity-40"
        onClick={() => { if (!draft || window.confirm('Discard this draft?')) { setChat(null); setReplyTo(null); setUsePantry(false); setUsePreferences(false); setGenerateRecipe(false); edit(''); } }}>
        <MessageSquarePlus size={17} />New chat
      </button>
    </div>
    <div className="min-h-0 flex-1 overflow-y-auto px-1 pb-3" ref={log} role="log" aria-label="Chef conversation" tabIndex={0}>
      {!turns.length && !pending && <div className="flex min-h-full flex-col justify-center gap-5 py-3">
        <div className="text-center">
          <div className="mx-auto mb-4 grid size-16 place-items-center rounded-3xl bg-accent-primary text-black shadow-lg shadow-accent-primary/10"><ChefHat size={36} /></div>
          <h2 className="font-display text-2xl font-bold sm:text-4xl">What are we cooking?</h2>
          <p className="mt-2 text-sm text-text-secondary">Tell me your ingredients, time limit and dietary needs.</p>
        </div>
        <div className="grid gap-2 sm:grid-cols-3">
          {starters.map(([Icon, title, prompt]) => <button key={title} onClick={() => { setUsePantry(Icon === Salad); edit(prompt); }}
            className="group ui-card p-4 text-left transition-colors hover:border-accent-primary/60">
            <span className="flex items-center gap-2 text-sm font-semibold"><Icon className="text-accent-primary" size={18} />{title}<ArrowUpRight className="ml-auto text-text-secondary" size={16} /></span>
            <span className="mt-3 hidden text-sm leading-relaxed text-text-secondary sm:block">{prompt}</span>
          </button>)}
        </div>
      </div>}
      {turns.map((turn, i) => <div key={chat.id + ':' + i} className="mb-6 space-y-5">
        <TurnContent turn={turn} chatId={chat.id} index={i} />
        <ReplyActions chatId={chat.id} turn={turns[i]} index={i} latest={i === turns.length - 1} disabled={!!pending}
          prepare={(value, recipeMode) => prepare(i, value, recipeMode)} regenerate={event => send(event, i)} />
      </div>)}
      {pending && <div className="space-y-5">
        <Question text={pending} />
        <p role="status" className="flex items-center gap-2 text-sm text-text-secondary"><LoaderCircle className="animate-spin text-accent-primary" size={18} />Preparing a reply…</p>
      </div>}
    </div>
    {error && <p role="alert" className="text-sm text-amber-200">{error}</p>}
    <form onSubmit={send} className="ui-card p-3 focus-within:border-accent-primary/70">
      <div className="mb-2 flex flex-wrap gap-3 px-2 text-xs sm:text-sm">
      <label className="flex cursor-pointer items-center gap-2">
        <input type="checkbox" className="size-4 accent-yellow-400" disabled={!!pending} checked={usePantry}
          onChange={event => { setUsePantry(event.target.checked); setError(''); }} />
        Use my pantry
      </label>
      <label className="flex cursor-pointer items-center gap-2">
        <input type="checkbox" className="size-4 accent-yellow-400" disabled={!!pending} checked={usePreferences}
          onChange={event => { setUsePreferences(event.target.checked); setError(''); }} />
        Use my preferences
      </label>
      <label className="flex cursor-pointer items-center gap-2">
        <input type="checkbox" className="size-4 accent-yellow-400" disabled={!!pending} checked={generateRecipe}
          onChange={event => { setGenerateRecipe(event.target.checked); setError(''); }} />
        Generate recipe
      </label>
      </div>
      {usePreferences && <p className="mb-2 px-2 text-xs text-text-secondary">For this message, Gemini receives saved diet, allergies, exclusions, cuisines, servings, time limit, protein preference and daily targets. Replies may include these details.</p>}
      {usePantry && <p className="mb-2 px-2 text-xs text-text-secondary">For this message, Gemini receives names, amounts and expiry dates for up to 50 available batches.</p>}
      {replyTo != null && !pending && <button type="button" className="mb-2 text-xs text-accent-primary"
        onClick={() => setReplyTo(null)}>Replying to question {replyTo + 1} | Clear reference</button>}
      <textarea ref={input} aria-label="Message AI Chef" rows={2} maxLength={2000} readOnly={!!pending} value={draft}
        className="block w-full resize-none bg-transparent px-2 py-1 outline-none" placeholder="Ask a cooking question…"
        onChange={event => { setDraft(event.target.value); setError(''); }}
        onKeyDown={event => {
          if (event.key === 'Enter' && !event.shiftKey && !event.nativeEvent.isComposing) {
            event.preventDefault();
            event.currentTarget.form.requestSubmit();
          }
        }} />
      <div className="mt-1 flex items-center justify-between gap-2 pl-2 text-xs text-text-secondary">
        {!pending && <Dictation language={language} setLanguage={setLanguage}
          append={text => { setDraft(value => (value + ' ' + text).trim().slice(0, 2000)); setError(''); }} />}
        <span>{draft.length}/2000</span>
        {pending ? <button type="button" key="stop" aria-label="Stop response" onClick={stop} className="rounded-full bg-accent-primary p-3 text-black"><Square size={19} /></button>
          : <button type="submit" key="send" disabled={!draft.trim()} aria-label={error ? 'Retry message' : 'Send message'}
            className="rounded-full bg-accent-primary p-3 text-black disabled:opacity-40"><ArrowUp size={19} /></button>}
      </div>
    </form>
    <p className="text-center text-xs text-text-secondary">Messages go to Gemini. Avoid private details and verify allergen information.</p>
  </div>;
}

export default function ChefPage() {
  const userId = useAuthStore(state => state.user?.id);
  return <AppLayout title="AI Chef" activeItem="ai-chef"><Chat key={userId} /></AppLayout>;
}
