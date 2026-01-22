# CounterStrafe

A powerful web application for analyzing Counter-Strike 2 demo files. Upload your `.dem` files and get detailed insights into player performance, team tactics, economy management, and more.

![License](https://img.shields.io/badge/license-MIT-blue.svg)
![TypeScript](https://img.shields.io/badge/TypeScript-5.7-blue)
![React](https://img.shields.io/badge/React-18-61dafb)
![Fastify](https://img.shields.io/badge/Fastify-5-black)

## Features

### 2D Replay Viewer
- Interactive map visualization with player positions, view cones, and health bars
- Playback controls with variable speed (0.25x - 4x)
- Round navigation and timeline scrubbing
- Live kill feed with headshots, wallbangs, and multi-kills
- Grenade effects (smokes, flashes, molotovs) and death markers
- Support for all competitive maps

### Player Statistics
- Kills, deaths, assists, and K/D ratio
- ADR (Average Damage per Round)
- HLTV 2.0 rating calculation
- Opening duel statistics
- Clutch performance tracking

### Economy Analysis
- Round-by-round economy tracking
- Buy pattern visualization
- Equipment value graphs
- Team economy comparison

### Tactical Analysis
- Play pattern detection (A/B executes, mid splits, eco rushes)
- Player role classification (Entry, AWP, Support, Lurk, IGL)
- Mid-round decision analysis
- Territory control heatmaps

### Utility Analysis
- Smoke coverage maps
- Flash effectiveness metrics
- Grenade usage heatmaps
- Utility damage tracking

### Coach Review System
- Flag specific moments for review
- Categorized review queue
- Threaded discussions on flags
- Status tracking (reviewed, needs discussion, etc.)

## Quick Start

### Prerequisites
- Node.js 20+
- pnpm 9+

### Installation

```bash
# Clone the repository
git clone https://github.com/yourusername/counterstrafe.git
cd counterstrafe

# Install dependencies
pnpm install

# Start development servers
pnpm dev
```

The web app will be available at `http://localhost:5173` and the API at `http://localhost:3001`.

### Available Scripts

```bash
pnpm dev          # Run both API and web in parallel
pnpm dev:api      # Backend only (port 3001)
pnpm dev:web      # Frontend only (port 5173)
pnpm build        # Build all packages
pnpm typecheck    # Type check all packages
pnpm test         # Run all tests
pnpm lint         # Run linting
```

## Tech Stack

### Frontend
- **React 18** - UI framework
- **TypeScript** - Type-safe JavaScript
- **Vite** - Fast build tool
- **Tailwind CSS** - Utility-first styling
- **shadcn/ui** - Premium component library
- **TanStack Query** - Data fetching and caching
- **React Router** - Client-side routing

### Backend
- **Fastify 5** - High-performance web framework
- **SQLite** - Embedded database (via better-sqlite3)
- **@laihoe/demoparser2** - Rust-based CS2 demo parser

### Tooling
- **pnpm** - Fast, disk-efficient package manager
- **Vitest** - Unit testing framework
- **ESLint** - Code linting
- **TypeScript** - Static type checking

## Project Structure

```
counterstrafe/
├── apps/
│   ├── api/                 # Fastify backend
│   │   ├── src/
│   │   │   ├── db/          # Database schema and queries
│   │   │   ├── routes/      # API route handlers
│   │   │   └── services/    # Business logic (parser, analysis)
│   │   └── data/            # SQLite database and uploads
│   │
│   └── web/                 # React frontend
│       ├── src/
│       │   ├── components/  # React components
│       │   │   ├── ui/      # shadcn components
│       │   │   ├── replay/  # 2D replay viewer
│       │   │   ├── analysis/# Analysis panels
│       │   │   └── upload/  # Upload dropzone
│       │   ├── hooks/       # Custom React hooks
│       │   ├── lib/         # Utilities and helpers
│       │   └── pages/       # Page components
│       └── public/          # Static assets (map images)
│
└── packages/
    ├── shared/              # Shared TypeScript types
    └── parser/              # Demo parsing wrapper
```

## API Reference

### Demos

| Method | Endpoint | Description |
|--------|----------|-------------|
| `GET` | `/api/demos` | List all uploaded demos |
| `GET` | `/api/demos/:id` | Get demo metadata |
| `GET` | `/api/demos/:id/parsed` | Get full replay data |
| `POST` | `/api/demos/upload` | Upload a .dem file (max 500MB) |
| `DELETE` | `/api/demos/:id` | Delete a demo |
| `POST` | `/api/demos/:id/reparse` | Retry parsing a demo |

### Analysis

| Method | Endpoint | Description |
|--------|----------|-------------|
| `GET` | `/api/demos/:id/analysis` | Get match statistics |
| `GET` | `/api/demos/:id/patterns` | Get tactical patterns |
| `GET` | `/api/demos/:id/roles` | Get player role assignments |
| `GET` | `/api/demos/:id/decisions` | Get decision analysis |

### Review System

| Method | Endpoint | Description |
|--------|----------|-------------|
| `GET` | `/api/demos/:id/review-flags` | Get review flags |
| `POST` | `/api/demos/:id/review-flags` | Create a review flag |
| `PATCH` | `/api/demos/:id/review-flags/:flagId` | Update a flag |
| `POST` | `/api/demos/:id/review-flags/:flagId/replies` | Add a reply |

## Adding Map Radar Images

> **Note:** Map radar images are not included in this repository due to copyright. You'll need to provide your own radar images for the 2D replay viewer to display map backgrounds.

To enable the 2D map display, add radar images for each map:

1. Place PNG radar images in `apps/web/public/maps/`
2. Name them according to the map (e.g., `de_dust2_radar.png`, `de_mirage_radar.png`)
3. Radar images can be extracted from CS2 game files or found online

### Supported Maps

All competitive maps have preconfigured coordinate transforms:
- de_dust2
- de_mirage
- de_inferno
- de_nuke
- de_overpass
- de_ancient
- de_anubis
- de_vertigo

## Development

### Running Tests

```bash
pnpm test              # Run all tests
pnpm test:watch        # Run tests in watch mode
pnpm test:coverage     # Run tests with coverage
```

### Code Style

The project uses strict TypeScript configuration:
- `strict: true`
- `noUnusedLocals: true`
- `noImplicitReturns: true`

### Commit Convention

Follow conventional commits:

```
feat: add round timeline visualization
fix: correct player position interpolation
refactor: extract coordinate transform utils
test: add parser service unit tests
docs: update API endpoint documentation
```

## Contributing

1. Fork the repository
2. Create a feature branch (`git checkout -b feature/amazing-feature`)
3. Make your changes
4. Run tests and type checking (`pnpm test && pnpm typecheck`)
5. Commit your changes (`git commit -m 'feat: add amazing feature'`)
6. Push to the branch (`git push origin feature/amazing-feature`)
7. Open a Pull Request

## License

MIT

## AI-Assisted Development

This project was developed with assistance from AI coding agents, specifically [Claude Code](https://claude.ai/claude-code) by Anthropic. AI assistance was used for:

- Code generation and architecture decisions
- Writing tests and documentation
- Code review and refactoring suggestions

All AI-generated code has been reviewed and validated by human developers.

## Acknowledgments

- [@laihoe/demoparser2](https://github.com/LaihoE/demoparser) - Rust-based CS2 demo parser
- [shadcn/ui](https://ui.shadcn.com/) - Beautiful component library
- [Radix UI](https://www.radix-ui.com/) - Accessible component primitives
- [Claude Code](https://claude.ai/claude-code) - AI coding assistant
