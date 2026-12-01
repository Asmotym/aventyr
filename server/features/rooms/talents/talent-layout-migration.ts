import type { RowDataPacket } from 'mysql2';
import { execute, query, transaction } from '../../../infrastructure/database/client';
import { createLogger } from '../../../infrastructure/logging/logger';
import { validateTalentCatalog, validateTalentTree } from '../../../../shared/rooms/talents';
const logger = createLogger('TalentLayoutMigration');

/** Run before serving requests; room locks match the talent mutation lock order. */
export async function migrateTalentLayouts() {
    const rooms = await query<(RowDataPacket & { room_id: string })[]>(`SELECT DISTINCT room_id FROM room_talent_trees WHERE JSON_UNQUOTE(JSON_EXTRACT(data, '$.layout')) IN ('classic', 'centered') ORDER BY room_id`);
    let converted = 0;
    for (const { room_id: roomId } of rooms) {
        await transaction(async () => {
            await query('SELECT id FROM rooms WHERE id = ? FOR UPDATE', [roomId]);
            const rows = await query<(RowDataPacket & { id: string; data: unknown })[]>('SELECT id, data FROM room_talent_trees WHERE room_id = ? ORDER BY id FOR UPDATE', [roomId]);
            const changed: { id: string; tree: ReturnType<typeof validateTalentTree> }[] = [];
            const trees = rows.map(row => {
                try {
                    const raw = typeof row.data === 'string' ? JSON.parse(row.data) : row.data;
                    const tree = validateTalentTree(raw);
                    if (raw.layout !== 'free') changed.push({ id: row.id, tree });
                    return tree;
                } catch (error) {
                    throw new Error(`Talent layout migration failed for room ${roomId}, tree ${row.id}`, { cause: error });
                }
            });
            try { validateTalentCatalog(trees); }
            catch (error) { throw new Error(`Talent layout migration failed for room ${roomId}, catalog [${trees.map(tree => tree.id).join(', ')}]`, { cause: error }); }
            for (const { id, tree } of changed) await execute('UPDATE room_talent_trees SET data = ? WHERE room_id = ? AND id = ?', [JSON.stringify(tree), roomId, id]);
            if (changed.length) {
                await execute(`INSERT INTO room_talent_settings (room_id, revision, data) VALUES (?, 1, ?) ON DUPLICATE KEY UPDATE revision = revision + 1`, [roomId, JSON.stringify({ enabled: false, globalEnabled: false, maxGlobal: 0 })]);
            }
            converted += changed.length;
        });
    }
    if (converted) logger.info(`Converted ${converted} talent trees across ${rooms.length} rooms to free positions`);
}
