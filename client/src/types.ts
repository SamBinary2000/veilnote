export interface AuthUser {
  id: string;
  username: string;
  email: string;
}

export type Visibility = 'public' | 'private';
export type PostStatus = 'draft' | 'published';
export type ViewMode = 'split' | 'write' | 'read';
export type FeedTab = 'mine' | 'public';

export interface ServerPost {
  id: string;
  authorId: string;
  authorUsername: string;
  visibility: Visibility;
  status: PostStatus;
  mood: string;
  tags: string[];
  title: string;
  body: string;
  encryptedPayload: string | null;
  expiresAt: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface DecryptedPost extends ServerPost {
  locked?: boolean;
}

export interface PrivatePayload {
  title: string;
  body: string;
  tags: string[];
}
