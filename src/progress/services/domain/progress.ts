import { SUGGESTION_TYPES, type SuggestionType } from '../../../coaching/services/domain/suggestion-type';
import { COLORS, type DiscColor } from '../../../profile/services/domain/disc';
import type { Consultation } from './consultation';

const DAY_MS = 24 * 60 * 60 * 1000;
const MONTHS = 6;
const MONTH_DAYS = 30;
const WINDOW = 5;
const NO_CHANGES_WINDOW = 12;
const CONGRATULATION_STREAK = 3;
const MAX_IMPROVED = 4;

export interface MonthBucket {
  /** First instant of the calendar month (UTC). Buckets run oldest to newest and the last one is the current month. */
  readonly start: Date;
  readonly messages: number;
  /** Suggestions per message; `null` when there were no messages. */
  readonly average: number | null;
}

export interface ColorComparison {
  readonly color: DiscColor;
  /** First month of use; `null` while it is not over or there was nothing for this colour. */
  readonly before: number | null;
  /** Last 30 days; `null` when there was nothing for this colour. */
  readonly after: number | null;
}

export interface ImprovedReceiver {
  readonly receiverAccountId: string;
  readonly color?: DiscColor;
  readonly before: number;
  readonly after: number;
  /** How many messages to this person went through the coach. */
  readonly consultations: number;
}

export interface TypeShare {
  readonly type: SuggestionType;
  readonly count: number;
  readonly percent: number;
}

export interface Congratulation {
  readonly receiverAccountId: string;
  readonly color?: DiscColor;
}

/** How much help the author needed, over time. It describes their messages, never who they are. */
export interface Progress {
  readonly totalRequests: number;
  readonly requestsLast30Days: number;
  readonly suggestionsPerMessage: number | null;
  readonly startingSuggestionsPerMessage: number | null;
  readonly noChanges: { readonly count: number; readonly of: number };
  readonly months: MonthBucket[];
  readonly byColor: ColorComparison[];
  readonly improved: ImprovedReceiver[];
  readonly types: TypeShare[];
  readonly congratulation: Congratulation | null;
}

function round1(value: number): number {
  return Math.round(value * 10) / 10;
}

function average(items: readonly Consultation[]): number | null {
  if (items.length === 0) return null;
  return round1(items.reduce((sum, item) => sum + item.suggestions.length, 0) / items.length);
}

function byTime(a: Consultation, b: Consultation): number {
  return a.createdAt.getTime() - b.createdAt.getTime();
}

function monthsOf(sorted: readonly Consultation[], now: Date): MonthBucket[] {
  return Array.from({ length: MONTHS }, (_, index) => {
    const start = Date.UTC(now.getUTCFullYear(), now.getUTCMonth() - (MONTHS - 1 - index), 1);
    const end = Date.UTC(now.getUTCFullYear(), now.getUTCMonth() - (MONTHS - 2 - index), 1);
    const inMonth = sorted.filter((item) => item.createdAt.getTime() >= start && item.createdAt.getTime() < end);
    return { start: new Date(start), messages: inMonth.length, average: average(inMonth) };
  });
}

function colorsOf(sorted: readonly Consultation[], now: Date): ColorComparison[] {
  const first = sorted[0];
  const firstMonthEnd = first ? first.createdAt.getTime() + MONTH_DAYS * DAY_MS : 0;
  const lastMonthStart = now.getTime() - MONTH_DAYS * DAY_MS;
  // The first month only says something once it is over and the last month no longer includes it.
  const comparable = first !== undefined && firstMonthEnd <= lastMonthStart;
  return COLORS.map((color) => {
    const own = sorted.filter((item) => item.receiverColor === color);
    const before = comparable
      ? average(own.filter((item) => item.createdAt.getTime() < firstMonthEnd))
      : null;
    const after = average(own.filter((item) => item.createdAt.getTime() > lastMonthStart));
    return { color, before, after };
  });
}

function improvedOf(sorted: readonly Consultation[]): ImprovedReceiver[] {
  const byReceiver = new Map<string, Consultation[]>();
  for (const item of sorted) {
    if (!item.receiverAccountId) continue;
    byReceiver.set(item.receiverAccountId, [...(byReceiver.get(item.receiverAccountId) ?? []), item]);
  }
  const improved: ImprovedReceiver[] = [];
  for (const [receiverAccountId, items] of byReceiver) {
    if (items.length < 2) continue;
    const half = Math.floor(items.length / 2);
    const before = average(items.slice(0, half));
    const after = average(items.slice(items.length - half));
    if (before === null || after === null || before <= after) continue;
    const color = [...items].reverse().find((item) => item.receiverColor)?.receiverColor;
    improved.push({ receiverAccountId, ...(color ? { color } : {}), before, after, consultations: items.length });
  }
  return improved.sort((a, b) => b.before - b.after - (a.before - a.after)).slice(0, MAX_IMPROVED);
}

function typesOf(sorted: readonly Consultation[]): TypeShare[] {
  const counts = new Map<SuggestionType, number>();
  for (const item of sorted) for (const type of item.suggestions) counts.set(type, (counts.get(type) ?? 0) + 1);
  const total = [...counts.values()].reduce((sum, count) => sum + count, 0);
  return SUGGESTION_TYPES.filter((type) => counts.has(type))
    .map((type) => ({ type, count: counts.get(type) ?? 0, percent: Math.round(((counts.get(type) ?? 0) / total) * 100) }))
    .sort((a, b) => b.count - a.count);
}

function congratulationOf(sorted: readonly Consultation[]): Congratulation | null {
  const latest = [...sorted].reverse().find((item) => item.receiverAccountId);
  if (!latest?.receiverAccountId) return null;
  const streak = sorted.filter((item) => item.receiverAccountId === latest.receiverAccountId).slice(-CONGRATULATION_STREAK);
  if (streak.length < CONGRATULATION_STREAK || streak.some((item) => item.suggestions.length > 0)) return null;
  const color = [...streak].reverse().find((item) => item.receiverColor)?.receiverColor;
  return { receiverAccountId: latest.receiverAccountId, ...(color ? { color } : {}) };
}

/** Pure: turns the author's consultations into the figures of "My progress". */
export function buildProgress(consultations: readonly Consultation[], now: Date): Progress {
  const sorted = [...consultations].sort(byTime);
  const lastMonthStart = now.getTime() - MONTH_DAYS * DAY_MS;
  const newest = sorted.slice(-NO_CHANGES_WINDOW);
  return {
    totalRequests: sorted.length,
    requestsLast30Days: sorted.filter((item) => item.createdAt.getTime() > lastMonthStart).length,
    suggestionsPerMessage: average(sorted.slice(-WINDOW)),
    startingSuggestionsPerMessage: sorted.length > WINDOW ? average(sorted.slice(0, WINDOW)) : null,
    noChanges: { count: newest.filter((item) => item.suggestions.length === 0).length, of: newest.length },
    months: monthsOf(sorted, now),
    byColor: colorsOf(sorted, now),
    improved: improvedOf(sorted),
    types: typesOf(sorted),
    congratulation: congratulationOf(sorted),
  };
}
