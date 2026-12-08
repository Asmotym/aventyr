import assert from 'node:assert/strict';
import test from 'node:test';
import { decorationStack, orderedDecorations, validateTalentTree } from '../../../shared/rooms/talents';
import { parseTalentExport } from '../../../shared/rooms/talent-transfer';
import { newTalentTree, type TalentDecoration } from '../../../shared/rooms/talents.types';

function fixture() {
  const tree = newTalentTree('tree');
  tree.name = 'Layers';
  const base: Omit<TalentDecoration, 'id'> = { shape: 'rectangle', text: '', color: 'blue', fontSize: 16, x: 0, y: 0, width: 240, height: 120 };
  tree.decorations = ['a', 'b', 'c'].map(id => ({ ...base, id }));
  return tree;
}

test('legacy decoration paint order is preserved and layers round-trip with their explicit order', () => {
  const tree = fixture();
  assert.deepEqual(decorationStack(tree).map(entry => entry.id), ['c', 'b', 'a']);
  assert.deepEqual(orderedDecorations(tree).map(shape => shape.id), ['a', 'b', 'c']);
  tree.decorationStack = [
    { type: 'shape', id: 'a' },
    { type: 'layer', id: 'group', name: 'Group', shapeIds: ['b', 'c'] },
    { type: 'layer', id: 'empty', name: 'Empty', shapeIds: [] },
  ];
  assert.deepEqual(orderedDecorations(tree).map(shape => shape.id), ['c', 'b', 'a']);
  assert.deepEqual(parseTalentExport(JSON.stringify(tree)).tree.decorationStack, tree.decorationStack);
});

test('decoration stack rejects duplicates, missing references, blank layers and omitted shapes', () => {
  const tree = fixture();
  const shape = { type: 'shape', id: 'a' };
  const layer = { type: 'layer', id: 'layer', name: 'Group', shapeIds: ['b', 'c'] };
  for (const stack of [
    [shape, { ...layer, shapeIds: ['a', 'b', 'c'] }], [shape, { ...layer, shapeIds: ['b'] }],
    [shape, { ...layer, shapeIds: ['b', 'c', 'missing'] }], [shape, { ...layer, name: ' ' }],
    [shape, { ...layer, id: 'a' }], [shape, { ...layer, shapeIds: [{ type: 'layer' }] }],
  ]) assert.throws(() => validateTalentTree({ ...tree, decorationStack: stack }), /Invalid decoration stack/);
});

test('shape names are optional editor labels and survive import independently of canvas text', () => {
  const tree = fixture();
  Object.assign(tree.decorations![0]!, { name: 'North marker', text: '' });
  Object.assign(tree.decorations![1]!, { name: 'South marker', text: 'Start here' });
  assert.deepEqual(parseTalentExport(JSON.stringify(tree)).tree.decorations, tree.decorations);
  Object.assign(tree.decorations![0]!, { name: 'x'.repeat(201) });
  assert.throws(() => validateTalentTree(tree), /Invalid decorative shape name/);
});
