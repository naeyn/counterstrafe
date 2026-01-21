# CounterStrafe

A web application for uploading, parsing, and visualizing Counter-Strike 2 demo files (.dem).

## Quick Start

```bash
pnpm install      # Install dependencies
pnpm dev          # Run both API and web in parallel
pnpm dev:api      # Backend only (port 3001)
pnpm dev:web      # Frontend only (port 5173)
pnpm build        # Build all packages
pnpm typecheck    # Type check all packages
pnpm test         # Run all tests
pnpm lint         # Run linting
```

## Project Structure

```
apps/
  api/              # Fastify backend (SQLite, file storage)
  web/              # React frontend (Vite, Tailwind, shadcn/ui)
packages/
  shared/           # Shared TypeScript types
  parser/           # Demo parsing wrapper (@laihoe/demoparser2)
```

## Tech Stack

- **Frontend**: React 18, TypeScript, Vite, Tailwind CSS, shadcn/ui, TanStack React Query
- **Backend**: Fastify 5, better-sqlite3, @fastify/multipart
- **Parser**: @laihoe/demoparser2 (Rust-based CS2 demo parser)
- **Testing**: Vitest, React Testing Library, MSW

## Key Files by Domain

| Domain | Primary Files |
|--------|---------------|
| Demo Parsing | `apps/api/src/services/parser.ts` |
| API Routes | `apps/api/src/routes/demos.ts` |
| Database | `apps/api/src/db/schema.ts` |
| Canvas Rendering | `apps/web/src/components/replay/ReplayCanvas.tsx` |
| Replay Playback | `apps/web/src/hooks/useReplayState.ts` |
| Map Coordinates | `apps/web/src/lib/maps.ts` |
| Shared Types | `packages/shared/src/types.ts` |

## API Endpoints

```
GET    /api/demos              List all demos
GET    /api/demos/:id          Get demo metadata
GET    /api/demos/:id/parsed   Get full replay data
POST   /api/demos/upload       Upload .dem file (max 500MB)
DELETE /api/demos/:id          Delete demo
POST   /api/demos/:id/reparse  Retry parsing
```

## Database Schema

- `demos` - Demo metadata and status (uploaded → parsing → ready | error)
- `demo_players` - Player statistics per demo
- `rounds` - Round data with scores and tick ranges

---

## Development Workflow

### Git Best Practices

#### Branch Strategy

```
main              # Production-ready code, protected
├── feature/*     # New features (feature/add-heatmap)
├── fix/*         # Bug fixes (fix/player-position-sync)
├── refactor/*    # Code improvements (refactor/optimize-parser)
└── docs/*        # Documentation updates (docs/api-reference)
```

#### Commit Convention

Use conventional commits for clear history:

```
feat: add round timeline visualization
fix: correct player position interpolation
refactor: extract coordinate transform utils
test: add parser service unit tests
docs: update API endpoint documentation
chore: upgrade dependencies
```

#### Workflow

1. **Create branch** from latest `main`
   ```bash
   git checkout main && git pull
   git checkout -b feature/your-feature
   ```

2. **Make atomic commits** - each commit should be a logical unit
   ```bash
   git add -p                    # Stage selectively
   git commit -m "feat: ..."    # Descriptive message
   ```

3. **Keep branch updated**
   ```bash
   git fetch origin
   git rebase origin/main       # Prefer rebase over merge
   ```

4. **Push and create PR**
   ```bash
   git push -u origin feature/your-feature
   ```

5. **After review approval**, squash merge to main

#### Pre-commit Checklist

- [ ] `pnpm typecheck` passes
- [ ] `pnpm lint` passes
- [ ] `pnpm test` passes
- [ ] No console.log statements left
- [ ] No hardcoded secrets or credentials

---

### Testing Guidelines

#### Test Structure

```
apps/api/src/__tests__/           # API unit tests
apps/api/src/routes/__tests__/    # Route integration tests
apps/web/src/__tests__/           # Frontend unit tests
apps/web/src/components/__tests__/ # Component tests
apps/web/src/hooks/__tests__/     # Hook tests
packages/parser/src/__tests__/    # Parser tests
```

#### Testing Priorities

1. **Critical Path** - Parser service, API routes, replay state
2. **Data Integrity** - Database operations, file handling
3. **User Interactions** - Components, hooks, event handlers

#### Test Patterns

```typescript
// Unit test - pure function
describe('coordinateTransform', () => {
  it('converts game coords to canvas coords', () => {
    const result = gameToCanvas({ x: 100, y: 200 }, mapConfig)
    expect(result).toEqual({ x: 150, y: 300 })
  })
})

// Integration test - API endpoint
describe('POST /api/demos/upload', () => {
  it('accepts valid .dem files', async () => {
    const response = await app.inject({
      method: 'POST',
      url: '/api/demos/upload',
      payload: createMultipartPayload(validDemoBuffer)
    })
    expect(response.statusCode).toBe(200)
  })

  it('rejects files over size limit', async () => { ... })
  it('rejects non-.dem files', async () => { ... })
})

// Component test
describe('PlayerList', () => {
  it('renders all players with correct teams', () => {
    render(<PlayerList players={mockPlayers} />)
    expect(screen.getByText('Player1')).toBeInTheDocument()
  })
})
```

#### Coverage Targets

| Area | Minimum Coverage |
|------|------------------|
| Parser Service | 80% |
| API Routes | 75% |
| Shared Types | 90% |
| UI Components | 60% |
| Hooks | 70% |

---

### Code Review Process

#### Before Requesting Review

1. Self-review your diff
2. Ensure all checks pass
3. Write clear PR description with context
4. Link related issues

#### PR Description Template

```markdown
## Summary
Brief description of changes

## Changes
- Added X
- Modified Y
- Removed Z

## Testing
- [ ] Unit tests added/updated
- [ ] Manual testing completed
- [ ] Edge cases considered

## Screenshots (if UI changes)
Before/After screenshots
```

#### Review Checklist

**Functionality**
- [ ] Code does what PR description says
- [ ] Edge cases handled
- [ ] Error states handled gracefully

**Code Quality**
- [ ] Follows existing patterns
- [ ] No code duplication
- [ ] Clear naming
- [ ] Appropriate abstraction level

**Performance**
- [ ] No obvious N+1 queries
- [ ] Large data sets handled efficiently
- [ ] No memory leaks (event listeners cleaned up)

**Security** (see Security Audit section)

---

### Security Audit

#### Input Validation

- [ ] File uploads validated (type, size, content)
- [ ] User input sanitized before database queries
- [ ] Path traversal prevention on file operations
- [ ] Request body size limits enforced

#### Authentication & Authorization

- [ ] Sensitive endpoints protected (if applicable)
- [ ] No secrets in client-side code
- [ ] Environment variables for sensitive config

#### Data Security

- [ ] No sensitive data in logs
- [ ] SQL injection prevention (parameterized queries)
- [ ] XSS prevention (React's default escaping)
- [ ] CORS configured appropriately

#### File Handling

```typescript
// GOOD - Validated file type and path
const safePath = path.join(UPLOAD_DIR, path.basename(filename))
if (!filename.endsWith('.dem')) throw new Error('Invalid file type')

// BAD - Path traversal vulnerability
const unsafePath = path.join(UPLOAD_DIR, userInput) // Could be ../../../etc/passwd
```

#### Common Vulnerabilities to Check

| Risk | Prevention |
|------|------------|
| Path Traversal | Use `path.basename()`, validate paths |
| SQL Injection | Use parameterized queries (better-sqlite3 does this) |
| XSS | React escapes by default; avoid `dangerouslySetInnerHTML` |
| File Upload Abuse | Validate extension, MIME type, file size |
| DoS | Rate limiting, request size limits |
| Information Disclosure | Don't expose stack traces in production |

#### Security Review Triggers

Require security review for PRs that:
- Handle file uploads
- Modify database queries
- Change authentication/authorization
- Add external API integrations
- Modify CORS or CSP settings

---

## Conventions

- Strict TypeScript (`strict: true`, `noUnusedLocals`, `noImplicitReturns`)
- ESM modules throughout (`"type": "module"`)
- Type-discriminated unions for events and status
- TanStack Query for data fetching (5-minute stale time)
- Tick sampling every 8 ticks for performance

---

## Agent Documentation

See `AGENTS.md` for specialized agent documentation covering:
- Demo parsing and tick extraction
- Backend API and database operations
- UI components and React patterns
- Canvas rendering and coordinate transforms
- Testing setup and patterns
- Database migrations
