import { Injectable } from '@nestjs/common';
import { DateTime } from 'luxon';
import { BulkIdErrorReason, BulkIdResponseDto } from 'src/dtos/asset-ids.response.dto.js';
import type { AuthDto } from 'src/dtos/auth.dto.js';
import type { DateReviewResolveDto, DateReviewResponseDto, DateReviewSearchDto } from 'src/dtos/date-review.dto.js';
import { JobName, Permission } from 'src/enum.js';
import { Resource } from 'src/resource-paths.js';
import { BaseService } from 'src/services/base.service.js';
import { hexOrBufferToBase64 } from 'src/utils/bytes.js';
import { updateLockedColumns } from 'src/utils/database.js';
import { asLocalTime, extractTimeZone } from 'src/utils/date.js';
import { getFilenameDate, isMonthFirst } from 'src/utils/filename-date.js';

const isSameDay = (a: Date, b: Date) =>
  a.getUTCFullYear() === b.getUTCFullYear() && a.getUTCMonth() === b.getUTCMonth() && a.getUTCDate() === b.getUTCDate();

const toLocalTime = (date: Date, timeZone: string) => {
  const local = DateTime.fromJSDate(date, { zone: timeZone });
  return local.isValid ? asLocalTime(local) : date;
};

@Injectable()
export class DateReviewService extends BaseService {
  async getMismatches(auth: AuthDto, dto: DateReviewSearchDto): Promise<DateReviewResponseDto[]> {
    const now = new Date();
    const preferMonthFirst = !!dto.locale && isMonthFirst(dto.locale);
    const mismatches: DateReviewResponseDto[] = [];

    for await (const asset of this.assetRepository.streamForDateReview(auth.user.id)) {
      const filenameDate = getFilenameDate(asset.originalFileName, now);
      if (!filenameDate) {
        continue;
      }

      const { values, isUtc, start, end } = filenameDate;
      const { id, originalFileName, thumbhash, timeZone, dateTimeOriginal, lockedProperties } = asset;

      const isPending = dateTimeOriginal && lockedProperties?.includes('dateTimeOriginal');
      const localDateTime = isPending ? toLocalTime(dateTimeOriginal, timeZone ?? 'UTC') : asset.localDateTime;
      const candidates = isUtc ? values.map((value) => toLocalTime(value, timeZone ?? dto.timeZone ?? 'UTC')) : values;
      if (candidates.some((candidate) => isSameDay(localDateTime, candidate))) {
        continue;
      }

      const suggestedDateTime = preferMonthFirst ? candidates.at(-1)! : candidates[0];

      mismatches.push({
        id,
        originalFileName,
        thumbhash: thumbhash ? hexOrBufferToBase64(thumbhash) : null,
        timeZone,
        localDateTime,
        suggestedDateTime,
        matchStart: start,
        matchEnd: end,
      });
    }

    return mismatches.sort((a, b) => a.suggestedDateTime.getTime() - b.suggestedDateTime.getTime());
  }

  async resolve(auth: AuthDto, dto: DateReviewResolveDto): Promise<BulkIdResponseDto[]> {
    const allowedIds = await this.checkAccess({
      auth,
      permission: Permission.AssetUpdate,
      ids: dto.assets.map(({ id }) => id),
    });

    const results: BulkIdResponseDto[] = [];
    const updatedIds: string[] = [];

    for (const { id, dateTimeOriginal } of dto.assets) {
      if (!allowedIds.has(id)) {
        results.push({ id, success: false, error: BulkIdErrorReason.NO_PERMISSION });
        continue;
      }

      try {
        await this.assetRepository.upsertExif({
          exif: updateLockedColumns({
            assetId: id,
            dateTimeOriginal,
            timeZone: extractTimeZone(dateTimeOriginal)?.name,
          }),
          lockedPropertiesBehavior: 'append',
        });
        updatedIds.push(id);
        results.push({ id, success: true });
      } catch (error: Error | any) {
        this.logger.error(`Error updating the date of asset ${id}: ${error}`, error?.stack);
        results.push({ id, success: false, error: BulkIdErrorReason.UNKNOWN });
      }
    }

    if (updatedIds.length > 0) {
      await this.jobRepository.queueAll(updatedIds.map((id) => ({ name: JobName.SidecarWrite, data: { id } })));
      this.resourceRepository.send({
        userIds: [auth.user.id],
        changed: [Resource.assets(), Resource.dateReview()],
      });
    }

    return results;
  }
}
