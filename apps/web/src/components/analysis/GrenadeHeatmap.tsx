import { useMemo, useState } from 'react';
import type { GrenadePosition, MapConfig } from '@counterstrafe/shared';

interface GrenadeHeatmapProps {
  positions: GrenadePosition[];
  mapConfig: MapConfig;
  width: number;
  height: number;
}

type GrenadeFilter = 'all' | 'smoke' | 'flashbang' | 'molotov' | 'hegrenade';
type TeamFilter = 'all' | 'ct' | 't';

export function GrenadeHeatmap({ positions, mapConfig, width, height }: GrenadeHeatmapProps) {
  const [grenadeFilter, setGrenadeFilter] = useState<GrenadeFilter>('all');
  const [teamFilter, setTeamFilter] = useState<TeamFilter>('all');
  const [showHeatmap, setShowHeatmap] = useState(true);

  const filteredPositions = useMemo(() => {
    let filtered = positions;

    if (grenadeFilter !== 'all') {
      filtered = filtered.filter(p => p.grenadeType === grenadeFilter);
    }

    if (teamFilter !== 'all') {
      filtered = filtered.filter(p =>
        teamFilter === 'ct' ? p.throwerTeam === 'CT' : p.throwerTeam === 'T'
      );
    }

    return filtered;
  }, [positions, grenadeFilter, teamFilter]);

  // Convert game coordinates to canvas coordinates
  const toCanvasCoords = (x: number, y: number) => {
    const canvasX = (x - mapConfig.pos_x) / mapConfig.scale;
    const canvasY = (mapConfig.pos_y - y) / mapConfig.scale;
    return { x: canvasX, y: canvasY };
  };

  // Calculate heatmap data
  const heatmapData = useMemo(() => {
    const gridSize = 25;
    const grid: Map<string, number> = new Map();

    for (const pos of filteredPositions) {
      const { x, y } = toCanvasCoords(pos.x, pos.y);
      const gridX = Math.floor(x / gridSize);
      const gridY = Math.floor(y / gridSize);
      const key = `${gridX},${gridY}`;
      grid.set(key, (grid.get(key) || 0) + 1);
    }

    const maxIntensity = Math.max(...grid.values(), 1);
    return { grid, maxIntensity, gridSize };
  }, [filteredPositions, mapConfig]);

  const grenadeColor = (type: string) => {
    switch (type) {
      case 'smoke': return '#888888';
      case 'flashbang': return '#ffffff';
      case 'molotov':
      case 'incendiary': return '#f97316';
      case 'hegrenade': return '#22c55e';
      default: return '#888888';
    }
  };

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <h3 className="text-sm font-semibold text-muted-foreground uppercase tracking-wider">
          Grenade Positions
        </h3>
        <span className="text-xs text-muted-foreground">
          ({filteredPositions.length} grenades)
        </span>
      </div>

      {/* Filters */}
      <div className="flex flex-wrap gap-4">
        <div className="flex gap-2">
          <FilterButton
            active={grenadeFilter === 'all'}
            onClick={() => setGrenadeFilter('all')}
          >
            All
          </FilterButton>
          <FilterButton
            active={grenadeFilter === 'smoke'}
            onClick={() => setGrenadeFilter('smoke')}
            color="#888888"
          >
            Smoke
          </FilterButton>
          <FilterButton
            active={grenadeFilter === 'flashbang'}
            onClick={() => setGrenadeFilter('flashbang')}
            color="#ffffff"
          >
            Flash
          </FilterButton>
          <FilterButton
            active={grenadeFilter === 'molotov'}
            onClick={() => setGrenadeFilter('molotov')}
            color="#f97316"
          >
            Molly
          </FilterButton>
          <FilterButton
            active={grenadeFilter === 'hegrenade'}
            onClick={() => setGrenadeFilter('hegrenade')}
            color="#22c55e"
          >
            HE
          </FilterButton>
        </div>

        <div className="flex gap-2">
          <FilterButton
            active={teamFilter === 'all'}
            onClick={() => setTeamFilter('all')}
          >
            Both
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

        <label className="flex items-center gap-2 text-sm text-muted-foreground cursor-pointer">
          <input
            type="checkbox"
            checked={showHeatmap}
            onChange={(e) => setShowHeatmap(e.target.checked)}
            className="rounded border-border bg-secondary"
          />
          Show heatmap
        </label>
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
          {/* Heatmap layer */}
          {showHeatmap && Array.from(heatmapData.grid.entries()).map(([key, intensity]) => {
            const [gridX, gridY] = key.split(',').map(Number);
            const x = gridX * heatmapData.gridSize;
            const y = gridY * heatmapData.gridSize;
            const normalizedIntensity = intensity / heatmapData.maxIntensity;

            return (
              <circle
                key={key}
                cx={x + heatmapData.gridSize / 2}
                cy={y + heatmapData.gridSize / 2}
                r={heatmapData.gridSize * (0.8 + normalizedIntensity * 0.5)}
                fill={`rgba(255, 150, 50, ${0.15 + normalizedIntensity * 0.35})`}
              />
            );
          })}

          {/* Individual markers for low-density or when heatmap is off */}
          {(!showHeatmap || filteredPositions.length < 100) &&
            filteredPositions.map((pos, i) => {
              const { x, y } = toCanvasCoords(pos.x, pos.y);
              const color = grenadeColor(pos.grenadeType);

              return (
                <g key={i}>
                  <circle
                    cx={x}
                    cy={y}
                    r={pos.grenadeType === 'flashbang' && pos.enemiesBlinded ? 6 : 4}
                    fill={color}
                    opacity={0.7}
                  />
                  {pos.grenadeType === 'flashbang' && (pos.enemiesBlinded || 0) > 0 && (
                    <text
                      x={x}
                      y={y + 3}
                      textAnchor="middle"
                      fill="#000"
                      fontSize="8"
                      fontWeight="bold"
                    >
                      {pos.enemiesBlinded}
                    </text>
                  )}
                </g>
              );
            })}
        </svg>
      </div>

      {/* Legend */}
      <div className="flex justify-center gap-6 text-xs">
        <div className="flex items-center gap-2">
          <div className="w-3 h-3 rounded-full bg-gray-400" />
          <span className="text-muted-foreground">Smoke</span>
        </div>
        <div className="flex items-center gap-2">
          <div className="w-3 h-3 rounded-full bg-white border border-border" />
          <span className="text-muted-foreground">Flash</span>
        </div>
        <div className="flex items-center gap-2">
          <div className="w-3 h-3 rounded-full bg-orange-500" />
          <span className="text-muted-foreground">Molly</span>
        </div>
        <div className="flex items-center gap-2">
          <div className="w-3 h-3 rounded-full bg-green-500" />
          <span className="text-muted-foreground">HE</span>
        </div>
      </div>
    </div>
  );
}

function FilterButton({
  children,
  active,
  onClick,
  color,
  className = '',
}: {
  children: React.ReactNode;
  active: boolean;
  onClick: () => void;
  color?: string;
  className?: string;
}) {
  return (
    <button
      onClick={onClick}
      className={`px-3 py-1.5 text-xs rounded-lg transition-colors ${
        active
          ? 'bg-primary text-primary-foreground'
          : 'bg-secondary text-muted-foreground hover:bg-secondary/80'
      } ${className}`}
      style={active && color ? { backgroundColor: color, color: color === '#ffffff' ? '#000' : '#fff' } : undefined}
    >
      {children}
    </button>
  );
}
