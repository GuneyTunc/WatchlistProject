import { emailSchema, passwordSchema, usernameSchema } from '../src/features/auth/validation';
import { addDays, isValidWatchDate, localDate } from '../src/features/diary/dates';

describe('diary dates', () => {
  const today = new Date(2026, 9, 17); // 17 Oct 2026, local time

  it('formats local dates', () => {
    expect(localDate(today)).toBe('2026-10-17');
    expect(localDate(addDays(today, -17))).toBe('2026-09-30');
  });

  it('validates watch dates', () => {
    expect(isValidWatchDate('2026-10-17', today)).toBe(true);
    expect(isValidWatchDate('2024-02-29', today)).toBe(true);
    expect(isValidWatchDate('2026-10-18', today)).toBe(false); // future
    expect(isValidWatchDate('2023-02-29', today)).toBe(false); // not a leap year
    expect(isValidWatchDate('17.10.2026', today)).toBe(false);
  });
});

describe('auth validation', () => {
  it('matches the profiles.username constraint', () => {
    expect(usernameSchema.safeParse('guney_t').success).toBe(true);
    expect(usernameSchema.safeParse('Guney').data).toBe('guney');
    expect(usernameSchema.safeParse('ab').success).toBe(false);
    expect(usernameSchema.safeParse('güney').success).toBe(false);
  });

  it('checks email and password', () => {
    expect(emailSchema.safeParse('a@b.co').success).toBe(true);
    expect(emailSchema.safeParse('nope').success).toBe(false);
    expect(passwordSchema.safeParse('1234567').success).toBe(false);
  });
});
