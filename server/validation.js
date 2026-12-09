import { z } from 'zod';

/** Record kinds that a device may back up. No raw audio exists in any of them. */
export const SYNC_KINDS = ['attempt', 'progress', 'card', 'reward', 'badge', 'stamp', 'dueCompletion', 'inventory', 'session'];

export const MAX_RECORDS_PER_REQUEST = 500;
export const MAX_RECORD_BYTES = 32 * 1024;

export const DeviceIdSchema = z.uuid();

const RecordSchema = z
  .strictObject({
    kind: z.enum(SYNC_KINDS),
    id: z.string().min(1).max(200),
    updatedAt: z.iso.datetime({ offset: true }),
    payload: z.record(z.string(), z.unknown()),
  })
  .refine((r) => Buffer.byteLength(JSON.stringify(r.payload), 'utf8') <= MAX_RECORD_BYTES, { message: 'payload too large' });

export const SyncPushSchema = z.strictObject({
  schemaVersion: z.literal(1),
  appVersion: z.string().max(40).optional(),
  records: z.array(RecordSchema).max(MAX_RECORDS_PER_REQUEST),
});

export const SyncQuerySchema = z.object({
  kind: z.enum(SYNC_KINDS).optional(),
  since: z.iso.datetime({ offset: true }).optional(),
});
