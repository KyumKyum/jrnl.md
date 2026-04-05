export type EntryCollection = 'daily' | 'monthly' | 'future' | 'custom';
export type EntryType = 'task' | 'event' | 'note';
export type EntryState = 'open' | 'complete' | 'migrated' | 'scheduled' | 'irrelevant';
export type Signifier = '' | 'priority' | 'inspiration';
export type Highlight = null | 'warm' | 'cool';

export interface Entry {
  id: number;
  user_id: number;
  collection: EntryCollection;
  collection_id?: number;
  date?: string;
  month?: string;
  type: EntryType;
  state: EntryState;
  signifier: Signifier;
  content: string;
  highlight: Highlight;
  indent: number;
  sort_order: number;
  migrated_to?: number;
  migrated_from?: number;
  created_at: string;
  updated_at: string;
}

export interface Collection {
  id: number;
  user_id: number;
  title: string;
  type: 'future' | 'monthly' | 'custom';
  icon?: string;
  ref_month?: string;
  archived: boolean;
  sort_order: number;
  created_at: string;
}
