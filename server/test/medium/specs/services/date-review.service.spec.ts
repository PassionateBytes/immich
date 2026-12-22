import { Kysely } from 'kysely';
import { AssetVisibility } from 'src/enum.js';
import { AccessRepository } from 'src/repositories/access.repository.js';
import { AssetRepository } from 'src/repositories/asset.repository.js';
import { JobRepository } from 'src/repositories/job.repository.js';
import { LoggingRepository } from 'src/repositories/logging.repository.js';
import { ResourceRepository } from 'src/repositories/resource.repository.js';
import { DB } from 'src/schema/index.js';
import { DateReviewService } from 'src/services/date-review.service.js';
import { newMediumService } from 'test/medium.factory.js';
import { factory } from 'test/small.factory.js';
import { getKyselyDB } from 'test/utils.js';

let defaultDatabase: Kysely<DB>;

const setup = () => {
  const { sut, ctx } = newMediumService(DateReviewService, {
    database: defaultDatabase,
    real: [AccessRepository, AssetRepository],
    mock: [JobRepository, LoggingRepository, ResourceRepository],
  });
  ctx.getMock(JobRepository).queueAll.mockResolvedValue();
  return { sut, ctx };
};

const wrong = {
  originalFileName: 'IMG_20240611_184203.jpg',
  localDateTime: new Date('2026-03-02T09:14:00.000Z'),
};

beforeAll(async () => {
  defaultDatabase = await getKyselyDB();
});

describe(DateReviewService.name, () => {
  it('should only list owned, visible assets that are not trashed', async () => {
    const { sut, ctx } = setup();
    const { user } = await ctx.newUser();
    const { user: other } = await ctx.newUser();
    const assets = [
      { ownerId: user.id, visibility: AssetVisibility.Timeline },
      { ownerId: user.id, visibility: AssetVisibility.Archive },
      { ownerId: user.id, visibility: AssetVisibility.Hidden },
      { ownerId: user.id, visibility: AssetVisibility.Locked },
      { ownerId: user.id, deletedAt: new Date() },
      { ownerId: other.id },
    ];
    const ids: string[] = [];
    for (const dto of assets) {
      const { asset } = await ctx.newAsset({ ...wrong, ...dto });
      await ctx.newExif({ assetId: asset.id, dateTimeOriginal: wrong.localDateTime });
      ids.push(asset.id);
    }

    const result = await sut.getMismatches(factory.auth({ user: { id: user.id } }), {});
    expect(result.map(({ id }) => id).sort()).toEqual(ids.slice(0, 2).sort());
  });

  it('should not list an asset again after it was resolved', async () => {
    const { sut, ctx } = setup();
    const { user } = await ctx.newUser();
    const auth = factory.auth({ user: { id: user.id } });
    const { asset } = await ctx.newAsset({ ...wrong, ownerId: user.id });
    await ctx.newExif({ assetId: asset.id, dateTimeOriginal: wrong.localDateTime });
    await expect(sut.getMismatches(auth, {})).resolves.toHaveLength(1);

    await sut.resolve(auth, { assets: [{ id: asset.id, dateTimeOriginal: '2024-06-11T00:42:03.000+02:00' }] });

    await expect(sut.getMismatches(auth, {})).resolves.toEqual([]);
    const exif = await ctx.database
      .selectFrom('asset_exif')
      .select(['dateTimeOriginal', 'timeZone', 'lockedProperties'])
      .where('assetId', '=', asset.id)
      .executeTakeFirstOrThrow();
    expect(exif).toEqual({
      dateTimeOriginal: new Date('2024-06-10T22:42:03.000Z'),
      timeZone: 'UTC+2',
      lockedProperties: expect.arrayContaining(['dateTimeOriginal', 'timeZone']),
    });
  });

  it('should not update assets of other users', async () => {
    const { sut, ctx } = setup();
    const { user } = await ctx.newUser();
    const { user: other } = await ctx.newUser();
    const { asset } = await ctx.newAsset({ ...wrong, ownerId: other.id });
    await ctx.newExif({ assetId: asset.id, dateTimeOriginal: wrong.localDateTime });

    const [result] = await sut.resolve(factory.auth({ user: { id: user.id } }), {
      assets: [{ id: asset.id, dateTimeOriginal: '2024-06-11T00:42:03.000Z' }],
    });
    expect(result.success).toBe(false);
  });
});
