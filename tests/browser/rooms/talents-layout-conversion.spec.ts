import { test, expect } from '@playwright/test';
import { newTalentTree } from '../../../shared/rooms/talents.types';
import { setup, navigate } from '../support/rooms.fixture';

for (const layout of ['classic', 'centered']) {
  test(`legacy ${layout} import becomes an editable free-position tree`, async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 1000 });
    const writes = await setup(page, 'dark', 'creator', false, { talents: true });
    await page.getByRole('button', { name: 'Room settings', exact: true }).click();
    await navigate(page, 'Talent Trees');
    const definition = newTalentTree('legacy'); definition.name = 'Imported legacy tree';
    const legacy = { ...definition, layout, options: { ...definition.options, startingNodes: 0, hubWidth: 160, hubHeight: 80, hubText: 'Old center' } };
    const choosing = page.waitForEvent('filechooser');
    await page.getByRole('button', { name: 'Import JSON file', exact: true }).click();
    await (await choosing).setFiles({ name: 'legacy.json', mimeType: 'application/json', buffer: Buffer.from(JSON.stringify(legacy)) });
    const preview = page.getByRole('dialog', { name: 'Review import', exact: true });
    await expect(preview).toBeVisible();
    await preview.getByRole('button', { name: 'Import tree', exact: true }).click();
    await expect(preview).toBeHidden();
    const saved = writes.findLast(write => write.action === 'talents' && write.payload.op === 'save').payload.tree;
    expect(saved.layout).toBe('free'); expect(saved.options).not.toHaveProperty('startingNodes');
    const card = page.locator('.talent-tree-card').filter({ has: page.getByRole('heading', { name: 'Imported legacy tree', exact: true }) });
    await card.getByRole('button', { name: 'Edit tree', exact: true }).click();
    const editor = page.getByRole('dialog', { name: 'Talent Tree Editor', exact: true });
    await expect(editor).toBeVisible();
    if (layout === 'centered') {
      const shape = editor.locator('[data-decoration-id="converted-hub"]');
      await expect(shape).toHaveCSS('width', '160px'); await expect(shape).toHaveCSS('height', '80px');
      await expect(shape).toContainText('Old center');
      await shape.getByRole('button', { name: 'Edit shape', exact: true }).focus();
      await expect(shape.locator('.talent-decorations__decoration-actions')).toHaveCSS('opacity', '1');
      await shape.getByRole('button', { name: 'Edit shape', exact: true }).click();
      const fields = page.getByRole('dialog', { name: 'Edit shape', exact: true });
      await fields.getByLabel('Shape text', { exact: true }).fill('Converted shape');
      await fields.getByRole('button', { name: 'Apply to tree', exact: true }).click();
      await editor.getByRole('button', { name: 'Save and close', exact: true }).click();
      expect(writes.findLast(write => write.action === 'talents' && write.payload.op === 'save').payload.tree.decorations[0].text).toBe('Converted shape');
    }
  });
}
