import {
  getDateDifference,
  getDateParts,
  getDateReviewGroupTitle,
  groupDateReviewItems,
  matchesDateReviewRule,
  toLocalDateTime,
  withTimeZone,
  type DateReviewItem,
} from '#lib/utils/date-review-utils.ts';
import { Settings } from 'luxon';

const item = (id: string, suggestedDateTime: string) =>
  ({ id, suggestedDateTime, localDateTime: '2026-03-02T09:15:00.000Z' }) as DateReviewItem;

const start = '2024-01-01T00:00:00.000Z';
const after = (days: number) => new Date(Date.parse(start) + days * 24 * 60 * 60 * 1000).toISOString();

describe('getDateDifference', () => {
  it.each([
    [5 / 1440, 'minute', 5],
    [59.7 / 1440, 'hour', 1],
    [3 / 24, 'hour', 3],
    [23.8 / 24, 'day', 1],
    [1, 'day', 1],
    [6.8, 'week', 1],
    [7, 'week', 1],
    [31, 'month', 1],
    [360, 'year', 1],
    [730, 'year', 2],
  ])('should describe %s days', (days, unit, count) => {
    expect(getDateDifference(start, after(days))).toEqual({ unit, count });
    expect(getDateDifference(after(days), start)).toEqual({ unit, count });
  });
});

describe('matchesDateReviewRule', () => {
  it('should include the limit in both directions', () => {
    expect(matchesDateReviewRule('week_or_more', start, after(7))).toBe(true);
    expect(matchesDateReviewRule('week_or_less', start, after(7))).toBe(true);
    expect(matchesDateReviewRule('week_or_more', start, after(6))).toBe(false);
    expect(matchesDateReviewRule('week_or_less', start, after(8))).toBe(false);
  });

  it('should support any and none', () => {
    expect(matchesDateReviewRule('any', start, after(1))).toBe(true);
    expect(matchesDateReviewRule('none', start, after(1000))).toBe(false);
  });
});

describe('groupDateReviewItems', () => {
  const items = [
    item('1', '2024-06-11T12:00:00.000Z'),
    item('2', '2024-06-11T23:59:00.000Z'),
    item('3', '2024-06-12T00:00:00.000Z'),
    item('4', '2024-07-03T12:00:00.000Z'),
    item('5', '2025-01-18T12:00:00.000Z'),
  ];
  const getIds = (size: Parameters<typeof groupDateReviewItems>[1]) =>
    groupDateReviewItems(items, size).map(({ items }) => items.map(({ id }) => id).join(','));

  it('should group by the suggested date', () => {
    expect(getIds('day')).toEqual(['1,2', '3', '4', '5']);
    expect(getIds('week')).toEqual(['1,2,3', '4', '5']);
    expect(getIds('month')).toEqual(['1,2,3', '4', '5']);
    expect(getIds('year')).toEqual(['1,2,3,4', '5']);
  });

  it('should return no groups without items', () => {
    expect(groupDateReviewItems([], 'week')).toEqual([]);
  });
});

describe('getDateReviewGroupTitle', () => {
  afterEach(() => {
    Settings.defaultZone = 'system';
  });

  it.each(['America/New_York', 'UTC', 'Europe/Amsterdam'])('should show the whole week in %s', (timeZone) => {
    Settings.defaultZone = timeZone;
    expect(getDateReviewGroupTitle('2022-05-09', 'week')).toBe('May 9 – 15, 2022');
  });
});

describe('getDateParts', () => {
  it('should mark only the parts that differ', () => {
    const parts = getDateParts('2024-06-11T10:00:00.000Z', '2026-06-11T10:00:00.000Z', 'de-DE');
    expect(parts.filter(({ isDifferent }) => isDifferent)).toEqual([{ value: '2024', isDifferent: true }]);
    expect(parts.map(({ value }) => value).join('')).toBe('11.06.2024, 10:00');
  });
});

describe('time zones', () => {
  it('should keep the local time in the given time zone', () => {
    const date = withTimeZone('2024-06-11T10:00:00.000Z', 'Europe/Amsterdam').toISO()!;
    expect(date).toBe('2024-06-11T10:00:00.000+02:00');
    expect(toLocalDateTime(date)).toBe('2024-06-11T10:00:00.000Z');
  });
});
