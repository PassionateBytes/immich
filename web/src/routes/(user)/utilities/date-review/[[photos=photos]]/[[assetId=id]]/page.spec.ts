import { assetViewerManager } from '#lib/managers/asset-viewer-manager.svelte.ts';
import { eventManager } from '#lib/managers/event-manager.svelte.ts';
import { Route } from '#lib/route.ts';
import { factory } from '#test/unit/factories.ts';
import { test } from '#test/unit/fixtures.ts';
import { expect } from 'vitest';
import Page from './+page.svelte';
import { load } from './+page.ts';

const small = { localDateTime: '2024-06-12T10:00:00.000Z' };
const nextWeek = { suggestedDateTime: '2024-06-19T10:00:00.000Z' };

test('applying changes the preselected dates and shows the next batch', async ({
  data,
  router,
  render,
  settle,
  api,
  app,
}) => {
  const large = data.addDateMismatch({ originalFileName: 'large.jpg', timeZone: 'Europe/Amsterdam' });
  data.addDateMismatch({ originalFileName: 'small.jpg', ...small });
  data.addDateMismatch({ originalFileName: 'next.jpg', ...nextWeek });
  await router.goto(Route.dateReviewUtility());
  await render(Page, load);

  await expect.element(app.dateReview.card('large.jpg')).toHaveAttribute('aria-pressed', 'true');
  await expect.element(app.dateReview.card('small.jpg')).toHaveAttribute('aria-pressed', 'false');

  await app.dateReview.changeButton.click();
  await settle();

  expect(api.resolveDateMismatches).toHaveBeenCalledWith({
    body: { assets: [{ id: large.id, dateTimeOriginal: '2024-06-11T10:00:00.000+02:00' }] },
  });
  await expect.element(app.dateReview.position(2, 2)).toBeVisible();
  await expect.element(app.dateReview.card('next.jpg')).toBeVisible();
});

test('undo restores the previous dates', async ({ data, router, render, settle, api, app }) => {
  const item = data.addDateMismatch({ originalFileName: 'a.jpg' });
  await router.goto(Route.dateReviewUtility());
  await render(Page, load);

  await app.dateReview.changeButton.click();
  await settle();
  await expect.element(app.dateReview.emptyMessage).toBeVisible();

  expect(api.resolveDateMismatches).toHaveBeenCalledWith({
    body: { assets: [{ id: item.id, dateTimeOriginal: '2024-06-11T10:00:00.000Z' }] },
  });

  await app.gallery.undoButton.click();
  await settle();

  expect(api.resolveDateMismatches).toHaveBeenCalledWith({
    body: { assets: [{ id: item.id, dateTimeOriginal: '2026-03-02T09:15:00.000Z' }] },
  });
  await expect.element(app.dateReview.card('a.jpg')).toBeVisible();
});

test('keeping everything moves on without changing dates', async ({ data, router, render, settle, api, app }) => {
  data.addDateMismatch({ originalFileName: 'a.jpg' });
  await router.goto(Route.dateReviewUtility());
  await render(Page, load);

  await app.dateReview.selectKeepAllButton.click();
  await app.dateReview.keepAllButton.click();
  await settle();

  expect(api.resolveDateMismatches).not.toHaveBeenCalled();
  await expect.element(app.dateReview.endMessage).toBeVisible();
});

test('a date that fails to change stays', async ({ data, router, render, settle, api, app }) => {
  const item = data.addDateMismatch({ originalFileName: 'a.jpg' });
  api.on({ resolveDateMismatches: () => ({ json: [{ id: item.id, success: false }] }) });
  await router.goto(Route.dateReviewUtility());
  await render(Page, load);

  await app.dateReview.changeButton.click();
  await settle();

  expect(api.resolveDateMismatches).toHaveBeenCalled();
  await expect.element(app.dateReview.card('a.jpg')).toBeVisible();
});

test('change all includes other batches and items set to keep', async ({ data, router, render, settle, api, app }) => {
  const items = [
    data.addDateMismatch({ originalFileName: 'small.jpg', ...small }),
    data.addDateMismatch({ originalFileName: 'next.jpg', ...nextWeek }),
  ];
  await router.goto(Route.dateReviewUtility());
  await render(Page, load);

  await app.dateReview.changeAllButton.click();
  await app.dialogButton('change_count').click();
  await settle();

  expect(api.resolveDateMismatches).toHaveBeenCalledWith({
    body: { assets: items.map(({ id }) => expect.objectContaining({ id })) },
  });
  await expect.element(app.dateReview.emptyMessage).toBeVisible();
});

test('changing the batch size keeps the current item in view', async ({ data, router, render, settle, app }) => {
  data.addDateMismatch({ originalFileName: 'a.jpg' });
  data.addDateMismatch({ originalFileName: 'next.jpg', ...nextWeek });
  data.addDateMismatch({ originalFileName: 'later.jpg', suggestedDateTime: '2024-08-01T10:00:00.000Z' });
  await router.goto(Route.dateReviewUtility({ index: 1 }));
  await render(Page, load);
  await expect.element(app.dateReview.position(2, 3)).toBeVisible();

  await app.dateReview.batchSize('month').click();
  await settle();

  await expect.element(app.dateReview.position(1, 2)).toBeVisible();
  await expect.element(app.dateReview.card('a.jpg')).toBeVisible();
  await expect.element(app.dateReview.card('next.jpg')).toBeVisible();
});

test('only an update of the viewed asset reloads the list', async ({ data, router, render, settle, api }) => {
  const [viewed, other] = [factory.asset(), factory.asset()];
  data.addDateMismatch({ id: viewed.id });
  data.addDateMismatch({ id: other.id });
  await router.goto(Route.dateReviewUtility());
  await render(Page, load);
  const initial = api.getDateMismatches.calls.length;

  assetViewerManager.setAsset(viewed);
  eventManager.emit('AssetUpdate', other);
  await settle();
  expect(api.getDateMismatches.calls).toHaveLength(initial);

  eventManager.emit('AssetUpdate', viewed);
  await settle();
  expect(api.getDateMismatches.calls).toHaveLength(initial + 1);
});
