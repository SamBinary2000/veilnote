import type { VercelRequest, VercelResponse } from '@vercel/node';
import { getDb } from './_lib/db.js';
import { handlePreflight, sendJson } from './_lib/http.js';

export default async function handler(req: VercelRequest, res: VercelResponse): Promise<void> {
  if (handlePreflight(req, res)) return;
  if (req.method !== 'GET') {
    sendJson(res, 405, { error: 'Method not allowed' });
    return;
  }

  try {
    const db = await getDb();
    await db.command({ ping: 1 });
    sendJson(res, 200, { ok: true, database: 'mongodb', timestamp: new Date().toISOString() });
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Database connection failed';
    sendJson(res, 500, { ok: false, error: message });
  }
}
