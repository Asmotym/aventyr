import { test, expect, type Locator, type Page } from '@playwright/test';
import sharp from 'sharp';
import { setup, navigate } from '../support/rooms.fixture';

async function pixelInside(page: Page, shape: Locator, xFraction: number, yFraction: number) {
  const box = (await shape.boundingBox())!;
  const clip = {
    x: Math.round(box.x + xFraction * box.width),
    y: Math.round(box.y + yFraction * box.height),
    width: 1,
    height: 1,
  };
  const pixel = await sharp(await page.screenshot({ clip })).removeAlpha().raw().toBuffer();
  return [...pixel];
}

test('talents layers order artwork, move members together and ungroup in place', async ({ page }) => {
  await page.setViewportSize({ width: 1920, height: 1080 });
  await page.emulateMedia({ reducedMotion: 'reduce' });
  const writes = await setup(page, 'dark', 'creator', false, { talents: true, talentLayers: true });
  await page.getByRole('button', { name: 'Room settings', exact: true }).click();
  await navigate(page, 'Talent Trees');
  const edit = page.getByRole('button', { name: 'Edit tree', exact: true });
  await edit.click();
  const editor = page.getByRole('dialog', { name: 'Talent Tree Editor', exact: true });
  const tab = editor.getByRole('tab', { name: 'Layers', exact: true });
  await tab.click();
  const list = editor.getByRole('list', { name: 'Shape layer order' });
  const order = () => list.locator('.talent-decoration-stack__label').allTextContents();
  const canvasShapes = editor.locator('[data-decoration-id]');
  expect((await order()).map(label => label.trim())).toEqual(['Second', 'First', 'Outside']);
  const heading = page.getByRole('heading', { name: 'Shapes & Layers', exact: true });
  const actions = editor.locator('section').filter({ has: heading });
  await expect(actions.getByRole('button', { name: 'Add shape', exact: true })).toBeVisible();
  await expect(actions.getByText('Items at the top of the list appear in front.', { exact: false })).toBeVisible();
  const add = actions.getByRole('button', { name: 'Add Layer', exact: true });
  await add.click();
  const name = list.getByRole('textbox', { name: 'Layer name' });
  await expect(name).toBeFocused();
  expect(await name.evaluate((input: HTMLInputElement) => [input.value, input.selectionStart, input.selectionEnd]))
    .toEqual(['New Layer', 0, 'New Layer'.length]);
  await page.keyboard.type('Background');
  await name.press('Enter');
  expect((await order()).map(label => label.trim())).toEqual(['Second', 'First', 'Outside', 'Background']);
  await list.getByRole('button', { name: 'Rename Background', exact: true }).click();
  await name.fill('Group');
  await name.press('Enter');
  await list.getByRole('button', { name: 'Move First to layer', exact: true }).click();
  await page.getByText('Group', { exact: true }).last().click();
  const group = list.locator('[data-stack-id]').filter({ has: page.getByRole('button', { name: 'Group', exact: true }) });
  await list.locator('[data-stack-id="second"] [draggable]').dragTo(group);
  await expect(list.locator('.talent-decoration-stack__item--nested')).toHaveCount(2);
  expect((await order()).map(label => label.trim())).toEqual(['Outside', 'Group', 'First', 'Second']);
  const secondRow = list.locator('[data-stack-id="second"]');
  const secondBox = (await secondRow.boundingBox())!;
  await list.locator('[data-stack-id="first"] [draggable]').dragTo(secondRow, {
    targetPosition: { x: secondBox.width / 2, y: secondBox.height - 2 },
  });
  expect((await order()).map(label => label.trim())).toEqual(['Outside', 'Group', 'Second', 'First']);
  await list.getByRole('button', { name: 'Move Second down', exact: true }).click();
  await list.getByRole('button', { name: 'Move Second up', exact: true }).click();
  const background = editor.locator('[data-decoration-id="outside"]');
  expect(await pixelInside(page, background, .45, .2)).toEqual([65, 155, 110]);
  await list.getByRole('button', { name: 'Move Group up', exact: true }).click();
  expect(await pixelInside(page, background, .45, .2)).toEqual([205, 85, 85]);
  expect((await order()).map(label => label.trim())).toEqual(['Group', 'Second', 'First', 'Outside']);
  expect(await canvasShapes.evaluateAll(shapes => shapes.map(shape => shape.getAttribute('data-decoration-id'))))
    .toEqual(['outside', 'first', 'second']);
  const topAtOverlap = await canvasShapes.first().evaluate(shape => {
    const box = shape.getBoundingClientRect();
    return document.elementsFromPoint(box.x + 15, box.y + 15)
      .find(element => element.closest('[data-decoration-id]'))?.closest('[data-decoration-id]')?.getAttribute('data-decoration-id');
  });
  expect(topAtOverlap).toBe('first');

  await list.getByRole('button', { name: 'Group', exact: true }).click();
  const selected = editor.locator('.talent-decorations--layer-member');
  const frame = editor.locator('.talent-canvas__layer-frame');
  const move = editor.getByRole('button', { name: 'Move layer', exact: true });
  await expect(selected).toHaveCount(2);
  await expect(frame).toBeVisible();
  await page.mouse.move(0, 0);
  await expect(move).toHaveCSS('opacity', '0');
  await frame.hover({ force: true });
  await expect(move).toHaveCSS('opacity', '1');
  const initial = await canvasShapes.evaluateAll(shapes => shapes.map(shape => ({
    id: shape.getAttribute('data-decoration-id'), x: parseFloat(getComputedStyle(shape).left), y: parseFloat(getComputedStyle(shape).top),
  })));
  await move.press('ArrowRight');
  await editor.getByRole('button', { name: 'Zoom out', exact: true }).click();
  const scale = parseInt((await editor.locator('.talent-canvas__zoom-controls > span').textContent())!) / 100;
  const handle = (await move.boundingBox())!;
  await page.mouse.move(handle.x + handle.width / 2, handle.y + handle.height / 2);
  await page.mouse.down();
  await page.mouse.move(handle.x + handle.width / 2 + 40 * scale, handle.y + handle.height / 2 + 20 * scale, { steps: 4 });
  await page.mouse.up();
  const after = await canvasShapes.evaluateAll(shapes => shapes.map(shape => ({
    id: shape.getAttribute('data-decoration-id'), x: parseFloat(getComputedStyle(shape).left), y: parseFloat(getComputedStyle(shape).top),
  })));
  expect(after.map((shape, i) => [shape.x - initial[i]!.x, shape.y - initial[i]!.y])).toEqual([[0, 0], [60, 20], [60, 20]]);
  await editor.getByRole('tab', { name: 'Tree', exact: true }).click();
  await expect(frame).toHaveCount(0);
  await tab.click();
  const panel = editor.locator('.talent-editor__inspector');
  await panel.getByRole('button', { name: 'Add shape', exact: true }).click();
  await expect(list.locator('.talent-decoration-stack__label').first()).toHaveText('New annotation');
  await editor.getByRole('dialog', { name: 'Edit shape', exact: true }).getByRole('button', { name: 'Delete shape', exact: true }).click();
  await editor.getByRole('button', { name: 'Save and close', exact: true }).click();
  await expect(editor).toBeHidden();
  const saved = writes.findLast(write => write.action === 'talents' && write.payload.op === 'save').payload.tree;
  expect(saved.decorations).toEqual(expect.arrayContaining([
    expect.objectContaining({ id: 'outside', x: 220, y: 180 }),
    expect.objectContaining({ id: 'first', x: 280, y: 200 }),
    expect.objectContaining({ id: 'second', x: 340, y: 220, rotation: 90 }),
  ]));
  expect(saved.decorationStack[0]).toMatchObject({ type: 'layer', name: 'Group', shapeIds: ['second', 'first'] });
  await edit.click();
  await tab.click();
  await expect(list.getByRole('button', { name: 'Group', exact: true })).toBeVisible();
  await list.getByRole('button', { name: 'Move Second to layer', exact: true }).click();
  await page.getByText('Ungrouped', { exact: true }).click();
  expect((await order()).map(label => label.trim())).toEqual(['Group', 'First', 'Second', 'Outside']);
  page.once('dialog', dialog => dialog.dismiss());
  await list.getByRole('button', { name: 'Remove Group', exact: true }).click();
  await expect(list.getByRole('button', { name: 'Group', exact: true })).toBeVisible();
  page.once('dialog', dialog => dialog.accept());
  await list.getByRole('button', { name: 'Remove Group', exact: true }).click();
  expect((await order()).map(label => label.trim())).toEqual(['First', 'Second', 'Outside']);
  await expect(list.locator('.talent-decoration-stack__item--nested')).toHaveCount(0);
  await editor.getByRole('button', { name: 'Save and close', exact: true }).click();
  await expect(editor).toBeHidden();
  await page.getByRole('dialog', { name: 'Settings', exact: true }).getByRole('button', { name: 'Close', exact: true }).click();
  await page.getByRole('button', { name: 'Talent Trees', exact: true }).click();
  const viewer = page.getByRole('dialog', { name: 'Talent Trees', exact: true });
  expect(await viewer.locator('[data-decoration-id]').evaluateAll(shapes => shapes.map(shape => shape.getAttribute('data-decoration-id'))))
    .toEqual(['outside', 'second', 'first']);
  expect(await pixelInside(page, viewer.locator('[data-decoration-id="first"]'), .52, .2)).toEqual([70, 140, 215]);
  await expect(viewer.getByRole('button', { name: 'Move layer', exact: true })).toHaveCount(0);
});
