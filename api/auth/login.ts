import type { VercelRequest, VercelResponse } from '@vercel/node';
import { getDb, type UserDoc } from '../_lib/db.js';
import { signJwt, verifyPassword } from '../_lib/auth.js';
import { handlePreflight, readBody, sendJson } from '../_lib/http.js';

export default async function handler(req: VercelRequest, res: VercelResponse): Promise<void> {
  if (handlePreflight(req, res)) return;
  if (req.method !== 'POST') {
    sendJson(res, 405, { error: 'Method not allowed' });
    return;
  }

  try {
    const body = await readBody<{ identifier?: string; password?: string }>(req);
    const identifier = String(body.identifier || '').trim().toLowerCase();
    const password = String(body.password || '');

    if (!identifier || !password) {
      sendJson(res, 400, { error: 'Username/email and password are required.' });
      return;
    }

    const db = await getDb();
    const users = db.collection<UserDoc>('users');
    const user = await users.findOne({
      $or: [{ usernameLower: identifier }, { emailLower: identifier }]
    });

    if (!user || !user._id || !verifyPassword(password, user.passwordHash)) {
      sendJson(res, 401, { error: 'Invalid credentials.' });
      return;
    }

    const userId = user._id.toString();
    const token = signJwt({
      sub: userId,
      username: user.username,
      email: user.email
    });

    sendJson(res, 200, {
      token,
      user: {
        id: userId,
        username: user.username,
        email: user.email
      }
    });
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Sign in failed';
    sendJson(res, 500, { error: message });
  }
}
