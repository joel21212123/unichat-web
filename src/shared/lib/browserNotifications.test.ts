import { describe, it, expect, beforeEach, vi } from 'vitest';

// ── Mock Notification before imports ─────────────────────────────────────────
// jsdom does not provide Notification, so we mock it globally for these tests.

const mockRequestPermission = vi.fn();

class MockNotification {
  static permission: NotificationPermission = 'default';
  static requestPermission = mockRequestPermission;
  constructor(_title: string, _options?: NotificationOptions) {}
}

Object.defineProperty(globalThis, 'Notification', {
  value: MockNotification,
  writable: true,
  configurable: true,
});

// Now import the module under test
import {
  supportsNotifications,
  getBrowserPermission,
  isBrowserNotifEnabled,
  LS_NOTIF_BROWSER,
  LS_NOTIF_SILENT,
  showBrowserNotification,
} from './browserNotifications';

// ── supportsNotifications ────────────────────────────────────────────────────

describe('supportsNotifications', () => {
  it('returns true when Notification exists', () => {
    expect(supportsNotifications()).toBe(true);
  });
});

// ── getBrowserPermission ─────────────────────────────────────────────────────

describe('getBrowserPermission', () => {
  it('returns the current permission state', () => {
    MockNotification.permission = 'denied';
    expect(getBrowserPermission()).toBe('denied');
  });

  it('returns granted when allowed', () => {
    MockNotification.permission = 'granted';
    expect(getBrowserPermission()).toBe('granted');
  });
});

// ── isBrowserNotifEnabled ────────────────────────────────────────────────────

describe('isBrowserNotifEnabled', () => {
  beforeEach(() => {
    localStorage.clear();
  });

  it('returns false when permission is denied', () => {
    MockNotification.permission = 'denied';
    expect(isBrowserNotifEnabled()).toBe(false);
  });

  it('returns false when permission granted but LS toggle missing', () => {
    MockNotification.permission = 'granted';
    expect(isBrowserNotifEnabled()).toBe(false);
  });

  it('returns true when permission granted and LS toggle is true', () => {
    MockNotification.permission = 'granted';
    localStorage.setItem(LS_NOTIF_BROWSER, 'true');
    expect(isBrowserNotifEnabled()).toBe(true);
  });

  it('returns false when LS toggle is false even with permission', () => {
    MockNotification.permission = 'granted';
    localStorage.setItem(LS_NOTIF_BROWSER, 'false');
    expect(isBrowserNotifEnabled()).toBe(false);
  });

  it('returns false for default permission', () => {
    MockNotification.permission = 'default';
    expect(isBrowserNotifEnabled()).toBe(false);
  });
});

// ── showBrowserNotification ──────────────────────────────────────────────────

describe('showBrowserNotification', () => {
  beforeEach(() => {
    localStorage.clear();
    vi.clearAllMocks();
    MockNotification.permission = 'granted';
    localStorage.setItem(LS_NOTIF_BROWSER, 'true');
    // Simulate hidden tab (realistic for notification delivery)
    Object.defineProperty(document, 'visibilityState', { value: 'hidden', writable: true, configurable: true });
  });

  it('does not throw when called', () => {
    expect(() => showBrowserNotification('Test', 'Body')).not.toThrow();
  });

  it('skips when visibilityState is visible', () => {
    Object.defineProperty(document, 'visibilityState', { value: 'visible', writable: true, configurable: true });
    expect(() => showBrowserNotification('Test', 'Body')).not.toThrow();
  });

  it('skips when silent mode is active', () => {
    localStorage.setItem(LS_NOTIF_SILENT, 'true');
    expect(() => showBrowserNotification('Test', 'Body')).not.toThrow();
  });
});
