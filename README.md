# CounterStrafe

A web application for uploading, parsing, and analyzing Counter-Strike 2 demo files with a beautiful 2D replay viewer.

## Features

- **Demo Upload**: Drag-and-drop upload with progress tracking
- **Auto-Parsing**: Demos are automatically parsed using [@laihoe/demoparser2](https://github.com/LaihoE/demoparser)
- **2D Replay Viewer**: Interactive map visualization with:
  - Player positions with team colors (CT blue, T orange)
  - View cones showing player facing direction
  - Health bars and weapon indicators
  - Grenade effects (smokes, flashes, molotovs)
  - Death markers
- **Playback Controls**: Play/pause, speed control (0.25x - 4x), timeline scrubbing
- **Round Navigation**: Jump between rounds, see scores, win conditions
- **Player List**: Real-time player status with health, armor, weapons
- **Event Feed**: Kill feed with headshots, weapons, and special modifiers

## Tech Stack

- **Frontend**: React 18 + TypeScript + Vite + Tailwind CSS + shadcn/ui
- **Backend**: Node.js + TypeScript + Fastify
- **Database**: SQLite (via better-sqlite3)
- **Parser**: @laihoe/demoparser2 (Rust core with Node.js bindings)

## Prerequisites

- Node.js >= 20
- pnpm >= 9

## Getting Started

1. **Install dependencies**:
   ```bash
   pnpm install
   ```

2. **Build the shared packages**:
   ```bash
   pnpm --filter @counterstrafe/shared build
   ```

3. **Start the development servers**:
   ```bash
   # In one terminal - start the API server
   pnpm dev:api

   # In another terminal - start the frontend
   pnpm dev:web
   ```

4. **Open the app**: Navigate to http://localhost:5173

## Project Structure

```
counterstrafe/
├── apps/
│   ├── web/                 # React frontend
│   │   ├── src/
│   │   │   ├── components/
│   │   │   │   ├── ui/      # shadcn components
│   │   │   │   ├── upload/  # Upload dropzone
│   │   │   │   ├── replay/  # 2D replay viewer
│   │   │   │   └── layout/  # App shell
│   │   │   ├── hooks/       # React hooks
│   │   │   ├── lib/         # Utilities
│   │   │   └── pages/       # Page components
│   │   └── public/
│   │       └── maps/        # Radar images (add your own)
│   └── api/                 # Node.js backend
│       ├── src/
│       │   ├── routes/      # API routes
│       │   ├── services/    # Business logic
│       │   └── db/          # Database schema
│       └── data/
│           └── demos/       # Uploaded demo files
├── packages/
│   ├── shared/              # Shared TypeScript types
│   └── parser/              # Parser wrapper
└── pnpm-workspace.yaml
```

## Adding Map Radar Images

To enable the 2D map display, you need to add radar images for each map:

1. Place PNG radar images in `apps/web/public/maps/`
2. Name them according to the map name (e.g., `de_dust2_radar.png`, `de_mirage_radar.png`)
3. Radar images can be extracted from CS2 game files or found online

For the full accuracy workflow (official overview config, sizing, validation),
see `docs/map-background-workflow.md`.

Supported maps (with preconfigured coordinate transforms):
- de_dust2
- de_mirage
- de_inferno
- de_nuke
- de_overpass
- de_ancient
- de_anubis
- de_vertigo

## API Endpoints

| Method | Endpoint | Description |
|--------|----------|-------------|
| GET | `/api/demos` | List all demos |
| GET | `/api/demos/:id` | Get demo details |
| GET | `/api/demos/:id/parsed` | Get parsed demo data |
| POST | `/api/demos/upload` | Upload a new demo |
| DELETE | `/api/demos/:id` | Delete a demo |
| POST | `/api/demos/:id/reparse` | Reparse a demo |

## Phase 2 (Planned)

- Utility analysis (smoke coverage, flash effectiveness)
- Economy tracking and buy patterns
- Player performance metrics (ADR, KAST, rating)
- Heatmaps (kills, deaths, movement)
- Strategic pattern recognition

## License

MIT
