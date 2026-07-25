const KEY = 'unichat.intro_seen';

export function hasSeenIntro(): boolean {
  try { return localStorage.getItem(KEY) === '1'; } catch { return false; }
}

export function markIntroSeen() {
  try { localStorage.setItem(KEY, '1'); } catch { /* storage bloqueado */ }
}

export function resetIntro() {
  try { localStorage.removeItem(KEY); } catch { /* noop */ }
}
