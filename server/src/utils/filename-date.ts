export type FilenameDate = {
  value: Date;
  hasTime: boolean;
  isUtc: boolean;
  start: number;
  end: number;
};

export type FilenameDateDetector = (name: string) => FilenameDate | undefined;

const DAY_IN_MS = 24 * 60 * 60 * 1000;

const UNDATED_NAME =
  /[\da-f]{8}-[\da-f]{4}-[\da-f]{4}-[\da-f]{4}-[\da-f]{12}|(?<![\da-z])(?=\d*[a-f])[\da-f]{16,}(?![\da-z])/i;
const UTC_NAME = /^PXL_/i;
const EPOCH = /^(?:FB_IMG_|mmexport|IMG_|VID_)?(?<epoch>1\d{12})(?!\d)/d;
const COMPACT =
  /(?<!\d)(?<year>(?:19|20)\d{2})(?<month>\d{2})(?<day>\d{2})(?:[-_ T.]?(?<hour>\d{2})(?<minute>\d{2})(?<second>\d{2})(?:\d{3})?)?(?!\d)/g;

const TIME = String.raw`(?:(?:[-_ T.,]+|\s*(?:at|um)\s*)(?<hour>\d{1,2})(?<separator>[-_.:h ]?)(?<minute>\d{2})(?:\k<separator>|m)(?<second>\d{2})(?!\d{1,2}(?!\d))(?:\s*(?<meridiem>[ap])\.?m\b)?)?`;
const YEAR_FIRST = new RegExp(
  String.raw`(?<!\d)(?<year>(?:19|20)\d{2})(?<delimiter>[-_. ])(?<month>\d{2})\k<delimiter>(?<day>\d{2})(?!\d)${TIME}`,
  'gi',
);
const DAY_FIRST = new RegExp(
  String.raw`(?<!\d)(?<day>\d{2})(?<delimiter>[-_.])(?<month>\d{2})\k<delimiter>(?<year>(?:19|20)\d{2})(?!\d)${TIME}`,
  'gi',
);

const getTime = ({ hour, minute, second, meridiem }: Record<string, string | undefined>) => {
  if (hour === undefined) {
    return;
  }

  let hours = Number(hour);
  if (meridiem && hours >= 1 && hours <= 12) {
    hours = (hours % 12) + (meridiem.toLowerCase() === 'p' ? 12 : 0);
  }

  const time = { hours, minutes: Number(minute), seconds: Number(second) };
  return time.hours < 24 && time.minutes < 60 && time.seconds < 60 ? time : undefined;
};

const fromMatch = (match: RegExpExecArray, isUtc: boolean): FilenameDate | undefined => {
  const groups = match.groups!;
  const month = Number(groups.month) - 1;
  const day = Number(groups.day);
  const time = getTime(groups);
  const { hours, minutes, seconds } = time ?? { hours: 12, minutes: 0, seconds: 0 };
  const value = new Date(Date.UTC(Number(groups.year), month, day, hours, minutes, seconds));
  if (value.getUTCMonth() !== month || value.getUTCDate() !== day) {
    return;
  }

  return {
    value,
    hasTime: !!time,
    isUtc: isUtc && !!time,
    start: match.index,
    end: match.index + match[0].length,
  };
};

const fromPattern =
  (pattern: RegExp): FilenameDateDetector =>
  (name) => {
    const isUtc = UTC_NAME.test(name);
    let fallback: FilenameDate | undefined;
    for (const match of name.matchAll(pattern)) {
      const date = fromMatch(match, isUtc);
      if (date?.hasTime) {
        return date;
      }
      fallback ??= date;
    }
    return fallback;
  };

const fromEpoch: FilenameDateDetector = (name) => {
  const match = EPOCH.exec(name);
  if (!match) {
    return;
  }

  const [start, end] = match.indices!.groups!.epoch;
  return { value: new Date(Number(match.groups!.epoch)), hasTime: true, isUtc: true, start, end };
};

export const filenameDateDetectors: FilenameDateDetector[] = [
  fromEpoch,
  fromPattern(COMPACT),
  fromPattern(YEAR_FIRST),
  fromPattern(DAY_FIRST),
];

export const getFilenameDate = (filename: string, now = new Date()): FilenameDate | undefined => {
  const name = filename.replace(/\.[a-z][\da-z]{1,4}$/i, '');
  if (UNDATED_NAME.test(name)) {
    return;
  }

  const latest = now.getTime() + DAY_IN_MS;
  let fallback: FilenameDate | undefined;
  for (const detect of filenameDateDetectors) {
    const date = detect(name);
    if (!date || date.value.getTime() > latest) {
      continue;
    }
    if (date.hasTime) {
      return date;
    }
    fallback ??= date;
  }
  return fallback;
};
