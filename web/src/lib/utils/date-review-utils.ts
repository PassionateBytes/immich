import { toZonedDateTime } from '#lib/modals/timezone-utils.ts';
import { getAlbumDateRange } from '#lib/utils/date-time.ts';
import { fromISODateTimeUTC } from '#lib/utils/timeline-util.ts';
import type { DateReviewResponseDto } from '@immich/sdk';
import { DateTime } from 'luxon';

export const dateReviewBatchSizes = ['day', 'week', 'month', 'year', 'all'] as const;
export type DateReviewBatchSize = (typeof dateReviewBatchSizes)[number];

export const dateReviewRules = [
  'day_or_less',
  'week_or_less',
  'month_or_less',
  'year_or_less',
  'day_or_more',
  'week_or_more',
  'month_or_more',
  'year_or_more',
  'any',
  'none',
] as const;
export type DateReviewRule = (typeof dateReviewRules)[number];

export type DateReviewItem = DateReviewResponseDto;
export type DateReviewGroup = { key: string; items: DateReviewItem[] };
export type DateDifferenceUnit = 'minute' | 'hour' | 'day' | 'week' | 'month' | 'year';
export type DatePart = { value: string; isDifferent: boolean };

const ruleDays = { day: 1, week: 7, month: 30, year: 365 };

const units: { unit: DateDifferenceUnit; days: number; max: number }[] = [
  { unit: 'minute', days: 1 / 1440, max: 60 },
  { unit: 'hour', days: 1 / 24, max: 24 },
  { unit: 'day', days: 1, max: 7 },
  { unit: 'week', days: 7, max: Infinity },
  { unit: 'month', days: 365.25 / 12, max: 12 },
  { unit: 'year', days: 365.25, max: Infinity },
];

const getDays = (a: string, b: string) => Math.abs(Date.parse(a) - Date.parse(b)) / (24 * 60 * 60 * 1000);

export const getDateDifference = (a: string, b: string) => {
  const days = getDays(a, b);
  let index = Math.max(
    units.findLastIndex((unit) => days >= unit.days),
    0,
  );
  let count = Math.round(days / units[index].days);
  if (count >= units[index].max) {
    index++;
    count = 1;
  }
  return { unit: units[index].unit, count };
};

export const matchesDateReviewRule = (rule: DateReviewRule, a: string, b: string) => {
  if (rule === 'any' || rule === 'none') {
    return rule === 'any';
  }

  const [unit, , bound] = rule.split('_') as [keyof typeof ruleDays, 'or', 'less' | 'more'];
  const days = getDays(a, b);
  return bound === 'more' ? days >= ruleDays[unit] : days <= ruleDays[unit];
};

const getGroupKey = (item: DateReviewItem, size: DateReviewBatchSize) => {
  if (size === 'all') {
    return size;
  }
  return fromISODateTimeUTC(item.suggestedDateTime).startOf(size, { useLocaleWeeks: true }).toISODate()!;
};

export const groupDateReviewItems = (items: DateReviewItem[], size: DateReviewBatchSize): DateReviewGroup[] => {
  const groups = new Map<string, DateReviewItem[]>();
  for (const item of items) {
    const key = getGroupKey(item, size);
    const group = groups.get(key);
    if (group) {
      group.push(item);
    } else {
      groups.set(key, [item]);
    }
  }
  return [...groups].map(([key, items]) => ({ key, items }));
};

export const getDateReviewGroupTitle = (key: string, size: Exclude<DateReviewBatchSize, 'all'>) => {
  const start = fromISODateTimeUTC(key);
  switch (size) {
    case 'day': {
      return start.toLocaleString(DateTime.DATE_HUGE);
    }
    case 'week': {
      return getAlbumDateRange(key, start.plus({ days: 6 }).toISODate()!);
    }
    case 'month': {
      return start.toLocaleString({ month: 'long', year: 'numeric' });
    }
    case 'year': {
      return start.toLocaleString({ year: 'numeric' });
    }
  }
};

export const getDateParts = (value: string, other: string, locale: string | undefined): DatePart[] => {
  const formatter = new Intl.DateTimeFormat(locale, {
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    timeZone: 'UTC',
  });
  const otherParts = new Map(formatter.formatToParts(new Date(other)).map(({ type, value }) => [type, value]));
  return formatter.formatToParts(new Date(value)).map(({ type, value }) => ({
    value,
    isDifferent: type !== 'literal' && otherParts.get(type) !== value,
  }));
};

export const withTimeZone = (localDateTime: string, timeZone: string | null) => {
  const date = fromISODateTimeUTC(localDateTime);
  return toZonedDateTime(date.toISO({ includeOffset: false }), timeZone ?? DateTime.local().zoneName);
};

export const toLocalDateTime = (dateTimeOriginal: string) =>
  DateTime.fromISO(dateTimeOriginal, { setZone: true }).setZone('UTC', { keepLocalTime: true }).toISO()!;
