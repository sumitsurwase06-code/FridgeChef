import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { Mic, MicOff } from 'lucide-react';

const commands = new Map([
  ['next', 'next'], ['next step', 'next'], ['previous', 'previous'], ['previous step', 'previous'],
  ['pause', 'pause'], ['resume', 'resume'], ['repeat', 'repeat'], ['repeat step', 'repeat'],
  ['stop listening', 'stop'],
]);

export function VoiceCommands({ step, total, paused, failed, busy, speaking, act, repeat }) {
  const Recognition = window.SpeechRecognition || window.webkitSpeechRecognition;
  const [enabled, setEnabled] = useState(false);
  const [listening, setListening] = useState(false);
  const [message, setMessage] = useState('');
  const handle = useRef(null);

  // Keep the live recognizer stable across step and timer updates.
  useLayoutEffect(() => {
    handle.current = phrase => {
      const action = commands.get(phrase);
      if (action === 'stop') {
        setEnabled(false);
        setMessage('');
        return;
      }
      if (busy || failed || speaking || window.speechSynthesis?.speaking) return;
      if (!action) return setMessage('Command not recognized. Try one of the commands below.');
      if (paused && action !== 'resume') return setMessage('Say “Resume” to continue.');
      if (!paused && action === 'resume') return setMessage('Cooking is already active.');
      if (action === 'next' && step === total) return setMessage('Last step reached. Use Finish when ready.');
      if (action === 'previous' && step === 1) return setMessage('Already on the first step.');
      if (action === 'repeat' && !repeat) return setMessage('Speech playback is unavailable.');
      setMessage('Heard “' + phrase + '”');
      if (action === 'repeat') repeat();
      else act(action);
    };
  });

  useEffect(() => {
    if (!enabled || !Recognition || failed) return;
    function hide() {
      if (window.document.hidden) setEnabled(false);
    }
    window.document.addEventListener('visibilitychange', hide);
    return () => window.document.removeEventListener('visibilitychange', hide);
  }, [enabled, Recognition, failed]);

  useEffect(() => {
    if (!enabled || !Recognition || failed || speaking) return;
    let active = true;
    let recognizer;
    let restart;
    function stop(reason) {
      if (!active) return;
      active = false;
      setListening(false);
      setEnabled(false);
      setMessage(reason);
    }
    function start() {
      if (!active) return;
      try {
        recognizer = new Recognition();
        recognizer.lang = 'en-US';
        recognizer.continuous = true;
        recognizer.interimResults = false;
        recognizer.onstart = () => { if (active) setListening(true); };
        recognizer.onresult = event => {
          if (!active) return;
          const result = event.results[event.resultIndex];
          if (result?.isFinal) handle.current(result[0].transcript.toLowerCase().trim().replace(/[.!?,]+$/, ''));
        };
        recognizer.onerror = event => {
          if (event.error === 'no-speech') return;
          stop(['not-allowed', 'service-not-allowed'].includes(event.error)
            ? 'Microphone access denied. Check browser permissions before retrying.'
            : 'Voice commands stopped. Check your microphone and connection, then retry.');
        };
        recognizer.onend = () => {
          if (!active) return;
          setListening(false);
          restart = window.setTimeout(start, 500);
        };
        recognizer.start();
      } catch {
        stop('Voice commands could not start. Check microphone access.');
      }
    }
    start();
    return () => {
      active = false;
      window.clearTimeout(restart);
      setListening(false);
      recognizer?.abort();
    };
  }, [Recognition, enabled, failed, speaking]);

  if (!Recognition) return <p className="text-sm text-text-secondary">Voice commands are unavailable in this browser.</p>;
  return <div className="space-y-2 text-sm">
    <button aria-pressed={enabled} disabled={failed}
      className="inline-flex min-h-11 items-center gap-2 rounded-xl border border-border-primary px-3 font-semibold aria-pressed:border-accent-primary aria-pressed:text-accent-primary"
      onClick={() => { setMessage(''); setEnabled(!enabled); }}>
      {enabled ? <Mic size={17} /> : <MicOff size={17} />}Voice commands
    </button>
    <p role="status">{enabled && (speaking ? 'Listening paused during narration. ' : listening ? 'Listening. ' : 'Starting microphone. ')}{message}</p>
    <p className="text-text-secondary">{enabled
      ? 'Say “Next step”, “Previous step”, “Pause”, “Resume” or “Stop listening”.' + (repeat ? ' “Repeat” turns on narration and reads this step.' : '')
      : 'Optional microphone access. Your browser may send audio to its speech recognition service.'}</p>
  </div>;
}
