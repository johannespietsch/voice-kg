// ─── Entity & Graph types ────────────────────────────────────────────────────

export type EntityType =
  | 'person'
  | 'place'
  | 'org'
  | 'project'
  | 'event'
  | 'topic'
  | 'concept';

export type EntryClassification =
  | 'task'
  | 'relationship'
  | 'reflection'
  | 'finance'
  | 'health'
  | 'work'
  | 'personal';

export type RelationshipType =
  | 'SCHEDULED_CALL'
  | 'WORKS_ON'
  | 'KNOWS'
  | 'LOCATED_IN'
  | 'MANAGES'
  | 'REPORTS_TO'
  | 'ATTENDED'
  | 'OWNS'
  | 'COMPETING_WITH'
  | 'RELATED_TO'
  | string;

// ─── Database row types ──────────────────────────────────────────────────────

export interface Entry {
  id: string;
  user_id: string;
  transcript: string;
  audio_duration_ms: number | null;
  classification: EntryClassification[];
  created_at: string;
  confirmed_at: string | null;
}

export interface Entity {
  id: string;
  user_id: string;
  name: string;
  type: EntityType;
  aliases: string[];
  properties: Record<string, unknown>;
  embedding?: number[];
  mention_count: number;
  first_seen_at: string;
  last_seen_at: string;
  created_at: string;
}

export interface Relationship {
  id: string;
  user_id: string;
  from_entity_id: string | null;
  to_entity_id: string | null;
  type: RelationshipType;
  attributes: Record<string, unknown>;
  weight: number;
  first_seen_at: string;
  last_seen_at: string;
  source_entry_ids: string[];
}

export interface EntryEntity {
  entry_id: string;
  entity_id: string;
  role: 'subject' | 'object' | 'context' | null;
}

export interface PendingResolution {
  id: string;
  user_id: string;
  entry_id: string;
  candidate_entity_id: string;
  extracted_text: string;
  extracted_type: EntityType;
  similarity_score: number;
  created_at: string;
}

// ─── Extraction types ────────────────────────────────────────────────────────

export interface ExtractedEntity {
  text: string;
  type: EntityType;
  confidence: number;
}

export interface ExtractedRelationship {
  from: string;
  to: string;
  type: RelationshipType;
  attributes: Record<string, unknown>;
}

export interface ExtractionResult {
  entities: ExtractedEntity[];
  relationships: ExtractedRelationship[];
  classification: EntryClassification[];
  temporal_context: string;
}

export interface ResolutionCandidate {
  entity: Entity | null;
  score: number;
  action: 'merge' | 'flag' | 'create';
}

// ─── Transcription types ─────────────────────────────────────────────────────

export interface TranscriptionSegment {
  text: string;
  start: number;
  end: number;
  confidence: number;
}

export interface TranscriptionResult {
  text: string;
  segments: TranscriptionSegment[];
  averageConfidence: number;
  durationMs: number;
}

// ─── Recording state machine ─────────────────────────────────────────────────

export type RecordingState =
  | 'idle'
  | 'requesting'
  | 'recording'
  | 'stopping'
  | 'transcribing'
  | 'done'
  | 'error';

// ─── Graph stats ─────────────────────────────────────────────────────────────

export interface GraphStats {
  entityCount: number;
  relationshipCount: number;
  entryCount: number;
}

// ─── Navigation params ───────────────────────────────────────────────────────

export interface ReviewParams {
  uri: string;
  transcript: string;
  segments: TranscriptionSegment[];
  averageConfidence: number;
  durationMs: number;
}
