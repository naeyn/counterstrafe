import { useMemo, useState } from 'react';
import type { GrenadePosition, MapConfig, Team } from '@counterstrafe/shared';
import { cn } from '@/lib/utils';

interface SmokeCoverageMapProps {
  positions: GrenadePosition[];
  mapConfig: MapConfig;
  width: number;
  height: number;
  totalRounds?: number;
}

type TeamFilter = 'all' | 'ct' | 't';
type HalfFilter = 'all' | 'first' | 'second';

// Smoke radius in game units (~144 units is standard CS2 smoke radius)
const SMOKE_RADIUS_GAME_UNITS = 144;

export function SmokeCoverageMap({
  positions,
  mapConfig,
  width,
  height,
  totalRounds = 24,
}: SmokeCoverageMapProps) {
  const [teamFilter, setTeamFilter] = useState<TeamFilter>('all');
  const [halfFilter, setHalfFilter] = useState<HalfFilter>('all');
  const [showCoverage, setShowCoverage] = useState(true);
  const [showMarkers, setShowMarkers] = useState(true);

  // Filter to only smokes
  const smokePositions = useMemo(() => {
    return positions.filter((p) => p.grenadeType === 'smoke');
  }, [positions]);

  // Apply filters
  const filteredPositions = useMemo(() => {
    let filtered = smokePositions;

    if (teamFilter !== 'all') {
      filtered = filtered.filter((p) =>
        teamFilter === 'ct' ? p.throwerTeam === 'CT' : p.throwerTeam === 'T'
      );
    }

    if (halfFilter !== 'all') {
      const halfRound = Math.ceil(totalRounds / 2);
      filtered = filtered.filter((p) =>
        halfFilter === 'first' ? p.round <= halfRound : p.round > halfRound
      );
    }

    return filtered;
  }, [smokePositions, teamFilter, halfFilter, totalRounds]);

  // Convert game coordinates to canvas coordinates
  const toCanvasCoords = (x: number, y: number) => {
    const canvasX = (x - mapConfig.pos_x) / mapConfig.scale;
    const canvasY = (mapConfig.pos_y - y) / mapConfig.scale;
    return { x: canvasX, y: canvasY };
  };

  // Calculate smoke radius in canvas units
  const smokeRadiusCanvas = SMOKE_RADIUS_GAME_UNITS / Math.abs(mapConfig.scale);

  // Calculate coverage heatmap
  const heatmapData = useMemo(() => {
    const gridSize = 30;
    const grid: Map<string, { count: number; ctCount: number; tCount: number }> = new Map();

    for (const pos of filteredPositions) {
      const { x, y } = toCanvasCoords(pos.x, pos.y);
      const gridX = Math.floor(x / gridSize);
      const gridY = Math.floor(y / gridSize);
      const key = `${gridX},${gridY}`;

      const existing = grid.get(key) || { count: 0, ctCount: 0, tCount: 0 };
      existing.count++;
      if (pos.throwerTeam === 'CT') existing.ctCount++;
      else existing.tCount++;
      grid.set(key, existing);
    }

    const maxIntensity = Math.max(...Array.from(grid.values()).map((v) => v.count), 1);
    return { grid, maxIntensity, gridSize };
  }, [filteredPositions, mapConfig]);

  // Aggregate stats
  const stats = useMemo(() => {
    const ctSmokes = smokePositions.filter((p) => p.throwerTeam === 'CT').length;
    const tSmokes = smokePositions.filter((p) => p.throwerTeam === 'T').length;

    // Find most smoked positions
    const positionCounts: Map<string, { count: number; team: Team; x: number; y: number }> =
      new Map();
    for (const pos of smokePositions) {
      const { x, y } = toCanvasCoords(pos.x, pos.y);
      const gridX = Math.floor(x / 50);
      const gridY = Math.floor(y / 50);
      const key = `${gridX},${gridY}`;
      const existing = positionCounts.get(key);
      if (existing) {
        existing.count++;
      } else {
        positionCounts.set(key, { count: 1, team: pos.throwerTeam, x: pos.x, y: pos.y });
      }
    }

    const topPositions = Array.from(positionCounts.values())
      .sort((a, b) => b.count - a.count)
      .slice(0, 3);

    return { ctSmokes, tSmokes, topPositions, total: smokePositions.length };
  }, [smokePositions, mapConfig]);

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <h3 className="text-sm font-semibold text-muted-foreground uppercase tracking-wider">
          Smoke Coverage Map
        </h3>
        <span className="text-xs text-muted-foreground">
          ({filteredPositions.length} smokes)
        </span>
      </div>

      {/* Filters */}
      <div className="flex flex-wrap gap-4">
        <div className="flex gap-2">
          <FilterButton active={teamFilter === 'all'} onClick={() => setTeamFilter('all')}>
            Both Teams
          </FilterButton>
          <FilterButton
            active={teamFilter === 'ct'}
            onClick={() => setTeamFilter('ct')}
            className="text-ct"
          >
            CT
          </FilterButton>
          <FilterButton
            active={teamFilter === 't'}
            onClick={() => setTeamFilter('t')}
            className="text-t"
          >
            T
          </FilterButton>
        </div>

        <div className="flex gap-2">
          <FilterButton active={halfFilter === 'all'} onClick={() => setHalfFilter('all')}>
            Full Match
          </FilterButton>
          <FilterButton active={halfFilter === 'first'} onClick={() => setHalfFilter('first')}>
            1st Half
          </FilterButton>
          <FilterButton active={halfFilter === 'second'} onClick={() => setHalfFilter('second')}>
            2nd Half
          </FilterButton>
        </div>

        <div className="flex gap-3">
          <label className="flex items-center gap-2 text-sm text-muted-foreground cursor-pointer">
            <input
              type="checkbox"
              checked={showCoverage}
              onChange={(e) => setShowCoverage(e.target.checked)}
              className="rounded border-border bg-secondary"
            />
            Coverage
          </label>
          <label className="flex items-center gap-2 text-sm text-muted-foreground cursor-pointer">
            <input
              type="checkbox"
              checked={showMarkers}
              onChange={(e) => setShowMarkers(e.target.checked)}
              className="rounded border-border bg-secondary"
            />
            Markers
          </label>
        </div>
      </div>

      {/* Map */}
      <div className="relative rounded-lg overflow-hidden" style={{ width, height }}>
        <img
          src={mapConfig.radarImage}
          alt={mapConfig.displayName}
          className="absolute inset-0 w-full h-full object-contain"
          style={{ filter: 'brightness(0.5)' }}
        />

        <svg
          className="absolute inset-0 w-full h-full"
          viewBox="0 0 1024 1024"
          preserveAspectRatio="xMidYMid meet"
        >
          <defs>
            <radialGradient id="smokeCoverageGradient">
              <stop offset="0%" stopColor="rgba(128, 128, 128, 0.6)" />
              <stop offset="70%" stopColor="rgba(128, 128, 128, 0.3)" />
              <stop offset="100%" stopColor="rgba(128, 128, 128, 0)" />
            </radialGradient>
          </defs>

          {/* Heatmap layer */}
          {showCoverage &&
            Array.from(heatmapData.grid.entries()).map(([key, data]) => {
              const [gridX, gridY] = key.split(',').map(Number);
              const x = gridX * heatmapData.gridSize;
              const y = gridY * heatmapData.gridSize;
              const normalizedIntensity = data.count / heatmapData.maxIntensity;

              // Color based on which team smokes more at this position
              const ctRatio = data.count > 0 ? data.ctCount / data.count : 0.5;
              const r = Math.round(100 + ctRatio * 55); // More blue for CT
              const g = Math.round(100 + (1 - ctRatio) * 55);
              const b = Math.round(150 + ctRatio * 55);

              return (
                <circle
                  key={key}
                  cx={x + heatmapData.gridSize / 2}
                  cy={y + heatmapData.gridSize / 2}
                  r={heatmapData.gridSize * (0.8 + normalizedIntensity * 0.6)}
                  fill={`rgba(${r}, ${g}, ${b}, ${0.2 + normalizedIntensity * 0.4})`}
                />
              );
            })}

          {/* Individual smoke markers with radius */}
          {showMarkers &&
            filteredPositions.map((pos, i) => {
              const { x, y } = toCanvasCoords(pos.x, pos.y);
              const isCT = pos.throwerTeam === 'CT';

              return (
                <g key={`${pos.round}-${pos.tick}-${i}`}>
                  {/* Smoke coverage radius */}
                  <circle
                    cx={x}
                    cy={y}
                    r={smokeRadiusCanvas}
                    fill={isCT ? 'rgba(100, 150, 255, 0.1)' : 'rgba(255, 180, 100, 0.1)'}
                    stroke={isCT ? 'rgba(100, 150, 255, 0.3)' : 'rgba(255, 180, 100, 0.3)'}
                    strokeWidth={1}
                  />
                  {/* Center marker */}
                  <circle
                    cx={x}
                    cy={y}
                    r={5}
                    fill={isCT ? '#6495ED' : '#F4A460'}
                    opacity={0.8}
                  />
                </g>
              );
            })}
        </svg>
      </div>

      {/* Stats */}
      <div className="grid grid-cols-2 gap-4">
        <div className="bg-ct/5 rounded-lg p-3">
          <div className="text-xs font-semibold text-ct mb-1">CT Smokes</div>
          <div className="text-2xl font-bold text-foreground">{stats.ctSmokes}</div>
          <div className="text-xs text-muted-foreground">
            {((stats.ctSmokes / Math.max(stats.total, 1)) * 100).toFixed(0)}% of total
          </div>
        </div>
        <div className="bg-t/5 rounded-lg p-3">
          <div className="text-xs font-semibold text-t mb-1">T Smokes</div>
          <div className="text-2xl font-bold text-foreground">{stats.tSmokes}</div>
          <div className="text-xs text-muted-foreground">
            {((stats.tSmokes / Math.max(stats.total, 1)) * 100).toFixed(0)}% of total
          </div>
        </div>
      </div>

      {/* Top Smoke Positions */}
      {stats.topPositions.length > 0 && (
        <div className="space-y-2">
          <h4 className="text-xs font-semibold text-muted-foreground uppercase">
            Most Smoked Areas
          </h4>
          <div className="space-y-1">
            {stats.topPositions.map((pos, i) => (
              <div
                key={i}
                className="flex items-center justify-between text-xs p-2 rounded bg-secondary/30"
              >
                <span className="font-medium">Position #{i + 1}</span>
                <span className="text-muted-foreground">{pos.count} smokes</span>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Legend */}
      <div className="flex justify-center gap-6 text-xs pt-2 border-t border-border">
        <div className="flex items-center gap-2">
          <div className="w-3 h-3 rounded-full bg-[#6495ED]" />
          <span className="text-muted-foreground">CT Smoke</span>
        </div>
        <div className="flex items-center gap-2">
          <div className="w-3 h-3 rounded-full bg-[#F4A460]" />
          <span className="text-muted-foreground">T Smoke</span>
        </div>
        <div className="flex items-center gap-2">
          <div
            className="w-6 h-6 rounded-full border border-gray-400"
            style={{ background: 'radial-gradient(circle, rgba(128,128,128,0.3) 0%, transparent 70%)' }}
          />
          <span className="text-muted-foreground">Coverage Radius</span>
        </div>
      </div>
    </div>
  );
}

function FilterButton({
  children,
  active,
  onClick,
  className = '',
}: {
  children: React.ReactNode;
  active: boolean;
  onClick: () => void;
  className?: string;
}) {
  return (
    <button
      onClick={onClick}
      className={cn(
        'px-3 py-1.5 text-xs rounded-lg transition-colors',
        active
          ? 'bg-primary text-primary-foreground'
          : 'bg-secondary text-muted-foreground hover:bg-secondary/80',
        className
      )}
    >
      {children}
    </button>
  );
}
