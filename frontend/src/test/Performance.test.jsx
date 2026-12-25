import { afterEach, expect, it, vi } from 'vitest';
import { cleanup, render } from '@testing-library/react';
import { cachePolicy } from '../../cachePolicy';
import { isChunkFailure, loadView } from '../routes/lazyView';
import WasteChart from '../features/dashboard/WasteChart';

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
  vi.useRealTimers();
});

it('retries a transient route download once', async () => {
  vi.useFakeTimers();
  const page = { default: () => null };
  const get = vi.fn().mockRejectedValueOnce(new TypeError('Failed to fetch dynamically imported module'))
    .mockResolvedValueOnce(page);
  const result = loadView(get);
  await vi.advanceTimersByTimeAsync(400);
  expect(await result).toBe(page);
  expect(get).toHaveBeenCalledTimes(2);
});

it('stops after a second failure and recognizes CSS preload failures', async () => {
  vi.useFakeTimers();
  const error = new Error('Unable to preload CSS for /assets/demo.css');
  expect(isChunkFailure(error)).toBe(true);
  const get = vi.fn().mockRejectedValue(error);
  const result = expect(loadView(get)).rejects.toBe(error);
  await vi.advanceTimersByTimeAsync(400);
  await result;
  expect(get).toHaveBeenCalledTimes(2);
});

it('never retries code errors or offline downloads', async () => {
  const bug = vi.fn().mockRejectedValue(new Error('Unexpected render error'));
  await expect(loadView(bug)).rejects.toThrow('Unexpected render error');
  expect(bug).toHaveBeenCalledOnce();
  vi.spyOn(window.navigator, 'onLine', 'get').mockReturnValue(false);
  const offline = vi.fn().mockRejectedValue(new Error('Loading chunk 12 failed'));
  await expect(loadView(offline)).rejects.toThrow('Loading chunk');
  expect(offline).toHaveBeenCalledOnce();
});

it('only marks existing fingerprinted assets immutable', () => {
  expect(cachePolicy('/assets/recipe-3xR9_B0K.webp', true)).toContain('immutable');
  expect(cachePolicy('/assets/index-12345678.js', false)).toBe('no-cache');
  for (const path of ['/app', '/index.html', '/api/v1/recipes', '/assets/app.js']) {
    expect(cachePolicy(path, true)).toBe('no-cache');
  }
});

it('renders a proportional seven-day waste chart including zero counts', () => {
  const days = [0, 1, 2, 0, 4, 3, 0].map((count, i) => ({ date: '2026-01-0' + (i + 1), count }));
  const { container } = render(<WasteChart days={days} />);
  expect(Array.from(container.querySelectorAll('[data-waste-bar]'), bar => bar.style.height))
    .toEqual(['0%', '20%', '40%', '0%', '80%', '60%', '0%']);
});
