import type { Entry, EntryCollection, EntryType, EntryState, Signifier, Highlight, Collection } from '../types/entry';

const BASE = '';

async function request<T>(path: string, options?: RequestInit): Promise<T> {
  const res = await fetch(`${BASE}${path}`, {
    credentials: 'include',
    headers: { 'Content-Type': 'application/json', ...options?.headers },
    ...options,
  });
  if (!res.ok) {
    const text = await res.text().catch(() => res.statusText);
    throw new Error(text || `HTTP ${res.status}`);
  }
  if (res.status === 204) return undefined as T;
  return res.json() as Promise<T>;
}

// Auth
export const login = (username: string, password: string) =>
  request('/api/auth/login', { method: 'POST', body: JSON.stringify({ username, password }) });

export const logout = () =>
  request('/api/auth/logout', { method: 'POST' });

export const register = (username: string, password: string) =>
  request('/api/auth/register', { method: 'POST', body: JSON.stringify({ username, password }) });

export const checkAuth = () =>
  request<{ authenticated: boolean; username?: string }>('/api/auth/me');

export const changePassword = (currentPassword: string, newPassword: string) =>
  request('/api/auth/password', {
    method: 'PUT',
    body: JSON.stringify({ current_password: currentPassword, new_password: newPassword }),
  });

export const checkHasUsers = () =>
  request<{ first_run: boolean }>('/api/auth/first-run');

// Entries
export interface GetEntriesParams {
  collection: EntryCollection;
  date?: string;
  month?: string;
  collection_id?: number;
}

export const getEntries = (params: GetEntriesParams) => {
  const q = new URLSearchParams();
  q.set('collection', params.collection);
  if (params.date) q.set('date', params.date);
  if (params.month) q.set('month', params.month);
  if (params.collection_id !== undefined) q.set('collection_id', String(params.collection_id));
  return request<Entry[]>(`/api/entries?${q}`);
};

export interface CreateEntryData {
  collection: EntryCollection;
  collection_id?: number;
  date?: string;
  month?: string;
  type: EntryType;
  state?: EntryState;
  signifier?: Signifier;
  content: string;
  highlight?: Highlight;
  indent?: number;
  sort_order?: number;
}

export const createEntry = (data: CreateEntryData) =>
  request<Entry>('/api/entries', { method: 'POST', body: JSON.stringify(data) });

export interface UpdateEntryData {
  state?: EntryState;
  content?: string;
  signifier?: Signifier;
  highlight?: Highlight;
  indent?: number;
  sort_order?: number;
  type?: EntryType;
}

export const updateEntry = (id: number, data: UpdateEntryData) =>
  request<Entry>(`/api/entries/${id}`, { method: 'PUT', body: JSON.stringify(data) });

export const deleteEntry = (id: number) =>
  request<void>(`/api/entries/${id}`, { method: 'DELETE' });

// Migrate
export interface MigrateTarget {
  target_collection: EntryCollection;
  target_date?: string;
  target_month?: string;
  target_collection_id?: number;
}

export const migrateEntry = (id: number, target: MigrateTarget) =>
  request<Entry>(`/api/entries/${id}/migrate`, { method: 'POST', body: JSON.stringify(target) });

// Collections
export const getCollections = () =>
  request<Collection[]>('/api/collections');

export interface CreateCollectionData {
  title: string;
  type: 'future' | 'monthly' | 'custom';
  icon?: string;
  ref_month?: string;
}

export const createCollection = (data: CreateCollectionData) =>
  request<Collection>('/api/collections', { method: 'POST', body: JSON.stringify(data) });

export interface UpdateCollectionData {
  title?: string;
  icon?: string;
  archived?: boolean;
  sort_order?: number;
}

export const updateCollection = (id: number, data: UpdateCollectionData) =>
  request<Collection>(`/api/collections/${id}`, { method: 'PUT', body: JSON.stringify(data) });

export const deleteCollection = (id: number) =>
  request<void>(`/api/collections/${id}`, { method: 'DELETE' });

// Search
export interface SearchParams {
  q: string;
  type?: string;
  highlight?: string;
  state?: string;
  signifier?: string;
  from?: string;
  to?: string;
}

export interface SearchResult extends Entry {
  collection_title?: string;
}

export const search = (params: SearchParams) => {
  const q = new URLSearchParams();
  Object.entries(params).forEach(([k, v]) => { if (v) q.set(k, v); });
  return request<SearchResult[]>(`/api/search?${q}`);
};

// Stats
export const getMonthStats = (month: string) =>
  request<{ dates_with_entries: string[] }>(`/api/stats/month/${month}`);

// Export
export const exportData = (format: 'json' | 'md') => {
  const a = document.createElement('a');
  a.href = `/api/export?format=${format}`;
  a.click();
};
