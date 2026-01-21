import type { MatchSummary as MatchSummaryType, TeamStats, PlayerStats } from '@counterstrafe/shared';

interface MatchSummaryProps {
  summary: MatchSummaryType;
  teamStats: {
    ct: TeamStats;
    t: TeamStats;
  };
  players: PlayerStats[];
  ctTeamName?: string;
  tTeamName?: string;
}

export function MatchSummary({ summary, teamStats, players, ctTeamName, tTeamName }: MatchSummaryProps) {
  const ctPlayers = players.filter(p => p.startTeam === 'CT');
  const tPlayers = players.filter(p => p.startTeam === 'T');

  // Calculate team totals
  const ctTotalKills = ctPlayers.reduce((sum, p) => sum + p.kills, 0);
  const tTotalKills = tPlayers.reduce((sum, p) => sum + p.kills, 0);
  const ctTotalADR = Math.round(ctPlayers.reduce((sum, p) => sum + p.adr, 0) / ctPlayers.length);
  const tTotalADR = Math.round(tPlayers.reduce((sum, p) => sum + p.adr, 0) / tPlayers.length);

  return (
    <div className="bg-neutral-900 rounded-lg overflow-hidden">
      {/* Score Header */}
      <div className="bg-gradient-to-r from-blue-600 via-neutral-800 to-yellow-600 p-6">
        <div className="flex items-center justify-center gap-8">
          <div className="text-center">
            <div className="text-5xl font-bold text-white">{summary.finalScoreCT}</div>
            <div className="text-blue-300 text-sm mt-1">{ctTeamName || 'Team 1'}</div>
          </div>
          <div className="text-neutral-400 text-xl">-</div>
          <div className="text-center">
            <div className="text-5xl font-bold text-white">{summary.finalScoreT}</div>
            <div className="text-yellow-300 text-sm mt-1">{tTeamName || 'Team 2'}</div>
          </div>
        </div>
        {summary.overtimeRounds > 0 && (
          <div className="text-center mt-2 text-sm text-neutral-400">
            Including {summary.overtimeRounds} overtime rounds
          </div>
        )}
      </div>

      {/* Match Info */}
      <div className="p-4 border-b border-neutral-800">
        <div className="flex justify-around text-center">
          <div>
            <div className="text-2xl font-bold">{summary.totalRounds}</div>
            <div className="text-xs text-neutral-400">Rounds</div>
          </div>
          <div>
            <div className="text-2xl font-bold">{formatDuration(summary.duration)}</div>
            <div className="text-xs text-neutral-400">Duration</div>
          </div>
          <div>
            <div className="text-2xl font-bold">{ctTotalKills + tTotalKills}</div>
            <div className="text-xs text-neutral-400">Total Kills</div>
          </div>
        </div>
      </div>

      {/* Team Comparison */}
      <div className="p-4">
        <h4 className="text-sm font-medium text-neutral-400 mb-4">Team Comparison</h4>

        <div className="space-y-3">
          <ComparisonBar
            label="Rounds Won"
            leftValue={teamStats.ct.roundsWon}
            rightValue={teamStats.t.roundsWon}
            leftColor="blue"
            rightColor="yellow"
          />
          <ComparisonBar
            label="Total Kills"
            leftValue={ctTotalKills}
            rightValue={tTotalKills}
            leftColor="blue"
            rightColor="yellow"
          />
          <ComparisonBar
            label="Avg ADR"
            leftValue={ctTotalADR}
            rightValue={tTotalADR}
            leftColor="blue"
            rightColor="yellow"
          />
          <ComparisonBar
            label="Avg Equipment"
            leftValue={teamStats.ct.avgEquipmentValue}
            rightValue={teamStats.t.avgEquipmentValue}
            leftColor="blue"
            rightColor="yellow"
            format="currency"
          />
        </div>
      </div>

      {/* MVP */}
      {summary.mvp && (
        <div className="p-4 border-t border-neutral-800 bg-gradient-to-r from-amber-900/20 to-amber-900/10">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 bg-amber-500/20 rounded-full flex items-center justify-center">
              <span className="text-amber-400 text-lg">★</span>
            </div>
            <div>
              <div className="text-sm text-amber-400 font-medium">Match MVP</div>
              <div className="text-white font-semibold">{summary.mvp.name}</div>
              <div className="text-xs text-neutral-400">{summary.mvp.reason}</div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

interface ComparisonBarProps {
  label: string;
  leftValue: number;
  rightValue: number;
  leftColor: 'blue' | 'yellow';
  rightColor: 'blue' | 'yellow';
  format?: 'number' | 'currency';
}

function ComparisonBar({
  label,
  leftValue,
  rightValue,
  leftColor,
  rightColor,
  format = 'number',
}: ComparisonBarProps) {
  const total = leftValue + rightValue;
  const leftPercent = total > 0 ? (leftValue / total) * 100 : 50;
  const rightPercent = total > 0 ? (rightValue / total) * 100 : 50;

  const formatValue = (value: number) => {
    if (format === 'currency') {
      return `$${value.toLocaleString()}`;
    }
    return value.toString();
  };

  const colorMap = {
    blue: {
      bg: 'bg-blue-500',
      text: 'text-blue-400',
    },
    yellow: {
      bg: 'bg-yellow-500',
      text: 'text-yellow-400',
    },
  };

  return (
    <div>
      <div className="flex justify-between text-xs mb-1">
        <span className={colorMap[leftColor].text}>{formatValue(leftValue)}</span>
        <span className="text-neutral-500">{label}</span>
        <span className={colorMap[rightColor].text}>{formatValue(rightValue)}</span>
      </div>
      <div className="flex h-2 rounded overflow-hidden bg-neutral-800">
        <div
          className={`${colorMap[leftColor].bg} transition-all`}
          style={{ width: `${leftPercent}%` }}
        />
        <div
          className={`${colorMap[rightColor].bg} transition-all`}
          style={{ width: `${rightPercent}%` }}
        />
      </div>
    </div>
  );
}

function formatDuration(seconds: number): string {
  const mins = Math.floor(seconds / 60);
  const secs = Math.round(seconds % 60);
  return `${mins}:${secs.toString().padStart(2, '0')}`;
}

// Compact version for sidebar
export function MatchSummaryCompact({ summary }: { summary: MatchSummaryType }) {
  return (
    <div className="flex items-center justify-between">
      <div className="flex items-center gap-2">
        <span className="text-2xl font-bold text-blue-400">{summary.finalScoreCT}</span>
        <span className="text-neutral-600">-</span>
        <span className="text-2xl font-bold text-yellow-400">{summary.finalScoreT}</span>
      </div>
      <div className="text-sm text-neutral-400">
        {summary.totalRounds} rounds • {formatDuration(summary.duration)}
      </div>
    </div>
  );
}
