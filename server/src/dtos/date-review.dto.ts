import { createZodDto } from '@immich/nestjs-standard-schema/zod';
import { IANAZone } from 'luxon';
import z from 'zod';
import { isoDatetimeToDate } from 'src/validation.js';

const DateReviewResolveItemSchema = z
  .object({
    id: z.uuidv4().describe('Asset ID'),
    dateTimeOriginal: z.iso.datetime({ offset: true }).describe('New date and time, including the UTC offset'),
  })
  .meta({ id: 'DateReviewResolveItemDto' });

const isLocale = (value: string) => {
  try {
    return Intl.getCanonicalLocales(value).length === 1;
  } catch {
    return false;
  }
};

export class DateReviewSearchDto extends createZodDto({
  timeZone: z
    .string()
    .refine((value) => IANAZone.isValidZone(value), 'Invalid time zone')
    .optional()
    .describe('Time zone (IANA) for UTC filenames of assets without a time zone'),
  locale: z
    .string()
    .refine((value) => isLocale(value), 'Invalid locale')
    .optional()
    .describe('Locale (BCP 47) that decides between day and month for ambiguous dates in filenames'),
}) {}

export class DateReviewResponseDto extends createZodDto({
  id: z.uuidv4().describe('Asset ID'),
  originalFileName: z.string().describe('Original file name'),
  thumbhash: z.string().nullable().describe('Thumbhash for thumbnail generation (base64)'),
  timeZone: z.string().nullable().describe('Time zone of the asset'),
  localDateTime: isoDatetimeToDate.describe('Current local date and time, expressed as UTC'),
  suggestedDateTime: isoDatetimeToDate.describe('Local date and time from the filename, expressed as UTC'),
  matchStart: z.int().min(0).describe('Start of the date in the filename'),
  matchEnd: z.int().min(0).describe('End of the date in the filename (exclusive)'),
}) {}

export class DateReviewResolveDto extends createZodDto({
  assets: z.array(DateReviewResolveItemSchema).min(1).describe('Assets to update'),
}) {}
