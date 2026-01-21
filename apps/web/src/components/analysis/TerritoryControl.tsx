import { useMemo, useState } from 'react';
import type { MapConfig, Team } from '@counterstrafe/shared';
import { cn } from '@/lib/utils';

interface PlayerPosition {
  steamId: string;
  team: Team;
  x: number;
  y: number;
  isAlive: boolean;
}

interface RoundTerritoryData {
  roundNumber: number;
  tickData: Array<{
    tick: number;
    players: PlayerPosition[];
  }>;
  winner?: Team;
}

interface TerritoryControlProps {
  roundsData: RoundTerritoryData[];
  mapConfig: MapConfig;
  width: number;
  height: number;
}

const GRID_SIZE = 16; // 16x16 grid for territory calculation

export function TerritoryControl({
  roundsData,
  mapConfig,
  width,
  height,
}: TerritoryControlProps) {
  const [selectedRound, setSelectedRound] = useState<number>(
    roundsData.length > 0 ? roundsData[0].roundNumber : 1
  );
  const [timePhase, setTimePhase] = useState<'early' | 'mid' | 'late'>('early');

  // Convert game coordinates to grid position
  const toGridCoords = (x: number, y: number) => {
    const canvasX = (x - mapConfig.pos_x) / mapConfig.scale;
    const canvasY = (mapConfig.pos_y - y) / mapConfig.scale;
    const gridX = Math.floor((canvasX / 1024) * GRID_SIZE);
    const gridY = Math.floor((canvasY / 1024) * GRID_SIZE);
    return {
      x: Math.max(0, Math.min(GRID_SIZE - 1, gridX)),
      y: Math.max(0, Math.min(GRID_SIZE - 1, gridY)),
    };
  };

  // Calculate territory control for selected round
  const territoryData = useMemo(() => {
    const round = roundsData.find((r) => r.roundNumber === selectedRound);
    if (!round || round.tickData.length === 0) {
      return { grid: new Map<string, { ct: number; t: number }>(), maxPresence: 1 };
    }

    // Filter ticks by time phase
    const totalTicks = round.tickData.length;
    const earlyEnd = Math.floor(totalTicks * 0.3);
    const midEnd = Math.floor(totalTicks * 0.7);

    let tickRange: Array<{ tick: number; players: PlayerPosition[] }>;
    switch (timePhase) {
      case 'early':
        tickRange = round.tickData.slice(0, earlyEnd);
        break;
      case 'mid':
        tickRange = round.tickData.slice(earlyEnd, midEnd);
        break;
      case 'late':
        tickRange = round.tickData.slice(midEnd);
        break;
    }

    // Aggregate presence per grid cell
    const grid = new Map<string, { ct: number; t: number }>();

    for (const tick of tickRange) {
      for (const player of tick.players) {
        if (!player.isAlive) continue;

        const { x, y } = toGridCoords(player.x, player.y);
        const key = `${x},${y}`;
        const cell = grid.get(key) || { ct: 0, t: 0 };

        if (player.team === 'CT') {
          cell.ct++;
        } else {
          cell.t++;
        }

        grid.set(key, cell);
      }
    }

    const maxPresence = Math.max(
      ...Array.from(grid.values()).map((v) => v.ct + v.t),
      1
    );

    return { grid, maxPresence };
  }, [roundsData, selectedRound, timePhase, mapConfig]);

  // Calculate aggregate stats
  const stats = useMemo(() => {
    let ctControlled = 0;
    let tControlled = 0;
    let contested = 0;

    for (const [, cell] of territoryData.grid) {
      const total = cell.ct + cell.t;
      if (total === 0) continue;

      const ctRatio = cell.ct / total;
      if (ctRatio > 0.65) {
        ctControlled++;
      } else if (ctRatio < 0.35) {
        tControlled++;
      } else {
        contested++;
      }
    }

    const total = ctControlled + tControlled + contested;

    return {
      ctControlled,
      tControlled,
      contested,
      ctPercent: total > 0 ? Math.round((ctControlled / total) * 100) : 0,
      tPercent: total > 0 ? Math.round((tControlled / total) * 100) : 0,
    };
  }, [territoryData]);

  const cellSize = 1024 / GRID_SIZE;

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <h3 className="text-sm font-semibold text-muted-foreground uppercase tracking-wider">
          Territory Control
        </h3>
        <div className="flex items-center gap-2 text-xs text-muted-foreground">
          <span className="text-ct">{stats.ctPercent}% CT</span>
          <span>|</span>
          <span>{stats.contested} contested</span>
          <span>|</span>
          <span className="text-t">{stats.tPercent}% T</span>
        </div>
      </div>

      {/* Controls */}
      <div className="flex flex-wrap gap-4">
        {/* Round selector */}
        <div className="flex items-center gap-2">
          <span className="text-xs text-muted-foreground">Round:</span>
          <select
            value={selectedRound}
            onChange={(e) => setSelectedRound(Number(e.target.value))}
            className="bg-secondary text-sm rounded px-2 py-1 border-none"
          >
            {roundsData.map((r) => (
              <option key={r.roundNumber} value={r.roundNumber}>
                R{r.roundNumber}
              </option>
            ))}
          </select>
        </div>

        {/* Time phase */}
        <div className="flex gap-2">
          <PhaseButton
            active={timePhase === 'early'}
            onClick={() => setTimePhase('early')}
          >
            Early (0-30s)
          </PhaseButton>
          <PhaseButton
            active={timePhase === 'mid'}
            onClick={() => setTimePhase('mid')}
          >
            Mid (30-60s)
          </PhaseButton>
          <PhaseButton
            active={timePhase === 'late'}
            onClick={() => setTimePhase('late')}
          >
            Late (60s+)
          </PhaseButton>
        </div>
      </div>

      {/* Map with territory overlay */}
      <div className="relative rounded-lg overflow-hidden" style={{ width, height }}>
        <img
          src={mapConfig.radarImage}
          alt={mapConfig.displayName}
          className="absolute inset-0 w-full h-full object-contain"
          style={{ filter: 'brightness(0.4)' }}
        />

        <svg
          className="absolute inset-0 w-full h-full"
          viewBox="0 0 1024 1024"
          preserveAspectRatio="xMidYMid meet"
        >
          {/* Territory cells */}
          {Array.from(territoryData.grid.entries()).map(([key, cell]) => {
            const [gridX, gridY] = key.split(',').map(Number);
            const x = gridX * cellSize;
            const y = gridY * cellSize;

            const total = cell.ct + cell.t;
            if (total === 0) return null;

            const ctRatio = cell.ct / total;
            const intensity = (total / territoryData.maxPresence) * 0.7 + 0.1;

            // Color interpolation: CT (blue) -> contested (purple) -> T (orange)
            let fillColor: string;
            if (ctRatio > 0.65) {
              // CT controlled
              fillColor = `rgba(100, 150, 255, ${intensity})`;
            } else if (ctRatio < 0.35) {
              // T controlled
              fillColor = `rgba(255, 160, 80, ${intensity})`;
            } else {
              // Contested
              fillColor = `rgba(180, 100, 200, ${intensity})`;
            }

            return (
              <rect
                key={key}
                x={x}
                y={y}
                width={cellSize}
                height={cellSize}
                fill={fillColor}
                rx={4}
              />
            );
          })}

          {/* Site labels */}
          {mapConfig.sites && (
            <>
              {Object.entries(mapConfig.sites).map(([site, coords]) => {
                const canvasX = (coords.x - mapConfig.pos_x) / mapConfig.scale;
                const canvasY = (mapConfig.pos_y - coords.y) / mapConfig.scale;
                return (
                  <text
                    key={site}
                    x={canvasX}
                    y={canvasY}
                    textAnchor="middle"
                    dominantBaseline="middle"
                    fill="rgba(255, 255, 255, 0.6)"
                    fontSize="32"
                    fontWeight="bold"
                  >
                    {site}
                  </text>
                );
              })}
            </>
          )}
        </svg>
      </div>

      {/* Control bars */}
      <div className="space-y-2">
        <div className="flex items-center gap-2">
          <span className="w-8 text-xs font-semibold text-ct">CT</span>
          <div className="flex-1 h-4 bg-secondary rounded-full overflow-hidden">
            <div
              className="h-full bg-ct transition-all duration-300"
              style={{ width: `${stats.ctPercent}%` }}
            />
          </div>
          <span className="w-8 text-xs text-right">{stats.ctPercent}%</span>
        </div>
        <div className="flex items-center gap-2">
          <span className="w-8 text-xs font-semibold text-t">T</span>
          <div className="flex-1 h-4 bg-secondary rounded-full overflow-hidden">
            <div
              className="h-full bg-t transition-all duration-300"
              style={{ width: `${stats.tPercent}%` }}
            />
          </div>
          <span className="w-8 text-xs text-right">{stats.tPercent}%</span>
        </div>
      </div>

      {/* Legend */}
      <div className="flex justify-center gap-6 text-xs pt-2 border-t border-border">
        <div className="flex items-center gap-2">
          <div className="w-4 h-4 rounded bg-ct/60" />
          <span className="text-muted-foreground">CT Control</span>
        </div>
        <div className="flex items-center gap-2">
          <div className="w-4 h-4 rounded bg-purple-500/60" />
          <span className="text-muted-foreground">Contested</span>
        </div>
        <div className="flex items-center gap-2">
          <div className="w-4 h-4 rounded bg-t/60" />
          <span className="text-muted-foreground">T Control</span>
        </div>
      </div>
    </div>
  );
}

function PhaseButton({
  children,
  active,
  onClick,
}: {
  children: React.ReactNode;
  active: boolean;
  onClick: () => void;
}) {
  return (
    <button
      onClick={onClick}
      className={cn(
        'px-3 py-1.5 text-xs rounded-lg transition-colors',
        active
          ? 'bg-primary text-primary-foreground'
          : 'bg-secondary text-muted-foreground hover:bg-secondary/80'
      )}
    >
      {children}
    </button>
  );
}

// Kill-based territory control using existing kill position data
interface KillBasedTerritoryProps {
  killPositions: Array<{
    x: number;
    y: number;
    killerTeam: Team;
    isKiller: boolean;
    round: number;
  }>;
  mapConfig: MapConfig;
  width: number;
  height: number;
}

export function KillBasedTerritoryControl({
  killPositions,
  mapConfig,
  width,
  height,
}: KillBasedTerritoryProps) {
  const [teamFilter, setTeamFilter] = useState<'all' | 'ct' | 't'>('all');
  const [showKills, setShowKills] = useState(true);
  const [showDeaths, setShowDeaths] = useState(true);

  // Convert game coordinates to grid position
  const toGridCoords = (x: number, y: number) => {
    const canvasX = (x - mapConfig.pos_x) / mapConfig.scale;
    const canvasY = (mapConfig.pos_y - y) / mapConfig.scale;
    const gridX = Math.floor((canvasX / 1024) * GRID_SIZE);
    const gridY = Math.floor((canvasY / 1024) * GRID_SIZE);
    return {
      x: Math.max(0, Math.min(GRID_SIZE - 1, gridX)),
      y: Math.max(0, Math.min(GRID_SIZE - 1, gridY)),
    };
  };

  // Filter positions
  const filteredPositions = useMemo(() => {
    let filtered = killPositions;

    if (!showKills) {
      filtered = filtered.filter((p) => !p.isKiller);
    }
    if (!showDeaths) {
      filtered = filtered.filter((p) => p.isKiller);
    }

    if (teamFilter !== 'all') {
      filtered = filtered.filter((p) =>
        teamFilter === 'ct' ? p.killerTeam === 'CT' : p.killerTeam === 'T'
      );
    }

    return filtered;
  }, [killPositions, teamFilter, showKills, showDeaths]);

  // Calculate territory based on where teams get kills/deaths
  const territoryData = useMemo(() => {
    const grid = new Map<string, { ctKills: number; tKills: number; ctDeaths: number; tDeaths: number }>();

    for (const pos of filteredPositions) {
      const { x, y } = toGridCoords(pos.x, pos.y);
      const key = `${x},${y}`;
      const cell = grid.get(key) || { ctKills: 0, tKills: 0, ctDeaths: 0, tDeaths: 0 };

      if (pos.isKiller) {
        if (pos.killerTeam === 'CT') cell.ctKills++;
        else cell.tKills++;
      } else {
        // Death position - the killer's team is the opposite
        if (pos.killerTeam === 'CT') cell.tDeaths++;
        else cell.ctDeaths++;
      }

      grid.set(key, cell);
    }

    const maxActivity = Math.max(
      ...Array.from(grid.values()).map((v) => v.ctKills + v.tKills + v.ctDeaths + v.tDeaths),
      1
    );

    return { grid, maxActivity };
  }, [filteredPositions, mapConfig]);

  // Calculate control stats
  const stats = useMemo(() => {
    let ctAdvantage = 0;
    let tAdvantage = 0;
    let contested = 0;

    for (const [, cell] of territoryData.grid) {
      const ctScore = cell.ctKills * 2 - cell.ctDeaths;
      const tScore = cell.tKills * 2 - cell.tDeaths;

      if (ctScore > tScore + 1) {
        ctAdvantage++;
      } else if (tScore > ctScore + 1) {
        tAdvantage++;
      } else {
        contested++;
      }
    }

    const total = ctAdvantage + tAdvantage + contested;

    return {
      ctAdvantage,
      tAdvantage,
      contested,
      ctPercent: total > 0 ? Math.round((ctAdvantage / total) * 100) : 0,
      tPercent: total > 0 ? Math.round((tAdvantage / total) * 100) : 0,
    };
  }, [territoryData]);

  const cellSize = 1024 / GRID_SIZE;

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <h3 className="text-sm font-semibold text-muted-foreground uppercase tracking-wider">
          Combat Zones
        </h3>
        <div className="flex items-center gap-2 text-xs text-muted-foreground">
          <span className="text-ct">{stats.ctPercent}% CT</span>
          <span>|</span>
          <span>{stats.contested} contested</span>
          <span>|</span>
          <span className="text-t">{stats.tPercent}% T</span>
        </div>
      </div>

      {/* Filters */}
      <div className="flex flex-wrap gap-4">
        <div className="flex gap-2">
          <PhaseButton active={teamFilter === 'all'} onClick={() => setTeamFilter('all')}>
            Both Teams
          </PhaseButton>
          <PhaseButton active={teamFilter === 'ct'} onClick={() => setTeamFilter('ct')}>
            CT
          </PhaseButton>
          <PhaseButton active={teamFilter === 't'} onClick={() => setTeamFilter('t')}>
            T
          </PhaseButton>
        </div>

        <div className="flex gap-3">
          <label className="flex items-center gap-2 text-sm text-muted-foreground cursor-pointer">
            <input
              type="checkbox"
              checked={showKills}
              onChange={(e) => setShowKills(e.target.checked)}
              className="rounded border-border bg-secondary"
            />
            Kills
          </label>
          <label className="flex items-center gap-2 text-sm text-muted-foreground cursor-pointer">
            <input
              type="checkbox"
              checked={showDeaths}
              onChange={(e) => setShowDeaths(e.target.checked)}
              className="rounded border-border bg-secondary"
            />
            Deaths
          </label>
        </div>
      </div>

      {/* Map */}
      <div className="relative rounded-lg overflow-hidden" style={{ width, height }}>
        <img
          src={mapConfig.radarImage}
          alt={mapConfig.displayName}
          className="absolute inset-0 w-full h-full object-contain"
          style={{ filter: 'brightness(0.4)' }}
        />

        <svg
          className="absolute inset-0 w-full h-full"
          viewBox="0 0 1024 1024"
          preserveAspectRatio="xMidYMid meet"
        >
          {Array.from(territoryData.grid.entries()).map(([key, cell]) => {
            const [gridX, gridY] = key.split(',').map(Number);
            const x = gridX * cellSize;
            const y = gridY * cellSize;

            const total = cell.ctKills + cell.tKills + cell.ctDeaths + cell.tDeaths;
            if (total === 0) return null;

            // Calculate control score
            const ctScore = cell.ctKills * 2 - cell.ctDeaths;
            const tScore = cell.tKills * 2 - cell.tDeaths;
            const intensity = Math.min((total / territoryData.maxActivity) * 0.7 + 0.2, 0.9);

            let fillColor: string;
            if (teamFilter === 'ct') {
              fillColor = `rgba(100, 150, 255, ${intensity})`;
            } else if (teamFilter === 't') {
              fillColor = `rgba(255, 160, 80, ${intensity})`;
            } else if (ctScore > tScore + 1) {
              fillColor = `rgba(100, 150, 255, ${intensity})`;
            } else if (tScore > ctScore + 1) {
              fillColor = `rgba(255, 160, 80, ${intensity})`;
            } else {
              fillColor = `rgba(180, 100, 200, ${intensity})`;
            }

            return (
              <rect
                key={key}
                x={x}
                y={y}
                width={cellSize}
                height={cellSize}
                fill={fillColor}
                rx={4}
              />
            );
          })}

          {/* Site labels */}
          {mapConfig.sites && (
            <>
              {Object.entries(mapConfig.sites).map(([site, coords]) => {
                const canvasX = (coords.x - mapConfig.pos_x) / mapConfig.scale;
                const canvasY = (mapConfig.pos_y - coords.y) / mapConfig.scale;
                return (
                  <text
                    key={site}
                    x={canvasX}
                    y={canvasY}
                    textAnchor="middle"
                    dominantBaseline="middle"
                    fill="rgba(255, 255, 255, 0.6)"
                    fontSize="32"
                    fontWeight="bold"
                  >
                    {site}
                  </text>
                );
              })}
            </>
          )}
        </svg>
      </div>

      {/* Control bars */}
      <div className="space-y-2">
        <div className="flex items-center gap-2">
          <span className="w-8 text-xs font-semibold text-ct">CT</span>
          <div className="flex-1 h-4 bg-secondary rounded-full overflow-hidden">
            <div
              className="h-full bg-ct transition-all duration-300"
              style={{ width: `${stats.ctPercent}%` }}
            />
          </div>
          <span className="w-8 text-xs text-right">{stats.ctPercent}%</span>
        </div>
        <div className="flex items-center gap-2">
          <span className="w-8 text-xs font-semibold text-t">T</span>
          <div className="flex-1 h-4 bg-secondary rounded-full overflow-hidden">
            <div
              className="h-full bg-t transition-all duration-300"
              style={{ width: `${stats.tPercent}%` }}
            />
          </div>
          <span className="w-8 text-xs text-right">{stats.tPercent}%</span>
        </div>
      </div>

      {/* Legend */}
      <div className="flex justify-center gap-6 text-xs pt-2 border-t border-border">
        <div className="flex items-center gap-2">
          <div className="w-4 h-4 rounded bg-ct/60" />
          <span className="text-muted-foreground">CT Dominant</span>
        </div>
        <div className="flex items-center gap-2">
          <div className="w-4 h-4 rounded bg-purple-500/60" />
          <span className="text-muted-foreground">Contested</span>
        </div>
        <div className="flex items-center gap-2">
          <div className="w-4 h-4 rounded bg-t/60" />
          <span className="text-muted-foreground">T Dominant</span>
        </div>
      </div>
    </div>
  );
}

// Simplified version that calculates from aggregate position data
interface SimpleTerritoryControlProps {
  playerPositions: Array<{
    steamId: string;
    team: Team;
    positions: Array<{ x: number; y: number; round: number }>;
  }>;
  mapConfig: MapConfig;
  width: number;
  height: number;
}

export function SimpleTerritoryControl({
  playerPositions,
  mapConfig,
  width,
  height,
}: SimpleTerritoryControlProps) {
  const [teamFilter, setTeamFilter] = useState<'all' | 'ct' | 't'>('all');

  // Convert game coordinates to grid position
  const toGridCoords = (x: number, y: number) => {
    const canvasX = (x - mapConfig.pos_x) / mapConfig.scale;
    const canvasY = (mapConfig.pos_y - y) / mapConfig.scale;
    const gridX = Math.floor((canvasX / 1024) * GRID_SIZE);
    const gridY = Math.floor((canvasY / 1024) * GRID_SIZE);
    return {
      x: Math.max(0, Math.min(GRID_SIZE - 1, gridX)),
      y: Math.max(0, Math.min(GRID_SIZE - 1, gridY)),
    };
  };

  // Calculate aggregate territory
  const territoryData = useMemo(() => {
    const grid = new Map<string, { ct: number; t: number }>();

    for (const player of playerPositions) {
      if (teamFilter !== 'all') {
        if (teamFilter === 'ct' && player.team !== 'CT') continue;
        if (teamFilter === 't' && player.team !== 'T') continue;
      }

      for (const pos of player.positions) {
        const { x, y } = toGridCoords(pos.x, pos.y);
        const key = `${x},${y}`;
        const cell = grid.get(key) || { ct: 0, t: 0 };

        if (player.team === 'CT') {
          cell.ct++;
        } else {
          cell.t++;
        }

        grid.set(key, cell);
      }
    }

    const maxPresence = Math.max(
      ...Array.from(grid.values()).map((v) => v.ct + v.t),
      1
    );

    return { grid, maxPresence };
  }, [playerPositions, teamFilter, mapConfig]);

  const cellSize = 1024 / GRID_SIZE;

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <h3 className="text-sm font-semibold text-muted-foreground uppercase tracking-wider">
          Position Heatmap
        </h3>
      </div>

      {/* Team filter */}
      <div className="flex gap-2">
        <PhaseButton active={teamFilter === 'all'} onClick={() => setTeamFilter('all')}>
          Both Teams
        </PhaseButton>
        <PhaseButton active={teamFilter === 'ct'} onClick={() => setTeamFilter('ct')}>
          CT Only
        </PhaseButton>
        <PhaseButton active={teamFilter === 't'} onClick={() => setTeamFilter('t')}>
          T Only
        </PhaseButton>
      </div>

      {/* Map */}
      <div className="relative rounded-lg overflow-hidden" style={{ width, height }}>
        <img
          src={mapConfig.radarImage}
          alt={mapConfig.displayName}
          className="absolute inset-0 w-full h-full object-contain"
          style={{ filter: 'brightness(0.4)' }}
        />

        <svg
          className="absolute inset-0 w-full h-full"
          viewBox="0 0 1024 1024"
          preserveAspectRatio="xMidYMid meet"
        >
          {Array.from(territoryData.grid.entries()).map(([key, cell]) => {
            const [gridX, gridY] = key.split(',').map(Number);
            const x = gridX * cellSize;
            const y = gridY * cellSize;

            const total = cell.ct + cell.t;
            if (total === 0) return null;

            const ctRatio = total > 0 ? cell.ct / total : 0.5;
            const intensity = Math.min((total / territoryData.maxPresence) * 0.8 + 0.1, 0.9);

            let fillColor: string;
            if (teamFilter === 'ct') {
              fillColor = `rgba(100, 150, 255, ${intensity})`;
            } else if (teamFilter === 't') {
              fillColor = `rgba(255, 160, 80, ${intensity})`;
            } else if (ctRatio > 0.65) {
              fillColor = `rgba(100, 150, 255, ${intensity})`;
            } else if (ctRatio < 0.35) {
              fillColor = `rgba(255, 160, 80, ${intensity})`;
            } else {
              fillColor = `rgba(180, 100, 200, ${intensity})`;
            }

            return (
              <rect
                key={key}
                x={x}
                y={y}
                width={cellSize}
                height={cellSize}
                fill={fillColor}
                rx={4}
              />
            );
          })}
        </svg>
      </div>
    </div>
  );
}
