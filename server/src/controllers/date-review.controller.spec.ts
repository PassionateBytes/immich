import request from 'supertest';
import { DateReviewController } from 'src/controllers/date-review.controller.js';
import { DateReviewService } from 'src/services/date-review.service.js';
import { factory, newUuid } from 'test/small.factory.js';
import { ControllerContext, controllerSetup, mockBaseService } from 'test/utils.js';

describe(DateReviewController.name, () => {
  let ctx: ControllerContext;
  const service = mockBaseService(DateReviewService);

  beforeAll(async () => {
    ctx = await controllerSetup(DateReviewController, [{ provide: DateReviewService, useValue: service }]);
    return () => ctx.close();
  });

  beforeEach(() => {
    service.resetAllMocks();
    ctx.reset();
  });

  describe('GET /date-review', () => {
    it('should be an authenticated route', async () => {
      await request(ctx.getHttpServer()).get('/date-review');
      expect(ctx.authenticate).toHaveBeenCalled();
    });

    it('should reject an unknown time zone', async () => {
      const { status, body } = await request(ctx.getHttpServer()).get('/date-review').query({ timeZone: 'Mars/Base' });
      expect(status).toBe(400);
      expect(body).toEqual(factory.responses.validationError([{ path: ['timeZone'], message: 'Invalid time zone' }]));
    });

    it('should reject an invalid locale', async () => {
      const { status, body } = await request(ctx.getHttpServer()).get('/date-review').query({ locale: 'not_a_locale' });
      expect(status).toBe(400);
      expect(body).toEqual(factory.responses.validationError([{ path: ['locale'], message: 'Invalid locale' }]));
    });
  });

  describe('POST /date-review/resolve', () => {
    it('should be an authenticated route', async () => {
      await request(ctx.getHttpServer()).post('/date-review/resolve');
      expect(ctx.authenticate).toHaveBeenCalled();
    });

    it.each(['2024-06-11', '2024-06-11T18:42:03', 'yesterday'])('should reject the date %s', async (value) => {
      const { status } = await request(ctx.getHttpServer())
        .post('/date-review/resolve')
        .send({ assets: [{ id: newUuid(), dateTimeOriginal: value }] });
      expect(status).toBe(400);
      expect(service.resolve).not.toHaveBeenCalled();
    });

    it('should require at least one asset', async () => {
      const { status } = await request(ctx.getHttpServer()).post('/date-review/resolve').send({ assets: [] });
      expect(status).toBe(400);
    });

    it('should accept a date with an offset', async () => {
      const assets = [{ id: newUuid(), dateTimeOriginal: '2024-06-11T18:42:03.000+02:00' }];
      const { status } = await request(ctx.getHttpServer()).post('/date-review/resolve').send({ assets });
      expect(status).toBe(200);
      expect(service.resolve).toHaveBeenCalledWith(undefined, { assets });
    });
  });
});
