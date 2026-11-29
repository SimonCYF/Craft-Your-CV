import { describe, expect, it } from 'vitest';
import ms from './locales/ms';
import zh from './locales/zh';
import ta from './locales/ta';
import hi from './locales/hi';
import es from './locales/es';

const placeholders = (s: string) => (s.match(/\{[^}]+\}/g) ?? []).sort();

describe.each([
  ['ms', ms],
  ['zh', zh],
  ['ta', ta],
  ['hi', hi],
  ['es', es],
])('locale %s', (_id, dict) => {
  it('keeps the placeholders of every English key', () => {
    for (const [key, value] of Object.entries(dict)) {
      expect(placeholders(value), key).toEqual(placeholders(key));
    }
  });
});
