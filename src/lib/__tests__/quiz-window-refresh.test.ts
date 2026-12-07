import { describe, expect, it } from 'vitest';
import { createDefaultQuizSettings, refreshExpiredDemoQuizWindow } from '@/lib/seed';

const DAY = 24 * 60 * 60 * 1000;

describe('refreshExpiredDemoQuizWindow (demo pitch deployments)', () => {
  const seededAt = Date.parse('2026-11-22T10:00:00.000Z');
  const later = seededAt + 40 * DAY; // well past the seeded close time

  it('re-opens an expired default window, keeping the original start', () => {
    const settings = createDefaultQuizSettings(seededAt);
    const refreshed = refreshExpiredDemoQuizWindow(settings, [], later);
    expect(refreshed).not.toBeNull();
    expect(refreshed!.windowStartsAt).toBe(settings.windowStartsAt);
    expect(Date.parse(refreshed!.windowEndsAt)).toBeGreaterThan(later + 29 * DAY);
  });

  it('leaves a still-open window untouched', () => {
    const settings = createDefaultQuizSettings(seededAt);
    expect(refreshExpiredDemoQuizWindow(settings, [], seededAt + DAY)).toBeNull();
  });

  it('respects an admin who deliberately closed the window', () => {
    const closedAt = seededAt + DAY;
    const settings = {
      ...createDefaultQuizSettings(seededAt),
      windowEndsAt: new Date(closedAt - 60_000).toISOString(),
    };
    const audit = [
      {
        action: 'quiz.settingsUpdate',
        createdAt: new Date(closedAt).toISOString(),
        after: { windowEndsAt: settings.windowEndsAt },
      },
    ];
    expect(refreshExpiredDemoQuizWindow(settings, audit, later)).toBeNull();
  });

  it('still re-opens a window an admin had set open that later lapsed', () => {
    const savedAt = seededAt + DAY;
    const settings = {
      ...createDefaultQuizSettings(seededAt),
      windowEndsAt: new Date(savedAt + 5 * DAY).toISOString(),
    };
    const audit = [
      {
        action: 'quiz.settingsUpdate',
        createdAt: new Date(savedAt).toISOString(),
        after: { windowEndsAt: settings.windowEndsAt },
      },
    ];
    expect(refreshExpiredDemoQuizWindow(settings, audit, later)).not.toBeNull();
  });
});
