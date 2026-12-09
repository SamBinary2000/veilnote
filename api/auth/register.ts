import type { VercelRequest, VercelResponse } from '@vercel/node';
import { getDb, type UserDoc } from '../_lib/db.js';
import { hashPassword, signJwt } from '../_lib/auth.js';
import { handlePreflight, readBody, sendJson } from '../_lib/http.js';

const USERNAME_RE = /^[a-zA-Z0-9_.-]{3,24}$/;
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export default async function handler(req: VercelRequest, res: VercelResponse): Promise<void> {
  if (handlePreflight(req, res)) return;
  if (req.method !== 'POST') {
    sendJson(res, 405, { error: 'Method not allowed' });
    return;
  }

  try {
    const body = await readBody<{ username?: string; email?: string; password?: string }>(req);
    const username = String(body.username || '').trim();
    const email = String(body.email || '').trim();
    const password = String(body.password || '');

    if (!USERNAME_RE.test(username)) {
      sendJson(res, 400, { error: 'Username must be 3-24 characters (letters, numbers, _, ., -).' });
      return;
    }
    if (!EMAIL_RE.test(email)) {
      sendJson(res, 400, { error: 'Please provide a valid email address.' });
      return;
    }
    if (password.length < 8) {
      sendJson(res, 400, { error: 'Password must be at least 8 characters.' });
      return;
    }

    const db = await getDb();
    const users = db.collection<UserDoc>('users');
    const usernameLower = username.toLowerCase();
    const emailLower = email.toLowerCase();

    const existing = await users.findOne({
      $or: [{ usernameLower }, { emailLower }]
    });

    if (existing) {
      const conflictField = existing.usernameLower === usernameLower ? 'Username' : 'Email';
      sendJson(res, 409, { error: `${conflictField} is already registered.` });
      return;
    }

    const doc: UserDoc = {
      username,
      usernameLower,
      email,
      emailLower,
      passwordHash: hashPassword(password),
      createdAt: new Date()
    };

    const result = await users.insertOne(doc);
    const userId = result.insertedId.toString();
    const token = signJwt({ sub: userId, username, email });

    sendJson(res, 201, {
      token,
      user: { id: userId, username, email }
    });
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Registration failed';
    sendJson(res, 500, { error: message });
  }
}
