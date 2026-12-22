import { beforeEach, describe, expect, it } from 'vitest';
import { BulkIdErrorReason } from 'src/dtos/asset-ids.response.dto.js';
import type { DateReviewSearchDto } from 'src/dtos/date-review.dto.js';
import { JobName } from 'src/enum.js';
import { Resource } from 'src/resource-paths.js';
import { DateReviewService } from 'src/services/date-review.service.js';
import { AuthFactory } from 'test/factories/auth.factory.js';
import { newUuid } from 'test/small.factory.js';
import { ServiceMocks, expectResourceEvents, makeStream, newTestService } from 'test/utils.js';

const newRow = (originalFileName: string, localDateTime: string, dto = {}) => ({
  id: newUuid(),
  originalFileName,
  localDateTime: new Date(localDateTime),
  thumbhash: null,
  dateTimeOriginal: new Date(localDateTime),
  timeZone: null as string | null,
  lockedProperties: null,
  ...dto,
});

describe(DateReviewService.name, () => {
  let sut: DateReviewService;
  let mocks: ServiceMocks;
  const auth = AuthFactory.create();

  beforeEach(() => {
    ({ sut, mocks } = newTestService(DateReviewService));
  });

  const getMismatches = (rows: ReturnType<typeof newRow>[], dto: DateReviewSearchDto = {}) => {
    mocks.asset.streamForDateReview.mockReturnValue(makeStream(rows));
    return sut.getMismatches(auth, dto);
  };

  describe('getMismatches', () => {
    it('should return assets with a different day in the filename', async () => {
      const row = newRow('IMG_20240611_184203.jpg', '2026-03-02T09:14:00.000Z');
      await expect(getMismatches([row])).resolves.toEqual([
        {
          id: row.id,
          originalFileName: row.originalFileName,
          thumbhash: null,
          timeZone: null,
          localDateTime: row.localDateTime,
          suggestedDateTime: new Date('2024-06-11T18:42:03.000Z'),
          matchStart: 4,
          matchEnd: 19,
        },
      ]);
      expect(mocks.asset.streamForDateReview).toHaveBeenCalledWith(auth.user.id);
    });

    it('should ignore matching days and undated names', async () => {
      const rows = [
        newRow('IMG_20240611_184203.jpg', '2024-06-11T02:00:00.000Z'),
        newRow('DSC_4100.jpg', '2024-06-11T02:00:00.000Z'),
      ];
      await expect(getMismatches(rows)).resolves.toEqual([]);
    });

    it('should sort by the date in the filename', async () => {
      const rows = [
        newRow('IMG_20240611_184203.jpg', '2026-03-02T09:14:00.000Z'),
        newRow('IMG_20230611_184203.jpg', '2026-03-02T09:14:00.000Z'),
      ];
      const result = await getMismatches(rows);
      expect(result.map(({ id }) => id)).toEqual([rows[1].id, rows[0].id]);
    });

    it('should convert UTC names to the time zone of the asset', async () => {
      const row = newRow('PXL_20240611_222203123.jpg', '2024-06-12T00:22:03.000Z', { timeZone: 'Europe/Amsterdam' });
      await expect(getMismatches([row])).resolves.toEqual([]);
    });

    it('should convert UTC names to the requested time zone if the asset has none', async () => {
      const row = newRow('PXL_20240611_222203123.jpg', '2024-06-12T00:22:03.000Z');
      await expect(getMismatches([row], { timeZone: 'Europe/Amsterdam' })).resolves.toEqual([]);
      await expect(getMismatches([row])).resolves.toHaveLength(1);
    });

    it.each([
      ['en-US', '2024-06-11T12:00:00.000Z'],
      ['de-DE', '2024-11-06T12:00:00.000Z'],
      [undefined, '2024-11-06T12:00:00.000Z'],
    ])('should read an ambiguous date in the order of the locale %s', async (locale, expected) => {
      const row = newRow('06-11-2024.jpg', '2026-03-02T09:14:00.000Z');
      const [result] = await getMismatches([row], { locale });
      expect(result.suggestedDateTime).toEqual(new Date(expected));
    });

    it.each(['2024-06-11T09:14:00.000Z', '2024-11-06T09:14:00.000Z'])(
      'should ignore an ambiguous date if one reading matches %s',
      async (localDateTime) => {
        const row = newRow('06-11-2024.jpg', localDateTime);
        await expect(getMismatches([row], { locale: 'en-US' })).resolves.toEqual([]);
        await expect(getMismatches([row], { locale: 'de-DE' })).resolves.toEqual([]);
      },
    );

    it('should use the new date while the metadata is still being written', async () => {
      const row = newRow('IMG_20240611_004203.jpg', '2026-03-02T09:14:00.000Z', {
        dateTimeOriginal: new Date('2024-06-10T22:42:03.000Z'),
        timeZone: 'UTC+2',
        lockedProperties: ['dateTimeOriginal', 'timeZone'],
      });
      await expect(getMismatches([row])).resolves.toEqual([]);
    });
  });

  describe('resolve', () => {
    it('should set an individual date for each asset', async () => {
      const [id1, id2] = [newUuid(), newUuid()];
      mocks.access.asset.checkOwnerAccess.mockResolvedValue(new Set([id1, id2]));
      mocks.asset.upsertExif.mockResolvedValue();
      mocks.job.queueAll.mockResolvedValue();

      await expect(
        sut.resolve(auth, {
          assets: [
            { id: id1, dateTimeOriginal: '2024-06-11T18:42:03.000+02:00' },
            { id: id2, dateTimeOriginal: '2023-01-05T12:00:00.000Z' },
          ],
        }),
      ).resolves.toEqual([
        { id: id1, success: true },
        { id: id2, success: true },
      ]);

      expect(mocks.asset.upsertExif).toHaveBeenCalledWith({
        exif: {
          assetId: id1,
          dateTimeOriginal: '2024-06-11T18:42:03.000+02:00',
          timeZone: 'UTC+2',
          lockedProperties: ['dateTimeOriginal', 'timeZone'],
        },
        lockedPropertiesBehavior: 'append',
      });
      expect(mocks.asset.upsertExif).toHaveBeenCalledTimes(2);
      expect(mocks.job.queueAll).toHaveBeenCalledWith([
        { name: JobName.SidecarWrite, data: { id: id1 } },
        { name: JobName.SidecarWrite, data: { id: id2 } },
      ]);
      expectResourceEvents(mocks, {
        userIds: [auth.user.id],
        changed: [Resource.assets(), Resource.dateReview()],
      });
    });

    it('should report assets without access and still update the others', async () => {
      const [id1, id2] = [newUuid(), newUuid()];
      mocks.access.asset.checkOwnerAccess.mockResolvedValue(new Set([id2]));
      mocks.asset.upsertExif.mockResolvedValue();
      mocks.job.queueAll.mockResolvedValue();

      const dateTimeOriginal = '2024-06-11T18:42:03.000Z';
      await expect(sut.resolve(auth, { assets: [id1, id2].map((id) => ({ id, dateTimeOriginal })) })).resolves.toEqual([
        { id: id1, success: false, error: BulkIdErrorReason.NO_PERMISSION },
        { id: id2, success: true },
      ]);
      expect(mocks.asset.upsertExif).toHaveBeenCalledTimes(1);
    });

    it('should continue after a failed update', async () => {
      const [id1, id2] = [newUuid(), newUuid()];
      mocks.access.asset.checkOwnerAccess.mockResolvedValue(new Set([id1, id2]));
      mocks.asset.upsertExif.mockRejectedValueOnce(new Error('failed')).mockResolvedValue();
      mocks.job.queueAll.mockResolvedValue();

      const dateTimeOriginal = '2024-06-11T18:42:03.000Z';
      await expect(sut.resolve(auth, { assets: [id1, id2].map((id) => ({ id, dateTimeOriginal })) })).resolves.toEqual([
        { id: id1, success: false, error: BulkIdErrorReason.UNKNOWN },
        { id: id2, success: true },
      ]);
      expect(mocks.job.queueAll).toHaveBeenCalledWith([{ name: JobName.SidecarWrite, data: { id: id2 } }]);
    });

    it('should not queue jobs if nothing was updated', async () => {
      const id = newUuid();
      await sut.resolve(auth, { assets: [{ id, dateTimeOriginal: '2024-06-11T18:42:03.000Z' }] });
      expect(mocks.job.queueAll).not.toHaveBeenCalled();
      expect(mocks.resource.send).not.toHaveBeenCalled();
    });
  });
});
