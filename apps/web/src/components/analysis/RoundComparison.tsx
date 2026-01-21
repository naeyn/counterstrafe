import { useMemo, useState } from 'react';
import type { RoundEconomy, KillPosition, Team, MapConfig } from '@counterstrafe/shared';
import { cn } from '@/lib/utils';
import { ArrowRight, Check, X, Bomb, Shield } from 'lucide-react';

interface RoundData {
  roundNumber: number;
  economy: RoundEconomy;
  kills: KillPosition[];
  winner?: Team;
  winReason?: 'elimination' | 'bomb_exploded' | 'bomb_defused' | 'time';
}

interface RoundComparisonProps {
  rounds: RoundData[];
  mapConfig?: MapConfig;
  onRoundSelect?: (roundNumber: number) => void;
}

export function RoundComparison({
  rounds,
  mapConfig,
  onRoundSelect,
}: RoundComparisonProps) {
  const [leftRound, setLeftRound] = useState<number | null>(rounds.length > 0 ? rounds[0].roundNumber : null);
  const [rightRound, setRightRound] = useState<number | null>(rounds.length > 1 ? rounds[1].roundNumber : null);

  const leftData = useMemo(() => {
    return rounds.find((r) => r.roundNumber === leftRound);
  }, [rounds, leftRound]);

  const rightData = useMemo(() => {
    return rounds.find((r) => r.roundNumber === rightRound);
  }, [rounds, rightRound]);

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <h3 className="text-sm font-semibold text-muted-foreground uppercase tracking-wider">
          Round Comparison
        </h3>
        <span className="text-xs text-muted-foreground">
          Select two rounds to compare
        </span>
      </div>

      {/* Round Selectors */}
      <div className="grid grid-cols-2 gap-4">
        <RoundSelector
          label="Round A"
          rounds={rounds}
          selectedRound={leftRound}
          onSelect={setLeftRound}
        />
        <RoundSelector
          label="Round B"
          rounds={rounds}
          selectedRound={rightRound}
          onSelect={setRightRound}
        />
      </div>

      {/* Comparison View */}
      {leftData && rightData && (
        <div className="space-y-6">
          {/* Summary Comparison */}
          <div className="grid grid-cols-2 gap-4">
            <RoundSummaryCard
              data={leftData}
              onSelect={() => onRoundSelect?.(leftData.roundNumber)}
            />
            <RoundSummaryCard
              data={rightData}
              onSelect={() => onRoundSelect?.(rightData.roundNumber)}
            />
          </div>

          {/* Stats Comparison Table */}
          <ComparisonTable left={leftData} right={rightData} />

          {/* Mini Kill Maps */}
          {mapConfig && (
            <div className="grid grid-cols-2 gap-4">
              <MiniKillMap
                kills={leftData.kills}
                mapConfig={mapConfig}
                roundNumber={leftData.roundNumber}
              />
              <MiniKillMap
                kills={rightData.kills}
                mapConfig={mapConfig}
                roundNumber={rightData.roundNumber}
              />
            </div>
          )}

          {/* Key Differences */}
          <DifferenceHighlights left={leftData} right={rightData} />
        </div>
      )}

      {(!leftData || !rightData) && (
        <div className="text-center text-muted-foreground py-8">
          Select two rounds above to see the comparison
        </div>
      )}
    </div>
  );
}

interface RoundSelectorProps {
  label: string;
  rounds: RoundData[];
  selectedRound: number | null;
  onSelect: (round: number) => void;
}

function RoundSelector({ label, rounds, selectedRound, onSelect }: RoundSelectorProps) {
  return (
    <div className="space-y-2">
      <label className="text-xs font-medium text-muted-foreground">{label}</label>
      <select
        value={selectedRound ?? ''}
        onChange={(e) => onSelect(Number(e.target.value))}
        className="w-full bg-secondary text-sm rounded-lg px-3 py-2 border-none"
      >
        <option value="">Select round...</option>
        {rounds.map((r) => (
          <option key={r.roundNumber} value={r.roundNumber}>
            Round {r.roundNumber} - {r.winner ? `${r.winner} win` : 'Unknown'}
          </option>
        ))}
      </select>
    </div>
  );
}

interface RoundSummaryCardProps {
  data: RoundData;
  onSelect?: () => void;
}

function RoundSummaryCard({ data, onSelect }: RoundSummaryCardProps) {
  const ctKills = data.kills.filter((k) => k.isKiller && k.killerTeam === 'CT').length;
  const tKills = data.kills.filter((k) => k.isKiller && k.killerTeam === 'T').length;

  return (
    <div
      className={cn(
        'rounded-lg p-4 border cursor-pointer transition-colors',
        data.winner === 'CT'
          ? 'bg-ct/5 border-ct/30 hover:bg-ct/10'
          : 'bg-t/5 border-t/30 hover:bg-t/10'
      )}
      onClick={onSelect}
    >
      <div className="flex items-center justify-between mb-3">
        <span className="font-bold text-lg">Round {data.roundNumber}</span>
        <div className="flex items-center gap-2">
          {data.winner === 'CT' ? (
            <Shield className="w-4 h-4 text-ct" />
          ) : (
            <Bomb className="w-4 h-4 text-t" />
          )}
          <span className={cn('font-semibold', data.winner === 'CT' ? 'text-ct' : 'text-t')}>
            {data.winner} Win
          </span>
        </div>
      </div>

      <div className="grid grid-cols-2 gap-3 text-sm">
        <div>
          <span className="text-muted-foreground">CT Kills:</span>
          <span className="ml-2 font-mono">{ctKills}</span>
        </div>
        <div>
          <span className="text-muted-foreground">T Kills:</span>
          <span className="ml-2 font-mono">{tKills}</span>
        </div>
        <div>
          <span className="text-muted-foreground">CT Value:</span>
          <span className="ml-2 font-mono">${data.economy.ctTeamValue.toLocaleString()}</span>
        </div>
        <div>
          <span className="text-muted-foreground">T Value:</span>
          <span className="ml-2 font-mono">${data.economy.tTeamValue.toLocaleString()}</span>
        </div>
      </div>
    </div>
  );
}

interface ComparisonTableProps {
  left: RoundData;
  right: RoundData;
}

function ComparisonTable({ left, right }: ComparisonTableProps) {
  const leftCTKills = left.kills.filter((k) => k.isKiller && k.killerTeam === 'CT').length;
  const leftTKills = left.kills.filter((k) => k.isKiller && k.killerTeam === 'T').length;
  const rightCTKills = right.kills.filter((k) => k.isKiller && k.killerTeam === 'CT').length;
  const rightTKills = right.kills.filter((k) => k.isKiller && k.killerTeam === 'T').length;

  const rows = [
    {
      label: 'Winner',
      left: left.winner,
      right: right.winner,
      compare: 'match',
    },
    {
      label: 'CT Buy',
      left: left.economy.ctBuyType,
      right: right.economy.ctBuyType,
      compare: 'match',
    },
    {
      label: 'T Buy',
      left: left.economy.tBuyType,
      right: right.economy.tBuyType,
      compare: 'match',
    },
    {
      label: 'CT Team Value',
      left: `$${left.economy.ctTeamValue.toLocaleString()}`,
      right: `$${right.economy.ctTeamValue.toLocaleString()}`,
      compare: 'numeric',
      leftVal: left.economy.ctTeamValue,
      rightVal: right.economy.ctTeamValue,
    },
    {
      label: 'T Team Value',
      left: `$${left.economy.tTeamValue.toLocaleString()}`,
      right: `$${right.economy.tTeamValue.toLocaleString()}`,
      compare: 'numeric',
      leftVal: left.economy.tTeamValue,
      rightVal: right.economy.tTeamValue,
    },
    {
      label: 'CT Kills',
      left: leftCTKills.toString(),
      right: rightCTKills.toString(),
      compare: 'numeric',
      leftVal: leftCTKills,
      rightVal: rightCTKills,
    },
    {
      label: 'T Kills',
      left: leftTKills.toString(),
      right: rightTKills.toString(),
      compare: 'numeric',
      leftVal: leftTKills,
      rightVal: rightTKills,
    },
    {
      label: 'Total Kills',
      left: left.kills.filter((k) => k.isKiller).length.toString(),
      right: right.kills.filter((k) => k.isKiller).length.toString(),
      compare: 'numeric',
      leftVal: left.kills.filter((k) => k.isKiller).length,
      rightVal: right.kills.filter((k) => k.isKiller).length,
    },
  ];

  return (
    <div className="rounded-lg border border-border overflow-hidden">
      <table className="w-full text-sm">
        <thead>
          <tr className="bg-secondary/50">
            <th className="px-4 py-2 text-left text-xs font-medium text-muted-foreground">
              Metric
            </th>
            <th className="px-4 py-2 text-center text-xs font-medium text-muted-foreground">
              Round {left.roundNumber}
            </th>
            <th className="px-4 py-2 text-center text-xs font-medium text-muted-foreground">
              Round {right.roundNumber}
            </th>
            <th className="px-4 py-2 text-center text-xs font-medium text-muted-foreground w-20">
              Diff
            </th>
          </tr>
        </thead>
        <tbody>
          {rows.map((row, i) => (
            <tr key={row.label} className={i % 2 === 0 ? 'bg-secondary/20' : ''}>
              <td className="px-4 py-2 text-muted-foreground">{row.label}</td>
              <td className="px-4 py-2 text-center font-mono">{row.left}</td>
              <td className="px-4 py-2 text-center font-mono">{row.right}</td>
              <td className="px-4 py-2 text-center">
                {row.compare === 'match' ? (
                  row.left === row.right ? (
                    <Check className="w-4 h-4 text-green-500 mx-auto" />
                  ) : (
                    <X className="w-4 h-4 text-red-400 mx-auto" />
                  )
                ) : row.leftVal !== undefined && row.rightVal !== undefined ? (
                  <DiffIndicator left={row.leftVal} right={row.rightVal} />
                ) : null}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function DiffIndicator({ left, right }: { left: number; right: number }) {
  const diff = right - left;
  if (diff === 0) return <span className="text-muted-foreground">—</span>;

  return (
    <span className={cn('font-mono text-xs', diff > 0 ? 'text-green-500' : 'text-red-400')}>
      {diff > 0 ? '+' : ''}
      {diff.toLocaleString()}
    </span>
  );
}

interface MiniKillMapProps {
  kills: KillPosition[];
  mapConfig: MapConfig;
  roundNumber: number;
}

function MiniKillMap({ kills, mapConfig, roundNumber }: MiniKillMapProps) {
  const toCanvasCoords = (x: number, y: number) => {
    const canvasX = (x - mapConfig.pos_x) / mapConfig.scale;
    const canvasY = (mapConfig.pos_y - y) / mapConfig.scale;
    return { x: canvasX, y: canvasY };
  };

  const killerPositions = kills.filter((k) => k.isKiller);

  return (
    <div className="space-y-2">
      <span className="text-xs font-medium text-muted-foreground">
        Round {roundNumber} Kills ({killerPositions.length})
      </span>
      <div className="relative rounded-lg overflow-hidden aspect-square">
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
          {killerPositions.map((kill, i) => {
            const { x, y } = toCanvasCoords(kill.x, kill.y);
            const color = kill.killerTeam === 'CT' ? '#6495ED' : '#F4A460';

            return (
              <g key={i}>
                <circle cx={x} cy={y} r={12} fill={color} opacity={0.8} />
                {kill.headshot && (
                  <circle cx={x} cy={y} r={16} fill="none" stroke="#ff6600" strokeWidth={2} />
                )}
              </g>
            );
          })}
        </svg>
      </div>
    </div>
  );
}

interface DifferenceHighlightsProps {
  left: RoundData;
  right: RoundData;
}

function DifferenceHighlights({ left, right }: DifferenceHighlightsProps) {
  const differences: string[] = [];

  // Winner difference
  if (left.winner !== right.winner) {
    differences.push(
      `Different winner: R${left.roundNumber} was ${left.winner}, R${right.roundNumber} was ${right.winner}`
    );
  }

  // Buy type differences
  if (left.economy.ctBuyType !== right.economy.ctBuyType) {
    differences.push(
      `CT buy changed: ${left.economy.ctBuyType} → ${right.economy.ctBuyType}`
    );
  }
  if (left.economy.tBuyType !== right.economy.tBuyType) {
    differences.push(`T buy changed: ${left.economy.tBuyType} → ${right.economy.tBuyType}`);
  }

  // Kill count differences
  const leftTotalKills = left.kills.filter((k) => k.isKiller).length;
  const rightTotalKills = right.kills.filter((k) => k.isKiller).length;
  if (Math.abs(leftTotalKills - rightTotalKills) >= 3) {
    differences.push(
      `Significant kill difference: ${leftTotalKills} vs ${rightTotalKills} kills`
    );
  }

  // Economy difference
  const leftTotalValue = left.economy.ctTeamValue + left.economy.tTeamValue;
  const rightTotalValue = right.economy.ctTeamValue + right.economy.tTeamValue;
  const econDiff = Math.abs(leftTotalValue - rightTotalValue);
  if (econDiff > 10000) {
    differences.push(
      `Large economy difference: $${econDiff.toLocaleString()} total equipment value`
    );
  }

  if (differences.length === 0) {
    return null;
  }

  return (
    <div className="space-y-2">
      <h4 className="text-xs font-semibold text-muted-foreground uppercase">Key Differences</h4>
      <div className="space-y-1">
        {differences.map((diff, i) => (
          <div
            key={i}
            className="flex items-center gap-2 text-sm text-muted-foreground p-2 bg-secondary/30 rounded"
          >
            <ArrowRight className="w-4 h-4 text-yellow-500 shrink-0" />
            {diff}
          </div>
        ))}
      </div>
    </div>
  );
}
