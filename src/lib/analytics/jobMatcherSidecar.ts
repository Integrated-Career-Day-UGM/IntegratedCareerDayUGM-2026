import { track } from '../analytics';
import type { Answers, Result } from '../matching/types';

const PLAYER_ID_KEY = 'jf_player_id';
const PLAY_COUNT_KEY = 'jf_play_count';
const MAX_PLAYS = 40;

/**
 * Synchronous 32-bit FNV-1a Hash (8-char hex).
 * Zero-lag on low-end mobile devices without async crypto.subtle.
 */
export function fnv1a(str: string): string {
  let hash = 0x811c9dc5;
  for (let i = 0; i < str.length; i++) {
    hash ^= str.charCodeAt(i);
    hash += (hash << 1) + (hash << 4) + (hash << 7) + (hash << 8) + (hash << 24);
  }
  return (hash >>> 0).toString(16).padStart(8, '0');
}

export function isBoothMode(): boolean {
  if (typeof window === 'undefined') return false;
  return new URLSearchParams(window.location.search).get('mode') === 'booth';
}

export function getAnonymousPlayerId(isBooth: boolean): string {
  if (isBooth || typeof window === 'undefined') {
    return crypto.randomUUID();
  }
  try {
    let id = window.localStorage.getItem(PLAYER_ID_KEY);
    if (!id) {
      id = crypto.randomUUID();
      window.localStorage.setItem(PLAYER_ID_KEY, id);
    }
    return id;
  } catch {
    return crypto.randomUUID();
  }
}

export function canPlayAndIncrement(isBooth: boolean): boolean {
  if (isBooth || typeof window === 'undefined') return true;
  try {
    const current = parseInt(window.localStorage.getItem(PLAY_COUNT_KEY) || '0', 10);
    if (current >= MAX_PLAYS) return false;
    window.localStorage.setItem(PLAY_COUNT_KEY, String(current + 1));
    return true;
  } catch {
    return true;
  }
}

export interface JobMatcherOBTPayload {
  event_id: string;
  player_id: string;
  session_id: string;
  is_booth: boolean;
  role_track: string;
  experience_tier: string;
  education_level: string;
  major_group: string;
  target_program: string;
  region: string;
  campus_origin: string;
  gpa_tier: number | null;
  score: number;
  top_booth_id: string;
  top_role_title: string;
  interest_tech: number;
  interest_data: number;
  interest_biz: number;
  interest_ops: number;
  interest_people: number;
  interest_create: number;
  duration_ms: number;
  grad_year: number | null;
  client_ts: string;
}

export function buildAnswerFingerprint(answers: Answers): string {
  const sortedKeys = Object.keys(answers).sort();
  const canonicalString = sortedKeys.map((k) => `${k}:${answers[k]}`).join('|');
  return fnv1a(canonicalString);
}

/**
 * Non-invasive sidecar tap called when Job Matcher finishes computing results.
 */
export function trackMatchingCompletion(params: {
  sessionId: string;
  answers: Answers;
  result: Result;
  durationMs: number;
}): void {
  const isBooth = isBoothMode();
  if (!canPlayAndIncrement(isBooth)) {
    return;
  }

  const playerId = getAnonymousPlayerId(isBooth);
  const fingerprint = buildAnswerFingerprint(params.answers);
  const eventId = `${params.sessionId}_${fingerprint}`;

  const { candidate, cards } = params.result;
  const interestEntries = Object.entries(candidate.interest) as [string, number][];
  interestEntries.sort((a, b) => b[1] - a[1]);
  const primaryTrack = interestEntries[0]?.[0] || 'Unknown';

  const bestCard = cards[0];

  const payload: JobMatcherOBTPayload = {
    event_id: eventId,
    player_id: playerId,
    session_id: params.sessionId,
    is_booth: isBooth,
    role_track: primaryTrack,
    experience_tier: String(candidate.stage ?? 'unknown'),
    education_level: String(candidate.level ?? 'unknown'),
    major_group: candidate.major || 'other',
    target_program: candidate.want || 'any',
    region: candidate.region || 'all',
    campus_origin: candidate.campus === 2 ? 'UGM' : 'Other',
    gpa_tier: candidate.gpa ?? null,
    score: bestCard ? Math.round(bestCard.confidence.value) : 0,
    top_booth_id: bestCard ? bestCard.booth : 'none',
    top_role_title: bestCard ? bestCard.role : 'none',
    interest_tech: candidate.interest.tech ?? 0,
    interest_data: candidate.interest.data ?? 0,
    interest_biz: candidate.interest.biz ?? 0,
    interest_ops: candidate.interest.ops ?? 0,
    interest_people: candidate.interest.people ?? 0,
    interest_create: candidate.interest.create ?? 0,
    duration_ms: Math.max(0, Math.round(params.durationMs)),
    grad_year: null,
    client_ts: new Date().toISOString(),
  };

  track('matching.completed', payload as unknown as Record<string, unknown>);
}
