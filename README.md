# VoiceKG

A voice-first personal knowledge graph for iOS and Android. Press a button, speak, and your words are transcribed **entirely on-device** — audio never leaves your phone. Confirmed notes are processed asynchronously to extract people, places, projects, and events, which are resolved against and merged into a growing graph of your life. Query that graph in plain language.

---

## How it works

```
Record → Transcribe (on-device, Whisper) → Review & confirm
  → Inngest pipeline:
      Extract entities + relationships (Claude)
      → Embed each entity (OpenAI text-embedding-3-small)
      → Resolve against existing graph (pgvector cosine similarity)
      → Write to Supabase (upsert / merge / flag)
  → Graph explorer + natural language advice (Claude, streamed)
```

The user is never blocked. Save is instant. Graph updates arrive in the background within a few seconds.

---

## Tech stack

| Layer | Choice |
|---|---|
| Framework | React Native, Expo SDK 54 (bare workflow) |
| Routing | Expo Router v6 (file-based) |
| Local STT | whisper.rn — ggml-whisper-turbo, runs fully on-device |
| Backend | Supabase — Postgres + pgvector + Edge Functions (Deno) |
| LLM | Anthropic Claude claude-sonnet-4-5 (extraction, advice) |
| Embeddings | OpenAI text-embedding-3-small (1536-dim) |
| Job queue | Inngest — serialised per-user async processing |
| Notifications | Expo Notifications (FCM + APNs) |
| State | Zustand |
| Animation | react-native-reanimated |
| Graph rendering | react-native-svg |

---

## Project structure

```
voice_ai_kg/
├── app/                        # Expo Router screens
│   ├── _layout.tsx             # Root layout — auth gate, session routing
│   ├── (tabs)/
│   │   ├── index.tsx           # Record screen (home)
│   │   ├── graph.tsx           # Graph explorer (Recent + force-layout tabs)
│   │   └── settings.tsx        # Settings, stats, pending resolutions
│   ├── review.tsx              # Transcript review modal
│   ├── advice.tsx              # Natural language query (streamed)
│   ├── auth.tsx                # Magic-link sign-in
│   ├── auth/callback.tsx       # Deep-link handler for magic-link return
│   └── onboarding.tsx          # 3-slide first-launch flow
│
├── src/
│   ├── components/
│   │   ├── RecordButton.tsx    # Animated record button (ripple, hold/toggle)
│   │   ├── Waveform.tsx        # 40-bar animated metering display
│   │   ├── TranscriptCard.tsx  # Editable transcript + confidence badge
│   │   ├── EntityPills.tsx     # Colour-coded entity chips
│   │   └── ClassificationChips.tsx
│   ├── hooks/
│   │   └── useRecording.ts     # Recording state machine + metering
│   ├── services/
│   │   ├── whisper.ts          # whisper.rn wrapper, model download, singleton
│   │   ├── extraction.ts       # Fast on-device heuristic extraction (review screen)
│   │   ├── graph.ts            # Supabase read/write helpers
│   │   └── inngest.ts          # Client-side event enqueue + entry write
│   ├── stores/
│   │   ├── recordingStore.ts   # Recording state (Zustand)
│   │   ├── graphStore.ts       # Entities, entries, realtime subscriptions
│   │   └── settingsStore.ts    # User preferences, model download progress
│   └── lib/
│       ├── types.ts            # All TypeScript interfaces
│       ├── constants.ts        # Thresholds, colours, model URL
│       └── supabase.ts         # Typed Supabase client
│
├── supabase/
│   ├── migrations/
│   │   ├── 001_extensions.sql  # uuid-ossp, pgvector
│   │   ├── 002_core_tables.sql # entries, entities, relationships, entry_entities, pending_resolutions
│   │   ├── 003_indexes.sql     # IVFFlat vector index + query indexes
│   │   ├── 004_rls.sql         # Row-level security (users see only their own data)
│   │   └── 005_match_entities_fn.sql  # match_entities() RPC, increment_mention_count()
│   └── functions/
│       ├── extract/            # Claude extraction + OpenAI embeddings
│       ├── resolve/            # Vector similarity resolution + graph writes
│       ├── ingest/             # Inngest handler (process-entry + daily cron)
│       ├── patterns/           # Proactive notifications (tasks, cadence, themes)
│       └── advice/             # Streaming RAG answer from graph context
│
├── app.json                    # Expo config (permissions, bundle IDs)
├── metro.config.js
└── .env                        # API keys (never commit)
```

---

## Prerequisites

- Node.js 18+
- [Expo CLI](https://docs.expo.dev/get-started/installation/): `npm install -g expo-cli`
- [Supabase CLI](https://supabase.com/docs/guides/cli): `brew install supabase/tap/supabase`
- [Inngest account](https://app.inngest.com) (free tier works)
- Anthropic API key
- OpenAI API key
- For iOS: Xcode 15+ with iOS 16+ simulator or device
- For Android: Android Studio with an emulator running API 33+

---

## Setup

### 1. Clone and install

```bash
git clone <repo>
cd voice_ai_kg
npm install
```

### 2. Configure environment variables

Copy `.env` and fill in your keys:

```bash
cp .env .env.local  # optional — .env is already gitignored
```

```env
EXPO_PUBLIC_SUPABASE_URL=https://your-project.supabase.co
EXPO_PUBLIC_SUPABASE_ANON_KEY=your-anon-key

# Server-side only — used in Supabase Edge Functions, never in the client bundle
ANTHROPIC_API_KEY=sk-ant-...
OPENAI_API_KEY=sk-...
INNGEST_EVENT_KEY=event-...
INNGEST_SIGNING_KEY=signkey-...
```

> **Security note:** `ANTHROPIC_API_KEY` and `OPENAI_API_KEY` are only used inside Supabase Edge Functions. They are never bundled into the mobile app.

### 3. Set up Supabase

```bash
# Link to your project
supabase link --project-ref your-project-ref

# Apply all migrations
supabase db push

# Set secrets for Edge Functions
supabase secrets set ANTHROPIC_API_KEY=sk-ant-...
supabase secrets set OPENAI_API_KEY=sk-...
supabase secrets set INNGEST_EVENT_KEY=event-...

# Deploy all Edge Functions
supabase functions deploy extract
supabase functions deploy resolve
supabase functions deploy ingest
supabase functions deploy patterns
supabase functions deploy advice
```

### 4. Configure Inngest

1. Create an Inngest app at [app.inngest.com](https://app.inngest.com)
2. Add a sync URL pointing to your deployed `ingest` Edge Function:
   `https://your-project.supabase.co/functions/v1/ingest`
3. Copy the **Event Key** and **Signing Key** into your secrets (done above)

---

## Running locally

Expo's development build is required (bare workflow — Expo Go won't work because of native modules like whisper.rn).

### iOS simulator

```bash
npx expo run:ios
```

This builds the native app and launches it in the iOS simulator. First run takes a few minutes to compile.

### Android emulator

```bash
npx expo run:android
```

Requires Android Studio with an emulator running API 33 or higher.

### Physical device

```bash
# iOS (requires Apple Developer account)
npx expo run:ios --device

# Android
npx expo run:android --device
```

### First launch

1. The app will download the Whisper model (~300 MB) on first launch — a progress bar is shown
2. Sign in with your email (magic link — no password)
3. Click the link in your email to complete sign-in
4. Grant microphone and notification permissions
5. Tap the record button and speak

---

## Key design decisions

### On-device transcription
All audio is processed locally by Whisper (ggml-turbo model, ~300 MB). The audio file never leaves the device. Only the confirmed transcript text is sent to the backend.

### Async processing
Saving an entry is instant — the entry row is written immediately and the user is returned to the record screen. Entity extraction, embedding, and graph resolution happen in the background via Inngest. The graph updates within seconds.

### Entity resolution thresholds
When a new entity is extracted, it's compared to existing entities of the same type using cosine similarity:

| Similarity | Action |
|---|---|
| ≥ 0.88 | Auto-merge into existing entity |
| 0.72 – 0.87 | Flag for user confirmation (Settings → Pending) |
| < 0.72 | Create new entity |

These thresholds are starting points and should be tuned once you have real data.

### Graph rendering cap
The force-layout graph view is capped at 150 nodes. Above this, frame rate on mobile degrades unacceptably without native-side rendering. The most-mentioned entities are shown first.

---

## Database schema (overview)

```
entries          — raw voice notes with transcript and classification
entities         — extracted nodes (person, place, org, project, event, topic, concept)
relationships    — typed edges between entities (KNOWS, WORKS_ON, SCHEDULED_CALL, ...)
entry_entities   — junction: which entities appear in which entries
pending_resolutions — ambiguous entity matches awaiting user confirmation
```

All tables have row-level security. Users can only read and write their own rows.

---

## Roadmap / known limitations

- **Whisper model download** requires an active internet connection on first launch (~300 MB)
- **Vector index** uses IVFFlat (fast to build, good up to ~100k rows). Switch to HNSW once you exceed 100k entity rows for better recall
- **Graph view** is a simple circular force layout. A proper physics simulation (d3-force) would improve readability at higher node counts
- **Advice screen** retrieves context by recency, not by semantic relevance — adding embedding-based entry retrieval would improve answer quality
- **No offline queue** — entries saved without network access aren't enqueued to Inngest. A local SQLite queue with background sync would fix this
