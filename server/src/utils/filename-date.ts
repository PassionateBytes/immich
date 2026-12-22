export type FilenameDate = {
  values: Date[];
  hasTime: boolean;
  isUtc: boolean;
  start: number;
  end: number;
};

export type FilenameDateDetector = (name: string) => FilenameDate | undefined;

type Groups = Record<string, string | undefined>;

const DAY_IN_MS = 24 * 60 * 60 * 1000;

const UNDATED_PART =
  /[\da-f]{8}-[\da-f]{4}-[\da-f]{4}-[\da-f]{4}-[\da-f]{12}|(?<![\da-z])(?=\d*[a-f])[\da-f]{16,}(?![\da-z])/gi;

const YEAR = String.raw`(?<year>(?:19|20)\d{2})`;
const JOINED_TIME = String.raw`(?:[-_ T.]?(?<hour>\d{2})(?<minute>\d{2})(?:(?<second>\d{2})(?:\d{3,4})?|(?<=T\d{4}))(?<utc>Z(?![a-z]))?)?(?!\d)`;
const TIME = String.raw`(?:(?:[-_ T.,]+|\s*(?:at|um)\s*)(?<hour>\d{2}|\d(?=[-_.:h ]))(?<separator>[-_.:h ]?)(?<minute>\d{2})(?:(?:\k<separator>|m)(?<second>\d{2})(?!\d{1,2}(?!\d))|(?<=[-_.:h]\d{2}|t\s*\d{4})(?!\d))(?:(?<utc>Z(?![a-z]))|\s*(?<meridiem>[ap])\.?m\b)?)?`;

const COMPACT_DATE = String.raw`(?<!\d)(?<date>${YEAR}(?<month>\d{2})(?<day>\d{2}))`;
const COMPACT = new RegExp(COMPACT_DATE + JOINED_TIME, 'g');
const COMPACT_SEPARATED_TIME = new RegExp(String.raw`${COMPACT_DATE}(?!\d)${TIME}`, 'gi');
const YEAR_FIRST = new RegExp(
  String.raw`(?<!\d)(?<date>${YEAR}(?<delimiter>[-_.: ])(?<month>\d{1,2})\k<delimiter>(?<day>\d{1,2}))(?!\d)${TIME}`,
  'gi',
);
const SHORT_YEAR =
  /^(?<date>(?<shortYear>\d{2})-(?<month>\d{2})-(?<day>\d{2})) (?<hour>\d{2})-(?<minute>\d{2})-(?<second>\d{2})(?= \d{4}$)/g;
const YEAR_LAST = new RegExp(
  String.raw`(?<!\d)(?<date>(?<dayOrMonth>\d{1,2})(?<delimiter>[-_.])(?<monthOrDay>\d{1,2})\k<delimiter>${YEAR})(?!\d)${TIME}`,
  'gi',
);
const COMPACT_YEAR_LAST = new RegExp(
  String.raw`(?<!\d)(?<date>(?<dayOrMonth>\d{2})(?<monthOrDay>\d{2})${YEAR})(?!\d)${TIME}`,
  'gi',
);

const PIXEL_NAME = /^PXL_/i;
const EPOCH = /^(?:FB_IMG_|mmexport|IMG_|VID_)?(?<epoch>1\d{12})(?!\d)/d;

const getTime = ({ hour, minute, second, meridiem }: Groups) => {
  if (hour === undefined) {
    return;
  }

  let hours = Number(hour);
  if (meridiem && hours >= 1 && hours <= 12) {
    hours = (hours % 12) + (meridiem.toLowerCase() === 'p' ? 12 : 0);
  }

  const time = { hours, minutes: Number(minute), seconds: Number(second ?? 0) };
  return time.hours < 24 && time.minutes < 60 && time.seconds < 60 ? time : undefined;
};

const getDays = ({ year, shortYear, month, day, dayOrMonth, monthOrDay, delimiter }: Groups) => {
  const candidates = dayOrMonth
    ? [
        { month: monthOrDay, day: dayOrMonth },
        { month: dayOrMonth, day: monthOrDay },
      ]
    : [{ month, day }];
  const hasSingleDigit = candidates[0].month?.length === 1 || candidates[0].day?.length === 1;
  if (hasSingleDigit && delimiter !== '-' && delimiter !== '.') {
    return [];
  }

  const days = candidates
    .map(({ month, day }) => ({ year: Number(year ?? `20${shortYear}`), month: Number(month) - 1, day: Number(day) }))
    .filter(({ year, month, day }) => {
      const date = new Date(Date.UTC(year, month, day));
      return date.getUTCMonth() === month && date.getUTCDate() === day;
    });

  return delimiter === '.' || dayOrMonth === monthOrDay ? days.slice(0, 1) : days;
};

const fromMatch = (match: RegExpExecArray): FilenameDate | undefined => {
  const groups: Groups = match.groups!;
  const days = getDays(groups);
  if (days.length === 0) {
    return;
  }

  const time = getTime(groups);
  const { hours, minutes, seconds } = time ?? { hours: 12, minutes: 0, seconds: 0 };
  return {
    values: days.map(({ year, month, day }) => new Date(Date.UTC(year, month, day, hours, minutes, seconds))),
    hasTime: !!time,
    isUtc: !!time && !!groups.utc,
    start: match.index,
    end: match.index + (time ? match[0] : groups.date!).length,
  };
};

const fromPatterns =
  (...patterns: RegExp[]): FilenameDateDetector =>
  (name) => {
    let fallback: FilenameDate | undefined;
    for (const pattern of patterns) {
      for (const match of name.matchAll(pattern)) {
        const date = fromMatch(match);
        if (date?.hasTime) {
          return date;
        }
        fallback ??= date;
      }
    }
    return fallback;
  };

const fromEpoch: FilenameDateDetector = (name) => {
  const match = EPOCH.exec(name);
  if (!match) {
    return;
  }

  const [start, end] = match.indices!.groups!.epoch;
  return { values: [new Date(Number(match.groups!.epoch))], hasTime: true, isUtc: true, start, end };
};

const fromCompact = fromPatterns(COMPACT, COMPACT_SEPARATED_TIME);

const fromPixel: FilenameDateDetector = (name) => {
  const date = PIXEL_NAME.test(name) ? fromCompact(name) : undefined;
  return date && { ...date, isUtc: date.hasTime };
};

const fromYearFirst = fromPatterns(YEAR_FIRST);
const fromShortYear = fromPatterns(SHORT_YEAR);
const fromYearLast = fromPatterns(YEAR_LAST);
const fromCompactYearLast = fromPatterns(COMPACT_YEAR_LAST);

export const filenameDateDetectors: FilenameDateDetector[] = [
  fromPixel,
  fromEpoch,
  fromCompact,
  fromYearFirst,
  fromShortYear,
  fromYearLast,
  fromCompactYearLast,
];

export const getFilenameDate = (filename: string, now = new Date()): FilenameDate | undefined => {
  const name = filename
    .replace(/\.[a-z][\da-z]{1,4}$/i, '')
    .replaceAll(UNDATED_PART, (part) => '#'.repeat(part.length));

  const latest = now.getTime() + DAY_IN_MS;
  let fallback: FilenameDate | undefined;
  for (const detect of filenameDateDetectors) {
    const date = detect(name);
    const values = date?.values.filter((value) => value.getTime() <= latest) ?? [];
    if (!date || values.length === 0) {
      continue;
    }
    if (date.hasTime) {
      return { ...date, values };
    }
    fallback ??= { ...date, values };
  }
  return fallback;
};

export const isMonthFirst = (locale: string) => {
  const parts = new Intl.DateTimeFormat(locale).formatToParts().map(({ type }) => type);
  return parts.indexOf('month') < parts.indexOf('day') && parts.indexOf('day') < parts.indexOf('year');
};
