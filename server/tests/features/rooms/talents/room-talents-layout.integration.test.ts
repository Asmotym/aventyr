import assert from 'node:assert/strict';
import test from 'node:test';
import { createTestDatabase } from '../../../support/database';
import { emptyConditions, emptyTalentPlayer, newTalentTree } from '../../../../../shared/rooms/talents.types';

test('Talent layout migration is persistent, room-atomic and idempotent without changing player data', { skip: process.env.TALENT_INTEGRATION !== '1' }, async () => {
    const { admin, database } = await createTestDatabase('talent_layout');
    let db: typeof import('../../../../infrastructure/database/client') | undefined;
    try {
        db = await import('../../../../infrastructure/database/client');
        const { ensureDatabaseSetup } = await import('../../../../app/schema');
        const { migrateTalentLayouts } = await import('../../../../features/rooms/talents/talent-layout-migration');
        await ensureDatabaseSetup();
        await db.execute("INSERT INTO users (discord_user_id, username, avatar) VALUES ('owner', 'Owner', '')");
        await db.execute("INSERT INTO rooms (id, name, invite_code, created_by) VALUES ('legacy-room', 'Legacy', 'layout-test', 'owner')");
        await db.execute('INSERT INTO room_talent_settings VALUES (?, 7, ?)', ['legacy-room', JSON.stringify({ enabled: false, globalEnabled: true, maxGlobal: 2 })]);
        const player = JSON.stringify({ ...emptyTalentPlayer(), global: 7, trees: { legacy: 3 }, progress: { legacy: { selectedSubtree: null, levels: { root: [{ tree: 2, global: 1 }] } } } });
        await db.execute('INSERT INTO room_talent_players VALUES (?, ?, ?)', ['legacy-room', 'owner', player]);
        const tree = { ...newTalentTree('legacy'), layout: 'centered', archived: true };
        tree.nodes = [{ id: 'root', name: 'Root', description: '', icon: null, imageId: null, x: 100, y: 100, subtreeId: null, parentMode: 'all', conditions: emptyConditions(), hide: emptyConditions(), levels: [{ id: 'rank', conditions: emptyConditions() }] }];
        tree.name = 'Legacy'; Object.assign(tree.options, { startingNodes: 0, hubText: 'Keep this' });
        await db.execute('INSERT INTO room_talent_trees VALUES (?, ?, ?, ?)', ['legacy', 'legacy-room', JSON.stringify(tree), '["owner"]']);
        await migrateTalentLayouts();
        const rows = await db.query<any[]>('SELECT data, hidden FROM room_talent_trees WHERE room_id = ?', ['legacy-room']);
        const converted = typeof rows[0].data === 'string' ? JSON.parse(rows[0].data) : rows[0].data;
        assert.equal(converted.layout, 'free'); assert.equal(converted.archived, true);
        assert.equal(converted.decorations[0].text, 'Keep this');
        const first = JSON.stringify(rows);
        await ensureDatabaseSetup();
        assert.equal(JSON.stringify(await db.query('SELECT data, hidden FROM room_talent_trees WHERE room_id = ?', ['legacy-room'])), first);
        assert.equal((await db.query<any[]>('SELECT revision FROM room_talent_settings WHERE room_id = ?', ['legacy-room']))[0].revision, 8);
        const persisted = (await db.query<any[]>('SELECT data FROM room_talent_players WHERE room_id = ?', ['legacy-room']))[0].data;
        assert.deepEqual(typeof persisted === 'string' ? JSON.parse(persisted) : persisted, JSON.parse(player));
        const invalid = { ...tree, id: 'bad', nodes: null };
        await db.execute('INSERT INTO room_talent_trees VALUES (?, ?, ?, ?)', ['bad', 'legacy-room', JSON.stringify(invalid), '[]']);
        await db.execute('UPDATE room_talent_trees SET data = ? WHERE room_id = ? AND id = ?', [JSON.stringify(tree), 'legacy-room', 'legacy']);
        await assert.rejects(migrateTalentLayouts(), /legacy-room.*bad/);
        const unchanged = (await db.query<any[]>('SELECT data FROM room_talent_trees WHERE id = ?', ['legacy']))[0].data;
        assert.equal((typeof unchanged === 'string' ? JSON.parse(unchanged) : unchanged).layout, 'centered');
        assert.equal((await db.query<any[]>('SELECT revision FROM room_talent_settings WHERE room_id = ?', ['legacy-room']))[0].revision, 8);
    } finally {
        await db?.pool.end();
        await admin.query(`DROP DATABASE IF EXISTS \`${database}\``); await admin.end();
    }
});
