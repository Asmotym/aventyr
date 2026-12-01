import { test, expect } from '@playwright/test';
import { setup, navigate } from '../support/rooms.fixture';
import { newTalentTree } from '../../../shared/rooms/talents.types';

for (const width of [390, 1440]) {
  test(`add talent tree tile offers creation and both imports at ${width}px`, async ({ page }, info) => {
    await page.setViewportSize({ width, height: 1000 });
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await setup(page, 'dark', 'creator', false, { talents: true });
    await page.evaluate(() => Object.defineProperty(navigator, 'clipboard', { configurable: true, value: { readText: async () => { throw new Error('Denied'); } } }));
    await page.getByRole('button', { name: 'Room settings', exact: true }).click();
    await navigate(page, 'Talent Trees');
    const tile = page.locator('.room-talents-settings__talent-add-tile');
    await tile.scrollIntoViewIfNeeded();
    await expect(tile.getByRole('button', { name: 'Add Talent Tree', exact: true })).toBeVisible();
    await expect(tile.getByRole('button', { name: 'Import JSON file', exact: true })).toBeVisible();
    await expect(tile.getByRole('button', { name: 'Import from clipboard', exact: true })).toBeVisible();
    expect(await tile.evaluate(el => el.scrollWidth - el.clientWidth)).toBeLessThanOrEqual(1);
    await tile.screenshot({ path: info.outputPath('add-talent-tree.png'), animations: 'disabled' });
    const choosing = page.waitForEvent('filechooser');
    await tile.getByRole('button', { name: 'Import JSON file', exact: true }).click();
    const tree = newTalentTree('incoming'); tree.name = 'Imported tree';
    await (await choosing).setFiles({ name: 'tree.json', mimeType: 'application/json', buffer: Buffer.from(JSON.stringify(tree)) });
    const preview = page.getByRole('dialog', { name: 'Review import', exact: true });
    await expect(preview).toBeVisible();
    await expect(page.getByRole('dialog', { name: 'Talent Tree Editor', exact: true })).toHaveCount(0);
    await preview.getByRole('button', { name: 'Cancel', exact: true }).click();
    await tile.getByRole('button', { name: 'Import from clipboard', exact: true }).click();
    await expect(page.getByRole('dialog', { name: 'Import from clipboard', exact: true })).toBeVisible();
    await page.keyboard.press('Escape');
    await tile.getByRole('button', { name: 'Add Talent Tree', exact: true }).click();
    await expect(page.getByRole('dialog', { name: 'Talent Tree Editor', exact: true })).toBeVisible();
  });
}
