import type { VercelRequest, VercelResponse } from '@vercel/node';
import { ObjectId } from 'mongodb';
import { getDb, type PostDoc } from '../_lib/db.js';
import { authenticateRequest } from '../_lib/auth.js';
import { handlePreflight, readBody, sendJson } from '../_lib/http.js';

export default async function handler(req: VercelRequest, res: VercelResponse): Promise<void> {
  if (handlePreflight(req, res)) return;

  const claims = authenticateRequest(req);
  if (!claims) {
    sendJson(res, 401, { error: 'Authentication required.' });
    return;
  }

  const rawId = Array.isArray(req.query.id) ? req.query.id[0] : req.query.id;
  if (!rawId || !ObjectId.isValid(rawId)) {
    sendJson(res, 400, { error: 'Invalid post ID.' });
    return;
  }

  try {
    const db = await getDb();
    const posts = db.collection<PostDoc>('posts');
    const objectId = new ObjectId(rawId);

    const existing = await posts.findOne({ _id: objectId });
    const now = new Date();
    const isExpired = Boolean(existing?.expiresAt && existing.expiresAt <= now);
    if (!existing || existing.burned || isExpired) {
      if (existing && !existing.burned && isExpired) {
        await posts.updateOne({ _id: objectId }, { $set: { burned: true, burnedAt: now } });
      }
      sendJson(res, 404, { error: 'Post not found or already burned.' });
      return;
    }

    if (existing.authorId !== claims.sub) {
      sendJson(res, 403, { error: 'Only the author can modify or burn this post.' });
      return;
    }

    if (req.method === 'DELETE') {
      await posts.updateOne(
        { _id: objectId, authorId: claims.sub },
        { $set: { burned: true, burnedAt: now, updatedAt: now } }
      );
      sendJson(res, 200, { burned: true, deleted: true, id: rawId });
      return;
    }

    if (req.method === 'PATCH') {
      const input = await readBody<{
        visibility?: 'public' | 'private';
        status?: 'draft' | 'published';
        mood?: string;
        tags?: string[];
        title?: string;
        body?: string;
        encryptedPayload?: string | null;
        ttlMinutes?: number | null | 'keep';
      }>(req);

      const visibility = input.visibility === 'public' ? 'public' : input.visibility === 'private' ? 'private' : existing.visibility;
      if (visibility === 'private' && !input.encryptedPayload && !existing.encryptedPayload) {
        sendJson(res, 400, { error: 'Private posts require client-side encryptedPayload.' });
        return;
      }

      let expiresAt = existing.expiresAt;
      if (input.ttlMinutes !== 'keep' && input.ttlMinutes !== undefined) {
        expiresAt =
          typeof input.ttlMinutes === 'number' && input.ttlMinutes > 0
            ? new Date(Date.now() + Math.min(input.ttlMinutes, 60 * 24 * 30) * 60_000)
            : null;
      }

      const updateFields: Partial<PostDoc> = {
        visibility,
        status: input.status === 'published' ? 'published' : input.status === 'draft' ? 'draft' : existing.status,
        mood: input.mood ? String(input.mood).slice(0, 32) : existing.mood,
        expiresAt,
        updatedAt: new Date()
      };

      if (visibility === 'private') {
        updateFields.title = '[Encrypted Private Entry]';
        updateFields.body = '';
        updateFields.tags = [];
        updateFields.encryptedPayload = input.encryptedPayload ?? existing.encryptedPayload;
      } else {
        updateFields.title = String(input.title ?? existing.title).slice(0, 200);
        updateFields.body = String(input.body ?? existing.body);
        updateFields.tags = Array.isArray(input.tags)
          ? input.tags.map((t) => String(t).trim()).filter(Boolean).slice(0, 12)
          : existing.tags;
        updateFields.encryptedPayload = null;
      }

      await posts.updateOne({ _id: objectId, authorId: claims.sub }, { $set: updateFields });
      const updated = await posts.findOne({ _id: objectId });
      if (!updated) {
        sendJson(res, 404, { error: 'Post not found.' });
        return;
      }

      sendJson(res, 200, {
        post: {
          id: updated._id?.toString() || '',
          authorId: updated.authorId,
          authorUsername: updated.authorUsername,
          visibility: updated.visibility,
          status: updated.status,
          mood: updated.mood,
          tags: updated.tags,
          title: updated.title,
          body: updated.body,
          encryptedPayload: updated.encryptedPayload,
          expiresAt: updated.expiresAt ? updated.expiresAt.toISOString() : null,
          createdAt: updated.createdAt.toISOString(),
          updatedAt: updated.updatedAt.toISOString()
        }
      });
      return;
    }

    sendJson(res, 405, { error: 'Method not allowed' });
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Post update failed';
    sendJson(res, 500, { error: message });
  }
}
