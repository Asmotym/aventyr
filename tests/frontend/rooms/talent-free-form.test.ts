import assert from 'node:assert/strict';
import test from 'node:test';
import { newTalentTree } from '../../../shared/rooms/talents.types';
import { parseTalentExport } from '../../../shared/rooms/talent-transfer';
import { validateTalentTree } from '../../../shared/rooms/talents';

test('free form drawings survive export and import, with bounded and validated geometry', () => {
  const tree = newTalentTree('tree');
  tree.name = 'Drawings';
  const geometry = { closed: true, points: [{ x: 0, y: 0 }, { x: 100, y: 25 }, { x: 30, y: 100 }] };
  tree.decorations = [{ id: 'drawing', shape: 'freeForm', geometry, color: 'blue', fontSize: 16,
    text: '', x: 0, y: 0, width: 240, height: 120, rotation: 45, flipX: true }];
  assert.deepEqual(parseTalentExport(JSON.stringify({ format: 'aventyr-talent-tree', version: 1, tree, images: {} })).tree.decorations, tree.decorations);

  for (const invalid of [
    undefined, { ...geometry, closed: 'true' }, { ...geometry, points: [null, ...geometry.points] },
    { ...geometry, points: Array(129).fill(geometry.points[0]) },
    { ...geometry, points: geometry.points.slice(0, 2) },
    { ...geometry, points: [{ x: 101, y: 5 }, ...geometry.points] },
    { ...geometry, points: [{ x: NaN, y: 5 }, ...geometry.points] },
    { ...geometry, points: Array(3).fill(geometry.points[0]) },
  ]) {
    const malformed = structuredClone(tree);
    Object.assign(malformed.decorations![0]!, { geometry: invalid });
    assert.throws(() => validateTalentTree(malformed), /free form/i);
  }

  geometry.closed = false;
  geometry.points.pop();
  assert.deepEqual(validateTalentTree(tree).decorations, tree.decorations);
});

test('legacy sector hexagons become hexagons without losing their settings', () => {
  const tree = newTalentTree('tree');
  tree.name = 'Sectors';
  const decoration = { id: 'sectors', color: 'green', fontSize: 16, text: 'Path',
    x: -40, y: 80, width: 240, height: 208, rotation: 90, flipX: true };
  for (const centerLines of [true, false]) {
    const input = { ...tree, decorations: [{ ...decoration, shape: 'sector-hexagon', centerLines }] };
    const expected = [{ ...decoration, shape: 'hexagon', centerLines }];
    assert.deepEqual(validateTalentTree(input).decorations, expected);
    assert.deepEqual(parseTalentExport(JSON.stringify(input)).tree.decorations, expected);
    assert.equal(input.decorations[0]!.shape, 'sector-hexagon');
  }
  assert.throws(() => validateTalentTree({ ...tree, decorations: [
    { ...decoration, shape: 'sector-hexagon', centerLines: 'true' },
  ] }), /Invalid decorative shape/);
});

test('shape color and fill opacity survive import and reject invalid values', () => {
  const tree = newTalentTree('tree');
  tree.name = 'Appearance';
  tree.decorations = [{ id: 'shape', shape: 'hexagon', text: '', color: 'primary',
    fontSize: 16, x: 0, y: 0, width: 240, height: 208, customColor: '#2468ac', backgroundOpacity: 0 }];
  assert.deepEqual(parseTalentExport(JSON.stringify(tree)).tree.decorations, tree.decorations);
  for (const change of [{ customColor: '#abcd' }, { customColor: 'red' }, { backgroundOpacity: -1 }, { backgroundOpacity: 101 }, { backgroundOpacity: '80' }]) {
    const invalid = structuredClone(tree);
    Object.assign(invalid.decorations![0]!, change);
    assert.throws(() => validateTalentTree(invalid), /Invalid decorative shape/);
  }
});
