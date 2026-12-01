import assert from 'node:assert/strict';
import test from 'node:test';
import { newTalentTree } from '../../../shared/rooms/talents.types';
import { validateTalentTree } from '../../../shared/rooms/talents';

test('shape transforms persist and invalid transform values are rejected', () => {
  const tree = newTalentTree('tree'); tree.name = 'Shapes';
  tree.decorations = [{ id: 'shape', shape: 'triangle', text: '', color: 'primary', fontSize: 16, x: 0, y: 0, width: 240, height: 120, rotation: 45, flipX: true, flipY: false }];
  assert.deepEqual(validateTalentTree(tree).decorations, tree.decorations);
  for (const rotation of [-1, 360, NaN, Infinity, '90']) {
    const invalid = structuredClone(tree);
    Object.assign(invalid.decorations![0], { rotation });
    assert.throws(() => validateTalentTree(invalid), /Invalid decorative shape rotation/);
  }
  for (const key of ['flipX', 'flipY']) {
    const invalid = structuredClone(tree);
    Object.assign(invalid.decorations![0], { [key]: 'true' });
    assert.throws(() => validateTalentTree(invalid), /Invalid decorative shape/);
  }
  delete tree.decorations[0]!.rotation; delete tree.decorations[0]!.flipX; delete tree.decorations[0]!.flipY;
  assert.deepEqual(validateTalentTree(tree).decorations, tree.decorations);
});
