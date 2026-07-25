import '@testing-library/jest-dom/vitest';

// Polyfill crypto.subtle.digest for jsdom (used by sha256Hex in chat/service.ts)
// node:crypto is available at runtime in Vitest/Node but not in browser types.
// Dynamic require avoids TypeScript module resolution errors.
// eslint-disable-next-line @typescript-eslint/no-explicit-any
const nodeCrypto = (require as any)('node:crypto') as { webcrypto: Crypto };

const g = globalThis as Record<string, unknown>;
if (!g.crypto) {
  g.crypto = nodeCrypto.webcrypto;
} else if (!(globalThis.crypto as Crypto).subtle) {
  (globalThis.crypto as Record<string, unknown>).subtle = nodeCrypto.webcrypto.subtle;
}

// jsdom defaults
Object.defineProperty(window, 'location', {
  value: {
    ...window.location,
    origin: 'http://localhost:5173',
  },
  writable: true,
});
