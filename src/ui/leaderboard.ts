import { LEVELS } from '../config/game.ts';

export interface LeaderboardEntry {
  initials: string;
  score: number;
  achievedAt?: number;
  level?: number;
}

export interface CookieStore {
  read(): string | undefined;
  write(value: string): boolean;
  clear(): boolean;
}

export const LEADERBOARD_COOKIE = 'turboVerseLiteLeaderboard';

export function normalizeInitials(value: string): string | undefined {
  const initials = value.trim().toUpperCase();
  return /^[A-Z0-9]{3}$/.test(initials) ? initials : undefined;
}

export function parseLeaderboard(
  value: string,
): LeaderboardEntry[] | undefined {
  try {
    const data: unknown = JSON.parse(value);
    if (
      !data ||
      typeof data !== 'object' ||
      !('v' in data) ||
      data.v !== 1 ||
      !('entries' in data) ||
      !Array.isArray(data.entries)
    )
      return undefined;
    const entries: LeaderboardEntry[] = [];
    for (const entry of data.entries) {
      if (
        !entry ||
        typeof entry !== 'object' ||
        !('initials' in entry) ||
        !('score' in entry)
      )
        return undefined;
      const initials =
        typeof entry.initials === 'string'
          ? normalizeInitials(entry.initials)
          : undefined;
      if (
        !initials ||
        typeof entry.score !== 'number' ||
        !Number.isInteger(entry.score) ||
        entry.score < 0 ||
        entry.score > 999999999
      )
        return undefined;
      const achievedAt =
        'achievedAt' in entry &&
        typeof entry.achievedAt === 'number' &&
        Number.isFinite(entry.achievedAt) &&
        entry.achievedAt >= 0 &&
        entry.achievedAt <= 8640000000000000
          ? entry.achievedAt
          : undefined;
      const level =
        'level' in entry &&
        typeof entry.level === 'number' &&
        Number.isInteger(entry.level) &&
        entry.level >= 1 &&
        entry.level <= LEVELS.length
          ? entry.level
          : undefined;
      entries.push({
        initials,
        score: entry.score,
        ...(achievedAt === undefined ? {} : { achievedAt }),
        ...(level === undefined ? {} : { level }),
      });
    }
    return entries.sort((a, b) => b.score - a.score).slice(0, 10);
  } catch {
    return undefined;
  }
}

export function serializeLeaderboard(entries: LeaderboardEntry[]): string {
  return JSON.stringify({ v: 1, entries: entries.slice(0, 10) });
}

export function qualifies(entries: LeaderboardEntry[], score: number): boolean {
  return (
    Number.isInteger(score) &&
    score > 0 &&
    (entries.length < 10 || score > (entries[9]?.score ?? 0))
  );
}

export function addLeaderboardEntry(
  entries: LeaderboardEntry[],
  initials: string,
  score: number,
  achievedAt = Date.now(),
  level?: number,
): LeaderboardEntry[] {
  const normalized = normalizeInitials(initials);
  if (!normalized || !qualifies(entries, score)) return entries;
  if (
    entries.some(
      (entry) => entry.initials === normalized && entry.score === score,
    )
  )
    return entries;
  const validLevel =
    level !== undefined &&
    Number.isInteger(level) &&
    level >= 1 &&
    level <= LEVELS.length
      ? level
      : undefined;
  return [
    ...entries,
    {
      initials: normalized,
      score,
      achievedAt,
      ...(validLevel === undefined ? {} : { level: validLevel }),
    },
  ]
    .sort((a, b) => b.score - a.score)
    .slice(0, 10);
}

export class Leaderboard {
  consent: 'unknown' | 'allowed' | 'denied' = 'unknown';
  entries: LeaderboardEntry[] = [];
  message = '';
  private readonly cookies: CookieStore;

  constructor(cookies: CookieStore) {
    this.cookies = cookies;
  }

  load(): void {
    try {
      const value = this.cookies.read();
      if (value === undefined) return;
      const entries = parseLeaderboard(value);
      if (!entries) {
        this.message =
          'The saved leaderboard cookie could not be read. Allow cookies to start fresh.';
        return;
      }
      this.entries = entries;
      this.consent = 'allowed';
    } catch {
      this.message = 'Cookie access is unavailable in this browser.';
    }
  }

  allow(): boolean {
    try {
      if (!this.cookies.write(serializeLeaderboard(this.entries))) {
        this.message = 'Cookies are blocked. The leaderboard cannot be saved.';
        return false;
      }
      this.consent = 'allowed';
      this.message =
        'Leaderboard cookie enabled. Only initials, scores, levels, and date/time are stored.';
      return true;
    } catch {
      this.message = 'Cookie access is unavailable in this browser.';
      return false;
    }
  }

  deny(): void {
    let failed = false;
    try {
      if (this.cookies.read() !== undefined) failed = !this.cookies.clear();
    } catch {
      failed = true;
    }
    this.consent = 'denied';
    this.entries = [];
    this.message = failed
      ? 'Cookie access is unavailable; clear it in browser settings.'
      : 'Leaderboard disabled. No cookie is stored.';
  }

  save(
    initials: string,
    score: number,
    achievedAt = Date.now(),
    level?: number,
  ): boolean {
    if (this.consent !== 'allowed') {
      this.message = 'Allow the leaderboard cookie before saving a score.';
      return false;
    }
    if (!normalizeInitials(initials)) {
      this.message = 'Enter exactly 3 letters or numbers (A–Z, 0–9).';
      return false;
    }
    if (!qualifies(this.entries, score)) {
      this.message = 'This score is outside the current top 10.';
      return false;
    }
    const entries = addLeaderboardEntry(
      this.entries,
      initials,
      score,
      achievedAt,
      level,
    );
    try {
      if (!this.cookies.write(serializeLeaderboard(entries))) {
        this.message = 'Cookies are blocked. The score was not saved.';
        return false;
      }
      this.entries = entries;
      this.message = 'Saved to this browser’s leaderboard cookie.';
      return true;
    } catch {
      this.message = 'Cookie access is unavailable. The score was not saved.';
      return false;
    }
  }
}

export function browserCookieStore(name = LEADERBOARD_COOKIE): CookieStore {
  const read = (): string | undefined => {
    const prefix = `${name}=`;
    const cookie = document.cookie
      .split(';')
      .map((part) => part.trim())
      .find((part) => part.startsWith(prefix));
    return cookie ? decodeURIComponent(cookie.slice(prefix.length)) : undefined;
  };
  const options = `Path=/; SameSite=Lax${location.protocol === 'https:' ? '; Secure' : ''}`;
  return {
    read,
    write(value) {
      document.cookie = `${name}=${encodeURIComponent(value)}; Max-Age=31536000; ${options}`;
      return read() === value;
    },
    clear() {
      document.cookie = `${name}=; Max-Age=0; ${options}`;
      return read() === undefined;
    },
  };
}
