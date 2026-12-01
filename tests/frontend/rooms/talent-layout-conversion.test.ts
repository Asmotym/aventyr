import assert from 'node:assert/strict';
import test from 'node:test';
import { emptyConditions, newTalentTree, type TalentTree } from '../../../shared/rooms/talents.types';
import { type LegacyTalentTree } from '../../../shared/rooms/talent-layout-compat';
import { validateTalentTree } from '../../../shared/rooms/talents';
import { parseTalentExport } from '../../../shared/rooms/talent-transfer';

function legacy(layout: LegacyTalentTree['layout'] = 'centered'): LegacyTalentTree {
  const tree = newTalentTree('tree'); tree.name = 'Legacy';
  return { ...tree, layout, options: { ...tree.options, startingNodes: 0, separators: true } };
}
function node(id: string, subtreeId: string | null, x = 100, y = 100): TalentTree['nodes'][number] {
  return { id, name: id, description: '', icon: null, imageId: null, x, y, subtreeId, parentMode: 'all', conditions: emptyConditions(), hide: emptyConditions(), levels: [{ id: id + '-rank', conditions: emptyConditions() }] };
}
function subtree(id: string): TalentTree['subtrees'][number] {
  return { id, name: id, description: '', icon: null, imageId: null, x: 0, y: 0, width: 200, height: 200, maxPoints: 0, boundsMode: 'manual' };
}
test('center hub becomes a normal shape without changing talents or identities', () => {
  const tree = legacy(); tree.archived = true;
  tree.options.hubWidth = 240; tree.options.hubHeight = 24; tree.options.hubText = 'Path';
  tree.options.hubAppearance = { shape: 'hexagon', color: 'primary', fontSize: 20, bold: true };
  tree.nodes = [node('root', null), node('child', null, 200)]; tree.edges = [{ parent: 'root', child: 'child' }];
  const result = validateTalentTree(tree);
  assert.equal(result.layout, 'free'); assert.equal(result.archived, true);
  assert.deepEqual(result.nodes, tree.nodes); assert.deepEqual(result.edges, tree.edges);
  assert.deepEqual(result.decorations?.[0], { id: 'converted-hub', shape: 'hexagon', color: 'primary', fontSize: 20, bold: true, text: 'Path', x: 480, y: 488, width: 240, height: 24 });
  assert.equal('hubWidth' in result.options, false);
  assert.deepEqual(validateTalentTree(result), result);
  assert.equal(tree.layout, 'centered');
});
test('conversion retains valid geometry and repairs overlaps while preserving membership', () => {
  const tree = legacy('classic'); tree.subtrees = [subtree('a'), subtree('b')];
  tree.nodes = [node('one', 'a'), node('two', 'b', 110), node('outside', null, 500)];
  const result = validateTalentTree(tree);
  assert.deepEqual(result.nodes.map(n => [n.id, n.subtreeId]), tree.nodes.map(n => [n.id, n.subtreeId]));
  assert.deepEqual(validateTalentTree(result), result);
  const valid = legacy('classic'); valid.subtrees = [subtree('a')]; valid.nodes = [node('one', 'a')];
  assert.deepEqual(validateTalentTree(valid).nodes, valid.nodes);
});
test('hub conversion preserves 100 decorations, resolves IDs and accepts legacy imports', () => {
  const tree = legacy();
  tree.decorations = Array.from({ length: 100 }, (_, i) => ({ id: i ? 'shape-' + i : 'converted-hub', shape: 'circle', x: 0, y: 0, width: 80, height: 80, text: '', color: 'primary', fontSize: 16 }));
  const imported = parseTalentExport(JSON.stringify({ format: 'aventyr-talent-tree', version: 1, tree, images: {} })).tree;
  assert.equal(imported.decorations?.length, 101);
  assert.equal(new Set(imported.decorations?.map(d => d.id)).size, 101);
  assert.deepEqual(parseTalentExport(JSON.stringify(imported)).tree, imported);
});
test('extreme positions use a bounded fallback and free trees remain untouched', () => {
  const tree = legacy('classic'); tree.subtrees = [subtree('a'), subtree('b')];
  tree.nodes = [node('one', 'a', 99999), node('two', 'b', -99999)];
  const result = validateTalentTree(tree);
  assert.deepEqual(result.nodes.map(n => n.subtreeId), ['a', 'b']);
  const free = newTalentTree('free'); free.name = 'Free';
  assert.deepEqual(validateTalentTree(free), free);
  assert.equal(newTalentTree('new').layout, 'free');
});

test('conversion rejects malformed source geometry instead of repairing invalid input', () => {
  const tree = legacy(); tree.nodes = [node('bad', null, Infinity)];
  assert.throws(() => validateTalentTree(tree), /Invalid legacy geometry/);
});

test('automatic centered bounds that exceed coordinate limits use bounded packing', () => {
  const tree = legacy(); tree.subtrees = [{ ...subtree('a'), boundsMode: 'auto' }];
  tree.nodes = [node('one', 'a', -99999), node('two', 'a', 99999)];
  const converted = validateTalentTree(tree);
  assert.deepEqual(converted.nodes.map(n => n.subtreeId), ['a', 'a']);
  assert.deepEqual(validateTalentTree(converted), converted);
});
