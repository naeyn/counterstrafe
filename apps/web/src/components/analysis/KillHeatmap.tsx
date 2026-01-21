import { useMemo, useState } from 'react';
import type { KillPosition, MapConfig } from '@counterstrafe/shared';

interface KillHeatmapProps {
  positions: KillPosition[];
  mapConfig: MapConfig;
  width: number;
  height: number;
}

type HeatmapFilter = 'all' | 'kills' | 'deaths' | 'ct-kills' | 't-kills';

export function KillHeatmap({ positions, mapConfig, width, height }: KillHeatmapProps) {
  const [filter, setFilter] = useState<HeatmapFilter>('all');
  const [showHeadshotsOnly, setShowHeadshotsOnly] = useState(false);

  const filteredPositions = useMemo(() => {
    let filtered = positions;

    if (showHeadshotsOnly) {
      filtered = filtered.filter(p => p.headshot);
    }

    switch (filter) {
      case 'kills':
        return filtered.filter(p => p.isKiller);
      case 'deaths':
        return filtered.filter(p => !p.isKiller);
      case 'ct-kills':
        return filtered.filter(p => p.isKiller && p.killerTeam === 'CT');
      case 't-kills':
        return filtered.filter(p => p.isKiller && p.killerTeam === 'T');
      default:
        return filtered;
    }
  }, [positions, filter, showHeadshotsOnly]);

  // Convert game coordinates to canvas coordinates
  const toCanvasCoords = (x: number, y: number) => {
    const canvasX = (x - mapConfig.pos_x) / mapConfig.scale;
    const canvasY = (mapConfig.pos_y - y) / mapConfig.scale;
    return { x: canvasX, y: canvasY };
  };

  // Calculate heatmap intensity
  const heatmapData = useMemo(() => {
    const gridSize = 20; // pixels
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

  return (
    <div className="bg-neutral-900 rounded-lg p-4">
      <div className="flex items-center justify-between mb-4">
        <h3 className="text-sm font-medium text-neutral-400">Kill Heatmap</h3>
        <div className="flex gap-2">
          <FilterButton
            active={filter === 'all'}
            onClick={() => setFilter('all')}
          >
            All
          </FilterButton>
          <FilterButton
            active={filter === 'kills'}
            onClick={() => setFilter('kills')}
          >
            Kills
          </FilterButton>
          <FilterButton
            active={filter === 'deaths'}
            onClick={() => setFilter('deaths')}
          >
            Deaths
          </FilterButton>
          <FilterButton
            active={filter === 'ct-kills'}
            onClick={() => setFilter('ct-kills')}
            className="text-blue-400"
          >
            CT
          </FilterButton>
          <FilterButton
            active={filter === 't-kills'}
            onClick={() => setFilter('t-kills')}
            className="text-yellow-400"
          >
            T
          </FilterButton>
        </div>
      </div>

      <div className="flex items-center gap-2 mb-4">
        <label className="flex items-center gap-2 text-sm text-neutral-400 cursor-pointer">
          <input
            type="checkbox"
            checked={showHeadshotsOnly}
            onChange={(e) => setShowHeadshotsOnly(e.target.checked)}
            className="rounded border-neutral-600 bg-neutral-800 text-orange-500 focus:ring-orange-500"
          />
          Headshots only
        </label>
        <span className="text-xs text-neutral-500">
          ({filteredPositions.length} positions)
        </span>
      </div>

      <div className="relative" style={{ width, height }}>
        {/* Map background */}
        <img
          src={mapConfig.radarImage}
          alt={mapConfig.displayName}
          className="absolute inset-0 w-full h-full object-contain"
          style={{ filter: 'brightness(0.5)' }}
        />

        {/* Heatmap overlay */}
        <svg
          className="absolute inset-0 w-full h-full"
          viewBox={`0 0 1024 1024`}
          preserveAspectRatio="xMidYMid meet"
        >
          <defs>
            <radialGradient id="heatGradient">
              <stop offset="0%" stopColor="rgba(255, 100, 0, 0.8)" />
              <stop offset="50%" stopColor="rgba(255, 200, 0, 0.4)" />
              <stop offset="100%" stopColor="rgba(255, 200, 0, 0)" />
            </radialGradient>
          </defs>

          {/* Render heatmap cells */}
          {Array.from(heatmapData.grid.entries()).map(([key, intensity]) => {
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
                fill={`rgba(255, ${Math.round(150 - normalizedIntensity * 100)}, 0, ${
                  0.2 + normalizedIntensity * 0.5
                })`}
              />
            );
          })}

          {/* Individual kill markers for low-density areas */}
          {filteredPositions.length < 50 &&
            filteredPositions.map((pos, i) => {
              const { x, y } = toCanvasCoords(pos.x, pos.y);
              const color = pos.isKiller
                ? pos.killerTeam === 'CT'
                  ? '#3b82f6'
                  : '#eab308'
                : '#ef4444';

              return (
                <g key={i}>
                  <circle
                    cx={x}
                    cy={y}
                    r={pos.headshot ? 6 : 4}
                    fill={color}
                    opacity={0.8}
                  />
                  {pos.headshot && (
                    <circle
                      cx={x}
                      cy={y}
                      r={8}
                      fill="none"
                      stroke="#ff6600"
                      strokeWidth={1.5}
                    />
                  )}
                </g>
              );
            })}
        </svg>
      </div>

      {/* Legend */}
      <div className="flex justify-center gap-6 mt-4 text-xs">
        <div className="flex items-center gap-2">
          <div className="w-3 h-3 bg-orange-500 rounded-full opacity-80" />
          <span className="text-neutral-400">High activity</span>
        </div>
        <div className="flex items-center gap-2">
          <div className="w-3 h-3 bg-yellow-500 rounded-full opacity-40" />
          <span className="text-neutral-400">Low activity</span>
        </div>
        <div className="flex items-center gap-2">
          <div className="w-3 h-3 rounded-full border-2 border-orange-500" />
          <span className="text-neutral-400">Headshot</span>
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
      className={`px-2 py-1 text-xs rounded transition-colors ${
        active
          ? 'bg-orange-500 text-white'
          : 'bg-neutral-800 text-neutral-400 hover:bg-neutral-700'
      } ${className}`}
    >
      {children}
    </button>
  );
}
