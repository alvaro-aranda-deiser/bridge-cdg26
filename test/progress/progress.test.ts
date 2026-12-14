import { describe, expect, it } from 'vitest';
import type { DiscColor } from '../../src/profile/services/domain/disc';
import type { Consultation } from '../../src/progress/services/domain/consultation';
import { buildProgress } from '../../src/progress/services/domain/progress';
import type { SuggestionType } from '../../src/coaching/services/domain/suggestion-type';

const NOW = new Date('2026-12-15T12:00:00Z');
const DAY = 24 * 60 * 60 * 1000;

let counter = 0;
function consult(
  daysAgo: number,
  suggestions: SuggestionType[],
  receiver?: string,
  color?: DiscColor,
): Consultation {
  counter += 1;
  return {
    id: `c${counter}`,
    authorAccountId: 'me',
    ...(receiver ? { receiverAccountId: receiver } : {}),
    ...(color ? { receiverColor: color } : {}),
    suggestions,
    createdAt: new Date(NOW.getTime() - daysAgo * DAY),
  };
}

describe('buildProgress', () => {
  it('is empty when there is nothing yet', () => {
    const progress = buildProgress([], NOW);

    expect(progress.totalRequests).toBe(0);
    expect(progress.suggestionsPerMessage).toBeNull();
    expect(progress.months).toHaveLength(6);
    expect(progress.months.every((month) => month.average === null)).toBe(true);
    expect(progress.types).toEqual([]);
    expect(progress.improved).toEqual([]);
    expect(progress.congratulation).toBeNull();
  });

  it('counts requests in total and in the last 30 days', () => {
    const progress = buildProgress([consult(1, []), consult(10, ['TONE']), consult(45, ['TONE'])], NOW);

    expect(progress.totalRequests).toBe(3);
    expect(progress.requestsLast30Days).toBe(2);
  });

  it('compares the average of the first five messages with the latest five once there are more than five', () => {
    const early = [20, 19, 18, 17, 16].map((days) => consult(days, ['TONE', 'LENGTH', 'DETAIL', 'STRUCTURE']));
    const late = [5, 4, 3, 2, 1].map((days) => consult(days, ['TONE']));

    const progress = buildProgress([...early, ...late], NOW);

    expect(progress.startingSuggestionsPerMessage).toBe(4);
    expect(progress.suggestionsPerMessage).toBe(1);
  });

  it('gives no starting figure while five or fewer messages exist', () => {
    const progress = buildProgress([consult(3, ['TONE']), consult(2, ['TONE', 'LENGTH'])], NOW);

    expect(progress.suggestionsPerMessage).toBe(1.5);
    expect(progress.startingSuggestionsPerMessage).toBeNull();
  });

  it('counts messages with no changes among the last twelve', () => {
    const items = Array.from({ length: 14 }, (_, index) => consult(index + 1, index < 9 ? [] : ['TONE']));

    const progress = buildProgress(items, NOW);

    expect(progress.noChanges).toEqual({ count: 9, of: 12 });
  });

  it('builds six calendar-month buckets, oldest first, with the average per message', () => {
    const progress = buildProgress(
      [consult(1, ['TONE', 'LENGTH']), consult(2, ['TONE']), consult(20, ['TONE', 'LENGTH', 'DETAIL', 'STRUCTURE'])],
      NOW,
    );

    expect(progress.months).toHaveLength(6);
    expect(progress.months.map((month) => month.start.toISOString().slice(0, 7))).toEqual([
      '2026-07',
      '2026-08',
      '2026-09',
      '2026-10',
      '2026-11',
      '2026-12',
    ]);
    expect(progress.months[5]).toMatchObject({ messages: 2, average: 1.5 });
    expect(progress.months[4]).toMatchObject({ messages: 1, average: 4 });
    expect(progress.months[0]).toMatchObject({ messages: 0, average: null });
  });

  it('ignores anything older than six months in the trend but not in the totals', () => {
    const progress = buildProgress([consult(200, ['TONE'])], NOW);

    expect(progress.totalRequests).toBe(1);
    expect(progress.months.every((month) => month.messages === 0)).toBe(true);
  });

  it('compares the first month with the last month per receiver colour', () => {
    const items = [
      consult(70, ['TONE', 'LENGTH', 'DETAIL', 'STRUCTURE'], 'a', 'C'),
      consult(68, ['TONE', 'LENGTH'], 'a', 'C'),
      consult(2, ['TONE'], 'a', 'C'),
      consult(1, [], 'b', 'D'),
    ];

    const progress = buildProgress(items, NOW);

    const c = progress.byColor.find((entry) => entry.color === 'C');
    expect(c).toMatchObject({ before: 3, after: 1 });
    const d = progress.byColor.find((entry) => entry.color === 'D');
    expect(d).toMatchObject({ before: null, after: 0 });
    expect(progress.byColor.find((entry) => entry.color === 'S')).toMatchObject({ before: null, after: null });
  });

  it('shows no first-month figure while the first month and the last overlap', () => {
    const progress = buildProgress([consult(10, ['TONE', 'LENGTH'], 'a', 'S'), consult(2, ['TONE'], 'a', 'S')], NOW);

    expect(progress.byColor.find((entry) => entry.color === 'S')).toMatchObject({ before: null, after: 1.5 });
  });

  it('lists where the author improved most: earlier half against later half, per receiver', () => {
    const items = [
      consult(30, ['TONE', 'LENGTH', 'DETAIL', 'STRUCTURE'], 'marta', 'S'),
      consult(20, ['TONE', 'LENGTH', 'DETAIL', 'STRUCTURE'], 'marta', 'S'),
      consult(2, [], 'marta', 'S'),
      consult(1, [], 'marta', 'S'),
      consult(9, ['TONE', 'LENGTH'], 'carlos', 'D'),
      consult(1, ['TONE'], 'carlos', 'D'),
      consult(5, ['TONE'], 'solo', 'I'),
      consult(8, ['TONE'], 'worse', 'I'),
      consult(2, ['TONE', 'LENGTH'], 'worse', 'I'),
    ];

    const { improved } = buildProgress(items, NOW);

    expect(improved.map((entry) => entry.receiverAccountId)).toEqual(['marta', 'carlos']);
    expect(improved[0]).toMatchObject({ before: 4, after: 0, color: 'S', consultations: 4 });
    expect(improved[1]).toMatchObject({ before: 2, after: 1, color: 'D', consultations: 2 });
  });

  it('keeps at most four people in the improvement list', () => {
    const items = ['a', 'b', 'c', 'd', 'e'].flatMap((id) => [
      consult(20, ['TONE', 'LENGTH'], id),
      consult(1, [], id),
    ]);

    expect(buildProgress(items, NOW).improved).toHaveLength(4);
  });

  it('shares out the suggestions by type, largest first, in whole percentages', () => {
    const progress = buildProgress(
      [consult(3, ['TONE', 'LENGTH']), consult(2, ['TONE']), consult(1, ['TONE', 'DETAIL'])],
      NOW,
    );

    expect(progress.types[0]).toEqual({ type: 'TONE', count: 3, percent: 60 });
    expect(progress.types.map((entry) => entry.type)).toEqual(['TONE', 'LENGTH', 'DETAIL']);
    expect(progress.types.reduce((sum, entry) => sum + entry.percent, 0)).toBeGreaterThanOrEqual(99);
  });

  it('congratulates after three messages in a row to one person with no changes', () => {
    const items = [consult(5, ['TONE'], 'marta', 'S'), consult(3, [], 'marta', 'S'), consult(2, [], 'marta', 'S'), consult(1, [], 'marta', 'S')];

    expect(buildProgress(items, NOW).congratulation).toEqual({ receiverAccountId: 'marta', color: 'S' });
  });

  it('does not congratulate when one of the last three needed changes, or with fewer than three', () => {
    expect(
      buildProgress([consult(3, [], 'marta'), consult(2, ['TONE'], 'marta'), consult(1, [], 'marta')], NOW).congratulation,
    ).toBeNull();
    expect(buildProgress([consult(2, [], 'marta'), consult(1, [], 'marta')], NOW).congratulation).toBeNull();
  });

  it('does not congratulate when the latest message went to someone else with changes', () => {
    const items = [consult(3, [], 'marta'), consult(2, [], 'marta'), consult(1, [], 'marta'), consult(0.5, ['TONE'], 'carlos')];

    expect(buildProgress(items, NOW).congratulation).toBeNull();
  });
});
