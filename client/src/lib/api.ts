import type { AuthUser, PostStatus, ServerPost, Visibility } from '../types';

export interface ApiTelemetry {
  requestCount: number;
  lastEndpoint: string;
  lastStatus: number | null;
}

const DEFAULT_API_BASE = (import.meta.env.VITE_API_BASE_URL || '').replace(/\/+$/, '');

export function getDefaultApiBase(): string {
  return DEFAULT_API_BASE;
}

export class ApiClient {
  private baseUrl: string;
  private token: string | null = null;
  private onTelemetry?: (t: ApiTelemetry) => void;
  private telemetry: ApiTelemetry = {
    requestCount: 0,
    lastEndpoint: 'none',
    lastStatus: null
  };

  constructor(baseUrl: string, onTelemetry?: (t: ApiTelemetry) => void) {
    this.baseUrl = baseUrl.replace(/\/+$/, '');
    this.onTelemetry = onTelemetry;
  }

  setBaseUrl(url: string): void {
    this.baseUrl = url.replace(/\/+$/, '');
  }

  getBaseUrl(): string {
    return this.baseUrl;
  }

  setToken(token: string | null): void {
    this.token = token;
  }

  private async request<T>(path: string, init: RequestInit = {}): Promise<T> {
    if (!this.baseUrl) {
      throw new Error('API Base URL is not set. Enter your Vercel API URL (e.g. https://your-api.vercel.app).');
    }

    const headers: Record<string, string> = {
      'Content-Type': 'application/json',
      ...(init.headers as Record<string, string> | undefined)
    };
    if (this.token) {
      headers.Authorization = `Bearer ${this.token}`;
    }

    const response = await fetch(`${this.baseUrl}${path}`, {
      ...init,
      headers,
      credentials: 'omit',
      referrerPolicy: 'no-referrer'
    });

    this.telemetry = {
      requestCount: this.telemetry.requestCount + 1,
      lastEndpoint: path,
      lastStatus: response.status
    };
    this.onTelemetry?.(this.telemetry);

    const data = (await response.json().catch(() => ({}))) as { error?: string } & T;
    if (!response.ok) {
      throw new Error(data.error || `Request failed (${response.status})`);
    }
    return data;
  }

  register(input: { username: string; email: string; password: string }) {
    return this.request<{ token: string; user: AuthUser }>('/api/auth/register', {
      method: 'POST',
      body: JSON.stringify(input)
    });
  }

  login(input: { identifier: string; password: string }) {
    return this.request<{ token: string; user: AuthUser }>('/api/auth/login', {
      method: 'POST',
      body: JSON.stringify(input)
    });
  }

  listPosts(scope: 'all' | 'mine' | 'public' = 'all') {
    return this.request<{ posts: ServerPost[] }>(`/api/posts?scope=${scope}`);
  }

  createPost(input: {
    visibility: Visibility;
    status: PostStatus;
    mood: string;
    tags: string[];
    title: string;
    body: string;
    encryptedPayload: string | null;
    ttlMinutes: number | null;
  }) {
    return this.request<{ post: ServerPost }>('/api/posts', {
      method: 'POST',
      body: JSON.stringify(input)
    });
  }

  updatePost(
    id: string,
    input: {
      visibility?: Visibility;
      status?: PostStatus;
      mood?: string;
      tags?: string[];
      title?: string;
      body?: string;
      encryptedPayload?: string | null;
      ttlMinutes?: number | null | 'keep';
    }
  ) {
    return this.request<{ post: ServerPost }>(`/api/posts/${id}`, {
      method: 'PATCH',
      body: JSON.stringify(input)
    });
  }

  deletePost(id: string) {
    return this.request<{ deleted: boolean; id: string }>(`/api/posts/${id}`, {
      method: 'DELETE'
    });
  }
}
