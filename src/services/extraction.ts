/**
 * Fast on-device extraction using a regex/keyword heuristic for the review
 * screen entity pills. Full extraction runs server-side via the Supabase
 * Edge Function after the user confirms.
 */
import type { ExtractedEntity, EntryClassification, ExtractionResult } from '../lib/types';

// Capitalised word sequences are likely names / places / orgs
const ENTITY_PATTERN = /\b([A-Z][a-z]+(?:\s+[A-Z][a-z]+)*)\b/g;

const TASK_KEYWORDS = /\b(todo|task|deadline|finish|complete|due|by|before|schedule|remind)\b/i;
const FINANCE_KEYWORDS = /\b(invoice|payment|cost|budget|price|euro|dollar|€|\$|money|pay|owe)\b/i;
const HEALTH_KEYWORDS = /\b(doctor|health|medication|exercise|sleep|diet|appointment|hospital)\b/i;
const WORK_KEYWORDS = /\b(meeting|project|client|sprint|standup|review|deploy|release|PR|bug)\b/i;
const RELATIONSHIP_KEYWORDS = /\b(met|talked|called|messaged|lunch|coffee|dinner|catch up|email)\b/i;

export function fastExtractEntities(transcript: string): ExtractedEntity[] {
  const matches = [...transcript.matchAll(ENTITY_PATTERN)];
  const seen = new Map<string, ExtractedEntity>();

  for (const match of matches) {
    const text = match[1].trim();
    if (text.length < 2) continue;
    if (!seen.has(text)) {
      seen.set(text, {
        text,
        type: guessEntityType(text, transcript),
        confidence: 0.65,
      });
    }
  }

  return [...seen.values()].slice(0, 12);
}

function guessEntityType(name: string, context: string): ExtractedEntity['type'] {
  const ctx = context.toLowerCase();
  const lower = name.toLowerCase();

  const orgSuffixes = ['inc', 'llc', 'ltd', 'corp', 'co', 'gmbh', 'bv', 'nv'];
  if (orgSuffixes.some((s) => lower.endsWith(s))) return 'org';

  const placeIndicators = /\b(in|at|from|to|near|city|street|avenue|road|country)\b/i;
  const nameContext = context.slice(
    Math.max(0, context.indexOf(name) - 30),
    context.indexOf(name) + name.length + 30,
  );
  if (placeIndicators.test(nameContext)) return 'place';

  // Single proper noun → likely person
  if (!name.includes(' ')) return 'person';

  return 'person';
}

export function fastClassify(transcript: string): EntryClassification[] {
  const classifications: EntryClassification[] = [];

  if (TASK_KEYWORDS.test(transcript)) classifications.push('task');
  if (FINANCE_KEYWORDS.test(transcript)) classifications.push('finance');
  if (HEALTH_KEYWORDS.test(transcript)) classifications.push('health');
  if (WORK_KEYWORDS.test(transcript)) classifications.push('work');
  if (RELATIONSHIP_KEYWORDS.test(transcript)) classifications.push('relationship');

  if (classifications.length === 0) classifications.push('personal');

  return classifications;
}

/**
 * Parse and validate the LLM extraction response.
 * Returns null if the response is malformed.
 */
export function parseExtractionResult(raw: string): ExtractionResult | null {
  try {
    const parsed = JSON.parse(raw);

    if (
      !Array.isArray(parsed.entities) ||
      !Array.isArray(parsed.relationships) ||
      !Array.isArray(parsed.classification) ||
      typeof parsed.temporal_context !== 'string'
    ) {
      console.error('[Extraction] Malformed response schema:', Object.keys(parsed));
      return null;
    }

    return parsed as ExtractionResult;
  } catch (err) {
    console.error('[Extraction] JSON parse failed:', err);
    return null;
  }
}
