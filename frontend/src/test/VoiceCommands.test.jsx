import { afterEach, expect, it, vi } from 'vitest';
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { VoiceCommands } from '../features/cooking/VoiceCommands';

afterEach(() => {
  cleanup();
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

function setup() {
  const instances = [];
  vi.stubGlobal('SpeechRecognition', class {
    start() { instances.push(this); this.onstart(); }
    abort = vi.fn();
    say(transcript, isFinal = true) {
      act(() => this.onresult({ resultIndex: 0, results: [{ isFinal, 0: { transcript } }] }));
    }
  });
  const props = { step: 1, total: 2, act: vi.fn(), repeat: vi.fn() };
  const view = render(<VoiceCommands {...props} />);
  expect(instances).toHaveLength(0);
  fireEvent.click(screen.getByText('Voice commands'));
  return { ...view, props, instances };
}

it('accepts exact final commands only and respects step boundaries and pending actions', () => {
  const { props, instances: [mic], rerender } = setup();
  for (const command of ['previous', 'resume', 'cancel', 'finish', 'not next step']) mic.say(command);
  mic.say('next', false);
  expect(props.act).not.toHaveBeenCalled();
  mic.say('Next step.');
  rerender(<VoiceCommands {...props} busy />);
  mic.say('next');
  rerender(<VoiceCommands {...props} step={2} />);
  mic.say('next');
  mic.say('previous step');
  mic.say('repeat');
  expect(props.repeat).toHaveBeenCalledOnce();
  mic.say('pause');
  rerender(<VoiceCommands {...props} paused />);
  mic.say('next');
  mic.say('resume');
  expect(props.act.mock.calls).toEqual([['next'], ['previous'], ['pause'], ['resume']]);
  mic.say('stop listening');
  expect(mic.abort).toHaveBeenCalledOnce();
  expect(screen.getByText('Voice commands')).toHaveAttribute('aria-pressed', 'false');
});

it('silences recognition during narration and stops after permission errors', () => {
  const { props, instances, rerender } = setup();
  rerender(<VoiceCommands {...props} speaking />);
  instances[0].say('next');
  expect(props.act).not.toHaveBeenCalled();
  rerender(<VoiceCommands {...props} />);
  act(() => instances[1].onerror({ error: 'not-allowed' }));
  expect(screen.getByText(/access denied/)).toBeVisible();
  expect(instances[1].abort).toHaveBeenCalledOnce();
});

it('stops the microphone when hidden and requires fresh consent to restart', () => {
  const { instances, props } = setup();
  const hidden = vi.spyOn(window.document, 'hidden', 'get').mockReturnValue(true);
  try {
    fireEvent(window.document, new window.Event('visibilitychange'));
    expect(instances[0].abort).toHaveBeenCalledOnce();
    hidden.mockReturnValue(false);
    fireEvent(window.document, new window.Event('visibilitychange'));
    instances[0].say('Next step');
    expect(props.act).not.toHaveBeenCalled();
    expect(instances).toHaveLength(1);
    expect(screen.getByText('Voice commands')).toHaveAttribute('aria-pressed', 'false');
  } finally { hidden.mockRestore(); }
});

it('restarts after silence and cancels pending restarts on exit', () => {
  vi.useFakeTimers();
  const { instances, unmount } = setup();
  act(() => instances[0].onend());
  act(() => vi.advanceTimersByTime(600));
  expect(instances).toHaveLength(2);
  act(() => instances[1].onend());
  unmount();
  act(() => vi.advanceTimersByTime(600));
  expect(instances).toHaveLength(2);
});
