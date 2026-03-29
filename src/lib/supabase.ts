import { createClient } from '@supabase/supabase-js';
import { SUPABASE_URL, SUPABASE_ANON_KEY } from './constants';
import type { Entry, Entity, Relationship, EntryEntity, PendingResolution } from './types';

export interface Database {
  public: {
    Tables: {
      entries: {
        Row: Entry;
        Insert: Omit<Entry, 'id' | 'created_at'>;
        Update: Partial<Omit<Entry, 'id' | 'user_id'>>;
      };
      entities: {
        Row: Entity;
        Insert: Omit<Entity, 'id' | 'created_at' | 'first_seen_at' | 'last_seen_at'>;
        Update: Partial<Omit<Entity, 'id' | 'user_id'>>;
      };
      relationships: {
        Row: Relationship;
        Insert: Omit<Relationship, 'id' | 'first_seen_at' | 'last_seen_at'>;
        Update: Partial<Omit<Relationship, 'id' | 'user_id'>>;
      };
      entry_entities: {
        Row: EntryEntity;
        Insert: EntryEntity;
        Update: Partial<EntryEntity>;
      };
      pending_resolutions: {
        Row: PendingResolution;
        Insert: Omit<PendingResolution, 'id' | 'created_at'>;
        Update: Partial<Omit<PendingResolution, 'id'>>;
      };
    };
  };
}

export const supabase = createClient<Database>(SUPABASE_URL, SUPABASE_ANON_KEY, {
  auth: {
    persistSession: true,
    autoRefreshToken: true,
  },
  realtime: {
    params: {
      eventsPerSecond: 10,
    },
  },
});
