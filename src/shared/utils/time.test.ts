import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { relativeTime, timeOfDay, dayLabel } from './time';

// ── relativeTime ─────────────────────────────────────────────────────────────

describe('relativeTime', () => {
  beforeEach(() => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date('2026-06-02T12:00:00Z'));
  });
  afterEach(() => {
    vi.useRealTimers();
  });

  it('returns "ahora" for < 5 seconds ago', () => {
    expect(relativeTime(new Date('2026-06-02T11:59:58Z'))).toBe('ahora');
  });
  it('returns seconds for < 60s', () => {
    expect(relativeTime(new Date(Date.now() - 30_000))).toBe('hace 30 s');
  });
  it('returns minutes for < 1h', () => {
    expect(relativeTime(new Date(Date.now() - 5 * 60_000))).toBe('hace 5 min');
  });
  it('returns hours for < 24h', () => {
    expect(relativeTime(new Date(Date.now() - 2 * 3_600_000))).toBe('hace 2 h');
  });
  it('returns "ayer" for 24-48h', () => {
    expect(relativeTime(new Date(Date.now() - 25 * 3_600_000))).toBe('ayer');
  });
  it('returns days count for < 7 days', () => {
    expect(relativeTime(new Date(Date.now() - 5 * 86_400_000))).toBe('5 d');
  });
  it('returns formatted date for > 7 days', () => {
    const d = new Date('2026-05-01T12:00:00Z');
    const result = relativeTime(d);
    // Verify it's not a relative time but a date string
    expect(result).not.toContain('hace');
    expect(result).not.toBe('ahora');
    expect(result).not.toBe('ayer');
    expect(result.length).toBeGreaterThan(2);
  });
  it('accepts ISO string input', () => {
    const d = new Date(Date.now() - 10_000);
    expect(relativeTime(d.toISOString())).toBe('hace 10 s');
  });
});

// ── timeOfDay ────────────────────────────────────────────────────────────────

describe('timeOfDay', () => {
  it('returns a time string containing hour+minute digits', () => {
    const result = timeOfDay(new Date('2026-06-02T14:30:00Z'));
    // The exact format depends on locale, but should contain the digits
    expect(result).toMatch(/\d/);
  });
  it('returns different output for different times', () => {
    const morning = timeOfDay('2026-06-02T09:15:00Z');
    const evening = timeOfDay('2026-06-02T22:45:00Z');
    expect(morning).not.toBe(evening);
  });
});

// ── dayLabel ─────────────────────────────────────────────────────────────────

describe('dayLabel', () => {
  beforeEach(() => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date('2026-06-02T12:00:00Z'));
  });
  afterEach(() => {
    vi.useRealTimers();
  });

  it('returns "Hoy" for today', () => {
    expect(dayLabel(new Date('2026-06-02T09:00:00Z'))).toBe('Hoy');
  });
  it('returns "Ayer" for yesterday', () => {
    expect(dayLabel(new Date('2026-06-01T09:00:00Z'))).toBe('Ayer');
  });
  it('returns a long date string for older dates', () => {
    const result = dayLabel(new Date('2026-05-25T09:00:00Z'));
    expect(result).not.toBe('Hoy');
    expect(result).not.toBe('Ayer');
    expect(result.length).toBeGreaterThan(5);
  });
});
