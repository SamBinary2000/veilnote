import { Db, MongoClient, ObjectId } from 'mongodb';

export interface UserDoc {
  _id?: ObjectId;
  username: string;
  usernameLower: string;
  email: string;
  emailLower: string;
  passwordHash: string;
  createdAt: Date;
}

export interface PostDoc {
  _id?: ObjectId;
  authorId: string;
  authorUsername: string;
  visibility: 'public' | 'private';
  status: 'draft' | 'published';
  mood: string;
  tags: string[];
  title: string;
  body: string;
  encryptedPayload: string | null;
  expiresAt: Date | null;
  burned: boolean;
  burnedAt: Date | null;
  createdAt: Date;
  updatedAt: Date;
}

declare global {
  var __veilnoteMongoPromise: Promise<MongoClient> | undefined;
  var __veilnoteIndexesReady: boolean | undefined;
}

function getClientPromise(): Promise<MongoClient> {
  const uri = process.env.MONGODB_URI;
  if (!uri) {
    throw new Error('MONGODB_URI environment variable is missing.');
  }
  if (!globalThis.__veilnoteMongoPromise) {
    const client = new MongoClient(uri);
    globalThis.__veilnoteMongoPromise = client.connect();
  }
  return globalThis.__veilnoteMongoPromise;
}

async function ensureIndexes(db: Db): Promise<void> {
  if (globalThis.__veilnoteIndexesReady) return;
  const users = db.collection<UserDoc>('users');
  const posts = db.collection<PostDoc>('posts');

  // Drop legacy TTL auto-delete index so expired self-destruct posts stay archived in MongoDB.
  try {
    const existingIndexes = await posts.indexes();
    const ttlIndex = existingIndexes.find(
      (idx) => idx.name === 'expiresAt_1' && typeof idx.expireAfterSeconds === 'number'
    );
    if (ttlIndex) {
      await posts.dropIndex('expiresAt_1');
    }
  } catch {
    // Collection may not exist yet on first boot.
  }

  await Promise.all([
    users.createIndex({ usernameLower: 1 }, { unique: true }),
    users.createIndex({ emailLower: 1 }, { unique: true }),
    posts.createIndex({ expiresAt: 1 }),
    posts.createIndex({ burned: 1, updatedAt: -1 }),
    posts.createIndex({ visibility: 1, updatedAt: -1 }),
    posts.createIndex({ authorId: 1, updatedAt: -1 })
  ]);

  globalThis.__veilnoteIndexesReady = true;
}

export async function getDb(): Promise<Db> {
  const client = await getClientPromise();
  const db = client.db(process.env.MONGODB_DB || 'veilnote');
  await ensureIndexes(db);
  return db;
}
