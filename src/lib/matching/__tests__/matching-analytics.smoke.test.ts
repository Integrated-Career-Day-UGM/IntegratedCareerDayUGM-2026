import { describe, it, expect, beforeEach, vi } from 'vitest';
import { runMatching } from '../client';
import { trackMatchingCompletion } from '../../analytics/jobMatcherSidecar';
import * as analytics from '../../analytics';
import type { Answers } from '../types';

describe('Job Matcher Telemetry Smoke Test (Max 5 Runs Guard)', () => {
  beforeEach(() => {
    localStorage.clear();
    vi.restoreAllMocks();
  });

  const sampleProfiles: Answers[] = [
    { campus: 'ugm', level: 's1', stage: 'fresh', major: 'cs', want: 'intern', region: 'diy' },
    { campus: 'other', level: 's1', stage: 'student', major: 'data', want: 'intern', region: 'jabodetabek' },
    { campus: 'ugm', level: 's1', stage: 'exp2', major: 'biz', want: 'staff', region: 'jatim' },
    { campus: 'other', level: 'd4', stage: 'fresh', major: 'mech', want: 'trainee', region: 'lainnya' },
    { campus: 'ugm', level: 's1', stage: 'fresh', major: 'design', want: 'intern', region: 'diy' },
  ];

  it('runs at most 5 iterations and captures clean non-PII OBT telemetry events', async () => {
    expect(sampleProfiles.length).toBeLessThanOrEqual(5);

    const capturedEvents: Array<{ type: string; payload: Record<string, unknown> }> = [];
    vi.spyOn(analytics, 'track').mockImplementation((type, payload = {}) => {
      capturedEvents.push({ type, payload });
    });

    for (let i = 0; i < sampleProfiles.length; i++) {
      const answers = sampleProfiles[i];
      const result = await runMatching(answers);

      trackMatchingCompletion({
        sessionId: `test-session-${i + 1}`,
        answers,
        result,
        durationMs: 15000 + i * 2000,
      });
    }

    expect(capturedEvents).toHaveLength(5);

    capturedEvents.forEach((ev) => {
      expect(ev.type).toBe('matching.completed');
      expect(String(ev.payload.event_id)).toMatch(/test-session-\d+_[0-9a-f]{8}/);
      expect(Number(ev.payload.score)).toBeGreaterThanOrEqual(0);
      expect(Number(ev.payload.score)).toBeLessThanOrEqual(100);
      expect(ev.payload.is_booth).toBe(false);
      expect(ev.payload.name).toBeUndefined();
      expect(ev.payload.email).toBeUndefined();
      expect(ev.payload.phone).toBeUndefined();
    });

    expect(parseInt(localStorage.getItem('jf_play_count') || '0', 10)).toBe(5);
  });
});
