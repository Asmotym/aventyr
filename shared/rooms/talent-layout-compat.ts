import type { TalentDecoration, TalentTree } from './talents.types';

/** Input-only compatibility contract. Active trees always use free positions. */
export type LegacyTalentTree = Omit<TalentTree, 'layout' | 'options'> & {
    layout: 'classic' | 'centered';
    options: TalentTree['options'] & {
        startingNodes?: number; separators?: boolean; hubSize?: number; hubWidth?: number; hubHeight?: number;
        hubText?: string; hubAppearance?: Partial<Pick<TalentDecoration, 'shape' | 'color' | 'fontSize' | 'bold' | 'italic' | 'underline' | 'strikethrough'>>;
    };
};
type Rect = { x: number; y: number; width: number; height: number };
const contains = (r: Rect, n: { x: number; y: number }) => n.x >= r.x && n.x < r.x + r.width && n.y >= r.y && n.y < r.y + r.height;
const overlaps = (a: Rect, b: Rect) => a.x < b.x + b.width && a.x + a.width > b.x && a.y < b.y + b.height && a.y + a.height > b.y;
function geometryValid(tree: TalentTree) {
    return tree.subtrees.every((a, i) => !tree.subtrees.slice(i + 1).some(b => overlaps(a, b))) &&
        tree.nodes.every(n => n.subtreeId === (tree.subtrees.find(s => contains(s, n))?.id ?? null));
}

function removeLegacyOptions(tree: TalentTree) {
    if (!tree.options || typeof tree.options !== 'object') return;
    const options = tree.options as unknown as Record<string, unknown>;
    for (const key of ['startingNodes', 'separators', 'hubSize', 'hubWidth', 'hubHeight', 'hubText', 'hubAppearance']) delete options[key];
}

/** Converts definitions only: identities and player progression are never changed. */
export function convertLegacyTalentTree(input: unknown): unknown {
    if (input && typeof input === 'object' && 'layout' in input && input.layout === 'free') {
        const tree = structuredClone(input) as TalentTree; removeLegacyOptions(tree); return tree;
    }
    if (!input || typeof input !== 'object' || !('layout' in input) || !['classic', 'centered'].includes(String(input.layout))) return input;
    const old = structuredClone(input) as LegacyTalentTree;
    if (!Array.isArray(old.nodes) || !Array.isArray(old.subtrees) || !Array.isArray(old.edges) || !old.options) throw new Error('Invalid legacy talent tree');
    const coordinate = (value: unknown) => typeof value === 'number' && Number.isFinite(value) && Math.abs(value) <= 100000;
    if (old.nodes.length > 500 || old.subtrees.length > 50 || old.edges.length > 2500 ||
        old.nodes.some(node => !node || !coordinate(node.x) || !coordinate(node.y)) ||
        old.subtrees.some(region => !region || ![region.x, region.y, region.width, region.height].every(coordinate) || region.width < 80 || region.height < 80)) throw new Error('Invalid legacy geometry');
    const tree = old as unknown as TalentTree;
    if (old.layout === 'centered' && old.options.startingNodes === 0) {
        const width = old.options.hubWidth ?? old.options.hubSize ?? 72, height = old.options.hubHeight ?? old.options.hubSize ?? 72;
        let id = 'converted-hub', suffix = 1;
        while (old.decorations?.some(shape => shape.id === id)) id = `converted-hub-${suffix++}`;
        (tree.decorations ??= []).push({ shape: 'ellipse', text: old.options.hubText ?? '', color: 'primary', fontSize: 14, ...old.options.hubAppearance, id, x: 600 - width / 2, y: 500 - height / 2, width, height });
    }
    for (const subtree of tree.subtrees) {
        if (old.layout === 'centered' && subtree.boundsMode !== 'manual') {
            const members = tree.nodes.filter(n => n.subtreeId === subtree.id);
            if (members.length) {
                const x = Math.min(...members.map(n => n.x)) - 32, y = Math.min(...members.map(n => n.y)) - 56;
                Object.assign(subtree, { x, y, width: Math.max(180, Math.max(...members.map(n => n.x)) + 96 - x), height: Math.max(120, Math.max(...members.map(n => n.y)) + 96 - y) });
            }
        }
        delete subtree.boundsMode;
    }
    const bounded = () => tree.nodes.every(n => coordinate(n.x) && coordinate(n.y)) && tree.subtrees.every(s => [s.x, s.y, s.width, s.height].every(coordinate));
    if (!geometryValid(tree) || !bounded()) {
        // Keep valid groups in place. Conflicting groups move beyond the old drawing.
        let cursor = Math.max(0, ...tree.nodes.map(n => n.x + 160), ...tree.subtrees.map(s => s.x + s.width)) + 80;
        const placed: Rect[] = [];
        for (const s of tree.subtrees) {
            const members = tree.nodes.filter(n => n.subtreeId === s.id);
            const valid = [s.x, s.y, s.width, s.height].every(coordinate) && members.every(n => contains(s, n)) && !placed.some(r => overlaps(r, s)) && !tree.nodes.some(n => n.subtreeId !== s.id && contains(s, n));
            if (!valid) {
                const minX = members.length ? Math.min(...members.map(n => n.x)) - 32 : s.x;
                const minY = members.length ? Math.min(...members.map(n => n.y)) - 56 : s.y;
                const width = members.length ? Math.max(180, Math.max(...members.map(n => n.x)) + 96 - minX) : s.width;
                const height = members.length ? Math.max(120, Math.max(...members.map(n => n.y)) + 96 - minY) : s.height;
                for (const n of members) { n.x += cursor - minX; n.y += -minY; }
                Object.assign(s, { x: cursor, y: 0, width, height }); cursor += width + 80;
            }
            placed.push(s);
        }
        // Extreme legacy coordinates have a bounded, deterministic fallback.
        if (!geometryValid(tree) || !bounded()) {
            tree.subtrees.forEach((s, i) => {
                const members = tree.nodes.filter(n => n.subtreeId === s.id);
                Object.assign(s, { x: (i % 5) * 3400, y: Math.floor(i / 5) * 4400, width: 3280, height: 4160 });
                members.forEach((n, j) => { n.x = s.x + 40 + (j % 20) * 160; n.y = s.y + 60 + Math.floor(j / 20) * 160; });
            });
            tree.nodes.filter(n => n.subtreeId === null).forEach((n, i) => { n.x = (i % 20) * 160; n.y = 45000 + Math.floor(i / 20) * 160; });
        }
    }
    removeLegacyOptions(tree);
    tree.layout = 'free';
    return tree;
}
