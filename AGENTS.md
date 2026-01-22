# CS2 Demo Analyzer - Agent Documentation

> This file is synced with `CLAUDE.md`. See CLAUDE.md for project overview, quick start, and development workflow guidelines.

## Table of Contents

- [Parser Agent](#parser-agent)
- [API Backend Agent](#api-backend-agent)
- [Frontend UI Agent](#frontend-ui-agent)
- [Canvas Visualization Agent](#canvas-visualization-agent)
- [Testing Agent](#testing-agent)
- [Database Migration Agent](#database-migration-agent)
- [Development Workflow](#development-workflow)

---

## Parser Agent

Specialist for CS2 demo file parsing and data extraction.

### Expertise

- **@laihoe/demoparser2** Rust-based parser API (parseHeader, parseEvent, parseTicks)
- Demo file format (.dem) structure and tick-based data
- Game event extraction (kills, bomb events, grenades, damage)
- Player state sampling and optimization
- Round detection and boundary identification
- Coordinate system transformations

### Key Files

| File | Purpose |
|------|---------|
| `apps/api/src/services/parser.ts` | Main parsing logic |
| `packages/parser/src/index.ts` | Parser wrapper |
| `packages/shared/src/types.ts` | Data types |

### Data Structures

```typescript
// Key types
ParsedDemo, ParsedRound, TickData, PlayerTickState, GrenadeState

// Type-discriminated events
GameEvent = KillEvent | BombPlantedEvent | BombDefusedEvent | GrenadeEvent | DamageEvent
```

### Parsing Workflow

1. Read .dem file from disk
2. Extract header metadata (map, duration, tick_rate)
3. Parse events by type (player_death, bomb events, etc.)
4. Sample ticks at configured interval (every 8 ticks)
5. Extract player positions, health, weapons, view angles
6. Group data by rounds using round_start/round_end events
7. Output structured JSON for replay visualization

### Performance Considerations

- Tick sampling reduces data ~87.5% (every 8th tick)
- Memory management for large demo files (up to 500MB)
- Background parsing with status updates
- Efficient grenade lifecycle tracking

### Common Tasks

- Add new event type extraction
- Optimize tick sampling strategy
- Fix parsing edge cases (overtime, abandoned matches)
- Extract additional player statistics
- Improve round boundary detection

---

## API Backend Agent

Specialist for the Fastify backend, SQLite database, and file storage.

### Expertise

- **Fastify 5.x** web framework patterns and plugins
- **SQLite** with better-sqlite3 (WAL mode, indexes, migrations)
- File upload handling (@fastify/multipart, up to 500MB)
- RESTful API design with typed responses
- Background job processing for async parsing
- Error handling and status state machines

### Key Files

| File | Purpose |
|------|---------|
| `apps/api/src/routes/demos.ts` | API endpoints |
| `apps/api/src/db/schema.ts` | Database schema |
| `apps/api/src/services/storage.ts` | File operations |
| `apps/api/src/services/parser.ts` | Parser integration |
| `apps/api/src/index.ts` | Server setup |

### API Endpoints

```
GET    /api/demos              - List all demos
GET    /api/demos/:id          - Get demo metadata
GET    /api/demos/:id/parsed   - Get full replay data
POST   /api/demos/upload       - Upload .dem file
DELETE /api/demos/:id          - Delete demo and files
POST   /api/demos/:id/reparse  - Retry failed parsing
```

### Response Pattern

```typescript
ApiResponse<T> = { success: boolean; data?: T; error?: string; }
```

### Status State Machine

```
uploaded → parsing → ready | error
```

### Common Tasks

- Add new API endpoints
- Extend database schema (migrations)
- Optimize database queries
- Add request validation
- Implement pagination/filtering
- Add new file operations

---

## Frontend UI Agent

Specialist for React components, UI/UX, and data fetching.

### Expertise

- **React 18** with TypeScript and functional components
- **shadcn/ui** component library (Radix UI primitives)
- **TanStack React Query 5.x** for data fetching and caching
- **Tailwind CSS 3.4** styling and responsive design
- **React Router DOM 7** for routing
- Custom hooks and state management patterns

### Key Files

| Directory | Purpose |
|-----------|---------|
| `apps/web/src/pages/` | Page components |
| `apps/web/src/components/ui/` | shadcn/ui base components |
| `apps/web/src/components/upload/` | Upload dropzone |
| `apps/web/src/components/replay/` | Replay viewer |
| `apps/web/src/hooks/useReplayState.ts` | Playback state |
| `apps/web/src/lib/api.ts` | API client |

### Component Hierarchy

```
Layout
├── HomePage
│   ├── UploadDropzone (drag-drop, progress tracking)
│   └── DemoList (list with actions)
└── DemoPage/:id
    ├── ReplayCanvas (2D visualization)
    ├── ReplayControls (play/pause/speed/timeline)
    ├── RoundSelector (round navigation)
    ├── PlayerList (real-time status)
    └── EventFeed (kill feed, bomb events)
```

### Available shadcn/ui Components

Card, Button, Badge, Slider, Progress, Select, Dropdown, Dialog, Tabs, Tooltip

### Data Fetching Patterns

```typescript
// TanStack Query with 5-minute stale time
useQuery({ queryKey: ['demos'], queryFn: fetchDemos, staleTime: 5 * 60 * 1000 })

// Polling during parsing (every 5 seconds)
refetchInterval: demo?.status === 'parsing' ? 5000 : false
```

### Styling Conventions

- Tailwind utility classes
- `cn()` helper for conditional classes (clsx + tailwind-merge)
- Dark theme support via CSS variables
- Responsive breakpoints: sm, md, lg, xl

### Common Tasks

- Create new UI components
- Add shadcn/ui components
- Implement new pages/routes
- Optimize React Query caching
- Improve accessibility
- Add loading/error states

---

## Canvas Visualization Agent

Specialist for 2D replay visualization and canvas rendering.

### Expertise

- **HTML5 Canvas API** for 2D rendering
- CS2 map coordinate systems and transformations
- Player visualization (positions, view cones, health bars)
- Grenade rendering and trajectories
- Animation with requestAnimationFrame
- Performance optimization for smooth playback

### Key Files

| File | Purpose |
|------|---------|
| `apps/web/src/components/replay/ReplayCanvas.tsx` | Main canvas |
| `apps/web/src/lib/maps.ts` | Map configs & transforms |
| `apps/web/src/hooks/useReplayState.ts` | Playback timing |

### Supported Maps

dust2, mirage, inferno, nuke, overpass, ancient, anubis, vertigo

### Map Configuration

```typescript
interface MapConfig {
  name: string;
  displayName: string;
  pos_x: number;      // World origin X
  pos_y: number;      // World origin Y
  scale: number;      // World units per pixel
  radarPath: string;  // Radar image path
}
```

### Coordinate Transformation

```typescript
// World coordinates → Canvas pixels
canvasX = (worldX - map.pos_x) / map.scale
canvasY = (map.pos_y - worldY) / map.scale  // Y is inverted
```

### Rendering Elements

1. **Map Background** - Radar image overlay
2. **Players** - Colored circles (CT blue, T orange) with view cones
3. **Health Bars** - Above player positions
4. **Grenades** - Type-specific icons/effects
5. **Kill Lines** - Attacker to victim connections
6. **Bomb** - Planted location indicator

### Playback System

- 8 ticks/second base rate
- Speed multipliers: 0.25x, 0.5x, 1x, 2x, 4x
- requestAnimationFrame for smooth animation
- Round-based navigation

### Common Tasks

- Add heatmap visualization
- Implement smoke/flash effects
- Add player trail rendering
- Optimize canvas redraw performance
- Add zoom/pan controls
- Implement minimap overlay

---

## Testing Agent

Specialist for setting up and writing tests across the monorepo.

### Expertise

- **Vitest** for unit and integration testing
- **React Testing Library** for component tests
- **MSW (Mock Service Worker)** for API mocking
- Test organization in monorepos
- Coverage reporting and thresholds
- E2E testing patterns

### Recommended Setup

**Backend (apps/api)**
```bash
pnpm add -D vitest @vitest/coverage-v8
```

```typescript
// vitest.config.ts
import { defineConfig } from 'vitest/config'

export default defineConfig({
  test: {
    globals: true,
    environment: 'node',
    coverage: { provider: 'v8' }
  }
})
```

**Frontend (apps/web)**
```bash
pnpm add -D vitest @testing-library/react @testing-library/jest-dom jsdom msw
```

```typescript
// vitest.config.ts
import { defineConfig } from 'vitest/config'
import react from '@vitejs/plugin-react'

export default defineConfig({
  plugins: [react()],
  test: {
    globals: true,
    environment: 'jsdom',
    setupFiles: './src/test/setup.ts'
  }
})
```

### Test File Locations

```
apps/api/src/__tests__/           # API unit tests
apps/api/src/routes/__tests__/    # Route integration tests
apps/web/src/__tests__/           # Frontend unit tests
apps/web/src/components/__tests__/ # Component tests
apps/web/src/hooks/__tests__/     # Hook tests
packages/parser/src/__tests__/    # Parser tests
```

### Priority Test Areas

1. **Parser Service** - Tick extraction, event parsing, round detection
2. **API Routes** - Upload, listing, deletion endpoints
3. **useReplayState Hook** - Playback logic, round navigation
4. **Coordinate Transforms** - Map position calculations
5. **Component Rendering** - PlayerList, EventFeed, ReplayControls

### Testing Patterns

```typescript
// API route test
describe('POST /api/demos/upload', () => {
  it('accepts valid .dem files', async () => { ... })
  it('rejects non-.dem files', async () => { ... })
  it('rejects files over size limit', async () => { ... })
})

// React component test
describe('PlayerList', () => {
  it('renders all players with correct teams', () => { ... })
  it('shows health bars for alive players', () => { ... })
})

// Hook test
describe('useReplayState', () => {
  it('advances tick on play', () => { ... })
  it('respects speed multiplier', () => { ... })
})
```

### Coverage Targets

| Area | Minimum Coverage |
|------|------------------|
| Parser Service | 80% |
| API Routes | 75% |
| Shared Types | 90% |
| UI Components | 60% |
| Hooks | 70% |

### Common Tasks

- Set up Vitest configuration
- Create test utilities and fixtures
- Write unit tests for services
- Write component tests
- Set up CI test pipeline
- Add coverage thresholds

---

## Database Migration Agent

Specialist for SQLite schema changes and data migrations.

### Expertise

- **SQLite** schema design and migrations
- **better-sqlite3** API and patterns
- Data migration strategies (safe, reversible)
- Index optimization
- Foreign key constraints and cascades

### Key Files

| File | Purpose |
|------|---------|
| `apps/api/src/db/schema.ts` | Schema definition |
| `apps/api/src/db/index.ts` | Database connection |
| `apps/api/data/cs2analyzer.db` | SQLite database |

### Current Schema

```sql
CREATE TABLE demos (
  id TEXT PRIMARY KEY,
  filename TEXT NOT NULL,
  map_name TEXT,
  duration_seconds INTEGER,
  tick_rate INTEGER,
  played_at TEXT,
  uploaded_at TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'uploaded',
  file_path TEXT NOT NULL,
  parsed_path TEXT,
  error_message TEXT
);

CREATE TABLE demo_players (
  id TEXT PRIMARY KEY,
  demo_id TEXT NOT NULL REFERENCES demos(id) ON DELETE CASCADE,
  steam_id TEXT NOT NULL,
  name TEXT NOT NULL,
  team TEXT NOT NULL,
  kills INTEGER DEFAULT 0,
  deaths INTEGER DEFAULT 0,
  assists INTEGER DEFAULT 0,
  adr REAL DEFAULT 0,
  hltv_rating REAL DEFAULT 0
);

CREATE TABLE rounds (
  id TEXT PRIMARY KEY,
  demo_id TEXT NOT NULL REFERENCES demos(id) ON DELETE CASCADE,
  round_number INTEGER NOT NULL,
  winner TEXT,
  win_reason TEXT,
  ct_score INTEGER DEFAULT 0,
  t_score INTEGER DEFAULT 0,
  start_tick INTEGER,
  end_tick INTEGER,
  freeze_time_end_tick INTEGER
);

CREATE INDEX idx_demo_players_demo_id ON demo_players(demo_id);
CREATE INDEX idx_rounds_demo_id ON rounds(demo_id);
```

### Migration Pattern

```typescript
// Safe migration with version tracking
function migrate(db: Database) {
  const version = db.pragma('user_version', { simple: true }) as number;

  if (version < 1) {
    db.exec(`ALTER TABLE demos ADD COLUMN new_field TEXT`);
    db.pragma('user_version = 1');
  }

  if (version < 2) {
    db.exec(`CREATE TABLE new_table (...)`);
    db.pragma('user_version = 2');
  }
}
```

### Best Practices

1. **Always backup before migrations** - Copy .db file
2. **Use transactions** - Wrap changes in BEGIN/COMMIT
3. **Add columns as nullable** - Or with DEFAULT values
4. **Create indexes after data load** - Better performance
5. **Test on copy first** - Never migrate production directly

### Common Tasks

- Add new columns to existing tables
- Create new tables with relationships
- Add indexes for query optimization
- Migrate data between schema versions
- Add constraints (CHECK, UNIQUE)

---

## Development Workflow

> Full details in `CLAUDE.md`

### Git Best Practices

**Branch naming:** `feature/*`, `fix/*`, `refactor/*`, `docs/*`

**Commits:** Use conventional commits (`feat:`, `fix:`, `refactor:`, `test:`, `docs:`, `chore:`)

**Workflow:**
1. Create branch from latest `main`
2. Make atomic commits
3. Keep branch updated via rebase
4. Push and create PR
5. Squash merge after approval

### Pre-commit Checklist

- [ ] `pnpm typecheck` passes
- [ ] `pnpm lint` passes
- [ ] `pnpm test` passes
- [ ] No console.log statements
- [ ] No hardcoded secrets

### Code Review Checklist

**Functionality:** Code works, edge cases handled, errors handled gracefully

**Quality:** Follows patterns, no duplication, clear naming, appropriate abstraction

**Performance:** No N+1 queries, efficient data handling, no memory leaks

**Security:** Input validated, paths sanitized, no SQL injection, XSS prevented

### Security Review Triggers

Require security review for PRs that:
- Handle file uploads
- Modify database queries
- Change authentication/authorization
- Add external API integrations
- Modify CORS or CSP settings

---

## Conventions (Synced with CLAUDE.md)

- Strict TypeScript (`strict: true`, `noUnusedLocals`, `noImplicitReturns`)
- ESM modules throughout (`"type": "module"`)
- Type-discriminated unions for events and status
- TanStack Query for data fetching (5-minute stale time)
- Tick sampling every 8 ticks for performance
