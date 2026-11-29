import { useSyncExternalStore } from 'react';

/**
 * One-shot discoverability tour for the map chrome: the "Cara Daftar" help
 * button, then Job Matcher, then the company QR entry. One bubble at a time so
 * three tooltips never overlap; any interaction dismisses the whole thing.
 */
export type TourStep = 'cara-daftar' | 'job-matcher' | 'qr';

const STEPS: TourStep[] = ['cara-daftar', 'job-matcher', 'qr'];
const STEP_MS = 3500;

let step: TourStep | null = null;
let queue: TourStep[] = STEPS;
let index = 0;
let timer = 0;
let detachDismiss: () => void = () => {};
const listeners = new Set<() => void>();

function setStep(next: TourStep | null) {
  step = next;
  for (const listener of listeners) listener();
}

function armDismiss() {
  detachDismiss();
  const events = ['pointerdown', 'keydown', 'wheel'] as const;
  const dismiss = () => stopTour();
  for (const name of events) {
    window.addEventListener(name, dismiss, { passive: true, once: true });
  }
  detachDismiss = () => {
    for (const name of events) window.removeEventListener(name, dismiss);
  };
}

function advance() {
  index += 1;
  if (index >= queue.length) {
    stopTour();
    return;
  }
  setStep(queue[index]);
  timer = window.setTimeout(advance, STEP_MS);
}

export function startTour(steps: TourStep[] = STEPS) {
  stopTour();
  queue = steps;
  index = 0;
  if (queue.length === 0) return;
  setStep(queue[0]);
  timer = window.setTimeout(advance, STEP_MS);
  armDismiss();
}

export function stopTour() {
  window.clearTimeout(timer);
  timer = 0;
  detachDismiss();
  detachDismiss = () => {};
  setStep(null);
}

const getStep = () => step;
const subscribe = (listener: () => void) => {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
};

export function useTourStep(): TourStep | null {
  return useSyncExternalStore(subscribe, getStep, getStep);
}
