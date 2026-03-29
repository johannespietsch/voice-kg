import { create } from 'zustand';
import { supabase } from '../lib/supabase';
import type { Entry, Entity, Relationship, PendingResolution, GraphStats } from '../lib/types';
import type { RealtimeChannel } from '@supabase/supabase-js';

interface GraphStore {
  recentEntries: Entry[];
  entities: Entity[];
  relationships: Relationship[];
  pendingResolutions: PendingResolution[];
  graphStats: GraphStats;
  isLoading: boolean;
  subscription: RealtimeChannel | null;

  loadRecentEntries: () => Promise<void>;
  loadEntities: () => Promise<void>;
  loadRelationships: () => Promise<void>;
  loadPendingResolutions: () => Promise<void>;
  loadGraphStats: () => Promise<void>;
  confirmResolution: (
    pendingId: string,
    action: 'merge' | 'create',
    existingEntityId?: string,
  ) => Promise<void>;
  subscribeToUpdates: (userId: string) => void;
  unsubscribe: () => void;
}

export const useGraphStore = create<GraphStore>((set, get) => ({
  recentEntries: [],
  entities: [],
  relationships: [],
  pendingResolutions: [],
  graphStats: { entityCount: 0, relationshipCount: 0, entryCount: 0 },
  isLoading: false,
  subscription: null,

  loadRecentEntries: async () => {
    const { data, error } = await supabase
      .from('entries')
      .select('*')
      .order('created_at', { ascending: false })
      .limit(20);
    if (!error && data) set({ recentEntries: data });
  },

  loadEntities: async () => {
    const { data, error } = await supabase
      .from('entities')
      .select('*')
      .order('mention_count', { ascending: false })
      .limit(150);
    if (!error && data) set({ entities: data });
  },

  loadRelationships: async () => {
    const { data, error } = await supabase
      .from('relationships')
      .select('*')
      .order('weight', { ascending: false })
      .limit(300);
    if (!error && data) set({ relationships: data });
  },

  loadPendingResolutions: async () => {
    const { data, error } = await supabase
      .from('pending_resolutions')
      .select('*')
      .order('created_at', { ascending: false });
    if (!error && data) set({ pendingResolutions: data });
  },

  loadGraphStats: async () => {
    const [entries, entities, relationships] = await Promise.all([
      supabase.from('entries').select('id', { count: 'exact', head: true }),
      supabase.from('entities').select('id', { count: 'exact', head: true }),
      supabase.from('relationships').select('id', { count: 'exact', head: true }),
    ]);
    set({
      graphStats: {
        entryCount: entries.count ?? 0,
        entityCount: entities.count ?? 0,
        relationshipCount: relationships.count ?? 0,
      },
    });
  },

  confirmResolution: async (pendingId, action, existingEntityId) => {
    const pending = get().pendingResolutions.find((r) => r.id === pendingId);
    if (!pending) return;

    if (action === 'merge' && existingEntityId) {
      // Merge: update existing entity mention count, delete pending
      await supabase
        .from('entities')
        .update({
          mention_count: supabase.rpc('increment_mention_count' as never, {
            entity_id: existingEntityId,
          }) as never,
          last_seen_at: new Date().toISOString(),
        })
        .eq('id', existingEntityId);
    }

    await supabase.from('pending_resolutions').delete().eq('id', pendingId);

    set((prev) => ({
      pendingResolutions: prev.pendingResolutions.filter((r) => r.id !== pendingId),
    }));
  },

  subscribeToUpdates: (userId: string) => {
    const existing = get().subscription;
    if (existing) existing.unsubscribe();

    const channel = supabase
      .channel(`user-updates-${userId}`)
      .on(
        'postgres_changes',
        { event: 'INSERT', schema: 'public', table: 'entries', filter: `user_id=eq.${userId}` },
        () => get().loadRecentEntries(),
      )
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'entities', filter: `user_id=eq.${userId}` },
        () => {
          get().loadEntities();
          get().loadGraphStats();
        },
      )
      .on(
        'postgres_changes',
        {
          event: 'INSERT',
          schema: 'public',
          table: 'pending_resolutions',
          filter: `user_id=eq.${userId}`,
        },
        () => get().loadPendingResolutions(),
      )
      .subscribe();

    set({ subscription: channel });
  },

  unsubscribe: () => {
    const sub = get().subscription;
    if (sub) sub.unsubscribe();
    set({ subscription: null });
  },
}));
