import type { VercelRequest, VercelResponse } from '@vercel/node';
import { getDb, type PostDoc } from '../_lib/db.js';
import { authenticateRequest } from '../_lib/auth.js';
import { handlePreflight, readBody, sendJson } from '../_lib/http.js';

function serializePost(doc: PostDoc) {
  return {
    id: doc._id?.toString() || '',
    authorId: doc.authorId,
    authorUsername: doc.authorUsername,
    visibility: doc.visibility,
    status: doc.status,
    mood: doc.mood,
    tags: doc.tags,
    title: doc.title,
    body: doc.body,
    encryptedPayload: doc.encryptedPayload,
    expiresAt: doc.expiresAt ? doc.expiresAt.toISOString() : null,
    createdAt: doc.createdAt.toISOString(),
    updatedAt: doc.updatedAt.toISOString()
  };
}

export default async function handler(req: VercelRequest, res: VercelResponse): Promise<void> {
  if (handlePreflight(req, res)) return;

  const claims = authenticateRequest(req);
  if (!claims) {
    sendJson(res, 401, { error: 'Authentication required.' });
    return;
  }

  try {
    const db = await getDb();
    const posts = db.collection<PostDoc>('posts');
    const now = new Date();
    const visibleFilter = {
      burned: { $ne: true },
      $or: [{ expiresAt: null }, { expiresAt: { $gt: now } }]
    };

    if (req.method === 'GET') {
      // Mark newly expired self-destruct posts as burned while preserving them in MongoDB.
      await posts.updateMany(
        { burned: { $ne: true }, expiresAt: { $ne: null, $lte: now } },
        { $set: { burned: true, burnedAt: now } }
      );

      const scope = String(req.query.scope || 'all');
      let filter: Record<string, unknown>;

      if (scope === 'mine') {
        filter = { $and: [{ authorId: claims.sub }, visibleFilter] };
      } else if (scope === 'public') {
        filter = { $and: [{ visibility: 'public', status: 'published' }, visibleFilter] };
      } else {
        filter = {
          $and: [
            {
              $or: [
                { authorId: claims.sub },
                { visibility: 'public', status: 'published' }
              ]
            },
            visibleFilter
          ]
        };
      }

      const docs = await posts
        .find(filter)
        .sort({ updatedAt: -1 })
        .limit(100)
        .toArray();

      sendJson(res, 200, { posts: docs.map(serializePost) });
      return;
    }

    if (req.method === 'POST') {
      const input = await readBody<{
        visibility?: 'public' | 'private';
        status?: 'draft' | 'published';
        mood?: string;
        tags?: string[];
        title?: string;
        body?: string;
        encryptedPayload?: string | null;
        ttlMinutes?: number | null;
      }>(req);

      const visibility = input.visibility === 'public' ? 'public' : 'private';
      const status = input.status === 'published' ? 'published' : 'draft';
      const mood = String(input.mood || 'quiet').slice(0, 32);
      const tags = Array.isArray(input.tags)
        ? input.tags.map((t) => String(t).trim()).filter(Boolean).slice(0, 12)
        : [];

      if (visibility === 'private' && !input.encryptedPayload) {
        sendJson(res, 400, { error: 'Private posts require client-side encryptedPayload.' });
        return;
      }

      const ttlMinutes =
        typeof input.ttlMinutes === 'number' && input.ttlMinutes > 0
          ? Math.min(input.ttlMinutes, 60 * 24 * 30)
          : null;
      const expiresAt = ttlMinutes ? new Date(Date.now() + ttlMinutes * 60_000) : null;

      const doc: PostDoc = {
        authorId: claims.sub,
        authorUsername: claims.username,
        visibility,
        status,
        mood,
        tags: visibility === 'private' ? [] : tags,
        title: visibility === 'private' ? '[Encrypted Private Entry]' : String(input.title || 'Untitled').slice(0, 200),
        body: visibility === 'private' ? '' : String(input.body || ''),
        encryptedPayload: visibility === 'private' ? String(input.encryptedPayload) : null,
        expiresAt,
        burned: false,
        burnedAt: null,
        createdAt: now,
        updatedAt: now
      };

      const result = await posts.insertOne(doc);
      doc._id = result.insertedId;
      sendJson(res, 201, { post: serializePost(doc) });
      return;
    }

    sendJson(res, 405, { error: 'Method not allowed' });
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Posts request failed';
    sendJson(res, 500, { error: message });
  }
}
