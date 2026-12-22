import { Route } from '#lib/route.ts';
import type { MockData } from '#test/common/data.ts';
import { factory } from '#test/common/factories.ts';
import { expect, test } from '#test/medium/fixtures.ts';

const setup = (data: MockData) => {
  const assets = [factory.asset(), factory.asset()];
  data.addAssets(assets);
  const names = ['first.jpg', 'second.jpg'];
  for (const [index, { id }] of assets.entries()) {
    data.addDateMismatch({ id, originalFileName: names[index] });
  }
  return { assets, names };
};

test('arrow keys move between the assets of a batch', async ({ page, data, app }) => {
  const { assets, names } = setup(data);
  await page.goto(Route.dateReviewUtility());

  await app.dateReview.viewButton(names[0]).click();
  await app.viewer.waitForAsset(assets[0]);

  await page.keyboard.press('ArrowRight');
  await app.viewer.waitForAsset(assets[1]);
  await page.keyboard.press('ArrowLeft');
  await app.viewer.waitForAsset(assets[0]);
});

test('closing the viewer returns to the batch', async ({ page, data, app }) => {
  const { assets, names } = setup(data);
  await page.goto(Route.dateReviewUtility());

  await app.dateReview.viewButton(names[1]).click();
  await app.viewer.waitForAsset(assets[1]);
  await app.viewer.backButton.click();

  await expect(app.dateReview.cards).toHaveCount(2);
  await expect(app.viewer.root).toBeHidden();
});
