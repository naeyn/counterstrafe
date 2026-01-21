import { useMemo } from 'react';
import type { GrenadePosition, UtilityStats, PlayerStats, Team } from '@counterstrafe/shared';
import { cn } from '@/lib/utils';

interface FlashEffectivenessPanelProps {
  grenadePositions: GrenadePosition[];
  utilityStats: Record<string, UtilityStats>;
  players: PlayerStats[];
  onSeek?: (round: number, tickIndex: number) => void;
  ctTeamName?: string;
  tTeamName?: string;
}

interface FlashQuality {
  good: number; // 2+ enemies
  solo: number; // 1 enemy
  wasted: number; // 0 enemies
  team: number; // only teammates
}

export function FlashEffectivenessPanel({
  grenadePositions,
  utilityStats,
  players,
  onSeek,
  ctTeamName,
  tTeamName,
}: FlashEffectivenessPanelProps) {
  const team1Name = ctTeamName || 'Team 1';
  const team2Name = tTeamName || 'Team 2';
  // Filter to only flashbangs
  const flashes = useMemo(() => {
    return grenadePositions.filter((g) => g.grenadeType === 'flashbang');
  }, [grenadePositions]);

  // Calculate flash quality distribution per team
  const teamFlashQuality = useMemo(() => {
    const ct: FlashQuality = { good: 0, solo: 0, wasted: 0, team: 0 };
    const t: FlashQuality = { good: 0, solo: 0, wasted: 0, team: 0 };

    for (const flash of flashes) {
      const quality = flash.throwerTeam === 'CT' ? ct : t;
      const enemies = flash.enemiesBlinded ?? 0;
      const total = flash.playersBlinded ?? 0;
      const teammates = total - enemies;

      if (enemies >= 2) {
        quality.good++;
      } else if (enemies === 1) {
        quality.solo++;
      } else if (teammates > 0) {
        quality.team++;
      } else {
        quality.wasted++;
      }
    }

    return { ct, t };
  }, [flashes]);

  // Player flash effectiveness ranking
  const playerRankings = useMemo(() => {
    return players
      .map((player) => {
        const stats = utilityStats[player.steamId];
        if (!stats || stats.flashesThrown === 0) return null;

        const effectiveness =
          stats.flashesThrown > 0
            ? (stats.enemiesFlashed / stats.flashesThrown) * 100
            : 0;

        const avgBlindTime =
          stats.enemiesFlashed > 0
            ? stats.totalEnemyBlindTime / stats.enemiesFlashed
            : 0;

        return {
          player,
          flashesThrown: stats.flashesThrown,
          enemiesFlashed: stats.enemiesFlashed,
          teammatesFlashed: stats.teammatesFlashed,
          effectiveness,
          avgBlindTime,
          totalBlindTime: stats.totalEnemyBlindTime,
        };
      })
      .filter(Boolean)
      .sort((a, b) => (b?.effectiveness ?? 0) - (a?.effectiveness ?? 0));
  }, [players, utilityStats]);

  // Most impactful flashes (sorted by enemies blinded)
  const topFlashes = useMemo(() => {
    return flashes
      .filter((f) => (f.enemiesBlinded ?? 0) >= 2)
      .sort((a, b) => (b.enemiesBlinded ?? 0) - (a.enemiesBlinded ?? 0))
      .slice(0, 5);
  }, [flashes]);

  const totalCTFlashes = Object.values(teamFlashQuality.ct).reduce((a, b) => a + b, 0);
  const totalTFlashes = Object.values(teamFlashQuality.t).reduce((a, b) => a + b, 0);

  return (
    <div className="space-y-6">
      <h3 className="text-sm font-semibold text-muted-foreground uppercase tracking-wider">
        Flash Effectiveness
      </h3>

      {/* Team Flash Quality Charts */}
      <div className="grid grid-cols-2 gap-6">
        <TeamFlashChart team="CT" quality={teamFlashQuality.ct} total={totalCTFlashes} teamName={team1Name} />
        <TeamFlashChart team="T" quality={teamFlashQuality.t} total={totalTFlashes} teamName={team2Name} />
      </div>

      {/* Player Rankings */}
      <div className="space-y-3">
        <h4 className="text-xs font-semibold text-muted-foreground uppercase">
          Player Flash Rankings
        </h4>
        <div className="space-y-2">
          {playerRankings.slice(0, 5).map((data, index) => {
            if (!data) return null;
            const { player, flashesThrown, enemiesFlashed, effectiveness, totalBlindTime } = data;

            return (
              <div
                key={player.steamId}
                className="flex items-center gap-3 p-2 rounded-lg bg-secondary/30"
              >
                <span className="text-xs font-bold text-muted-foreground w-4">
                  #{index + 1}
                </span>
                <span
                  className={cn(
                    'w-2 h-2 rounded-full shrink-0',
                    player.startTeam === 'CT' ? 'bg-ct' : 'bg-t'
                  )}
                />
                <span className="flex-1 text-sm font-medium truncate">{player.name}</span>
                <div className="flex items-center gap-4 text-xs">
                  <span className="text-muted-foreground">
                    {flashesThrown} thrown
                  </span>
                  <span className="text-green-500 font-medium">
                    {enemiesFlashed} hit
                  </span>
                  <EffectivenessBar effectiveness={effectiveness} />
                  <span className="font-mono w-12 text-right">
                    {totalBlindTime.toFixed(1)}s
                  </span>
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* Top Flashes */}
      {topFlashes.length > 0 && (
        <div className="space-y-3">
          <h4 className="text-xs font-semibold text-muted-foreground uppercase">
            Most Impactful Flashes
          </h4>
          <div className="space-y-1">
            {topFlashes.map((flash, index) => (
              <div
                key={`${flash.round}-${flash.tick}-${index}`}
                className={cn(
                  'flex items-center gap-3 p-2 rounded-lg text-sm',
                  'bg-yellow-500/10 border border-yellow-500/20',
                  onSeek && 'cursor-pointer hover:bg-yellow-500/20'
                )}
                onClick={() => onSeek?.(flash.round, Math.floor(flash.tick / 8))}
              >
                <span
                  className={cn(
                    'w-6 h-6 rounded-full flex items-center justify-center text-xs font-bold',
                    flash.throwerTeam === 'CT' ? 'bg-ct/20 text-ct' : 'bg-t/20 text-t'
                  )}
                >
                  {flash.enemiesBlinded}
                </span>
                <span className="font-medium">{flash.throwerName}</span>
                <span className="text-muted-foreground">
                  flashed {flash.enemiesBlinded} enemies in Round {flash.round}
                </span>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Legend */}
      <div className="flex justify-center gap-4 text-xs text-muted-foreground pt-2 border-t border-border">
        <div className="flex items-center gap-1.5">
          <div className="w-3 h-3 rounded bg-green-500" />
          <span>Good (2+)</span>
        </div>
        <div className="flex items-center gap-1.5">
          <div className="w-3 h-3 rounded bg-yellow-500" />
          <span>Solo (1)</span>
        </div>
        <div className="flex items-center gap-1.5">
          <div className="w-3 h-3 rounded bg-red-500" />
          <span>Team</span>
        </div>
        <div className="flex items-center gap-1.5">
          <div className="w-3 h-3 rounded bg-neutral-500" />
          <span>Wasted</span>
        </div>
      </div>
    </div>
  );
}

interface TeamFlashChartProps {
  team: Team;
  quality: FlashQuality;
  total: number;
  teamName?: string;
}

function TeamFlashChart({ team, quality, total, teamName }: TeamFlashChartProps) {
  const displayName = teamName || team;

  if (total === 0) {
    return (
      <div className={cn('p-4 rounded-lg', team === 'CT' ? 'bg-ct/5' : 'bg-t/5')}>
        <div className={cn('text-sm font-semibold mb-2', team === 'CT' ? 'text-ct' : 'text-t')}>
          {displayName}
        </div>
        <div className="text-muted-foreground text-sm">No flashes thrown</div>
      </div>
    );
  }

  const goodPct = (quality.good / total) * 100;
  const soloPct = (quality.solo / total) * 100;
  const teamPct = (quality.team / total) * 100;
  const wastedPct = (quality.wasted / total) * 100;

  return (
    <div className={cn('p-4 rounded-lg', team === 'CT' ? 'bg-ct/5' : 'bg-t/5')}>
      <div className={cn('text-sm font-semibold mb-3', team === 'CT' ? 'text-ct' : 'text-t')}>
        {displayName} ({total})
      </div>

      {/* Stacked bar */}
      <div className="h-4 rounded-full overflow-hidden flex bg-neutral-800 mb-3">
        {goodPct > 0 && (
          <div
            className="bg-green-500 transition-all"
            style={{ width: `${goodPct}%` }}
            title={`Good: ${quality.good} (${goodPct.toFixed(0)}%)`}
          />
        )}
        {soloPct > 0 && (
          <div
            className="bg-yellow-500 transition-all"
            style={{ width: `${soloPct}%` }}
            title={`Solo: ${quality.solo} (${soloPct.toFixed(0)}%)`}
          />
        )}
        {teamPct > 0 && (
          <div
            className="bg-red-500 transition-all"
            style={{ width: `${teamPct}%` }}
            title={`Team: ${quality.team} (${teamPct.toFixed(0)}%)`}
          />
        )}
        {wastedPct > 0 && (
          <div
            className="bg-neutral-500 transition-all"
            style={{ width: `${wastedPct}%` }}
            title={`Wasted: ${quality.wasted} (${wastedPct.toFixed(0)}%)`}
          />
        )}
      </div>

      {/* Stats */}
      <div className="grid grid-cols-2 gap-2 text-xs">
        <div className="flex justify-between">
          <span className="text-green-500">Good</span>
          <span className="font-mono">{quality.good}</span>
        </div>
        <div className="flex justify-between">
          <span className="text-yellow-500">Solo</span>
          <span className="font-mono">{quality.solo}</span>
        </div>
        <div className="flex justify-between">
          <span className="text-red-500">Team</span>
          <span className="font-mono">{quality.team}</span>
        </div>
        <div className="flex justify-between">
          <span className="text-neutral-400">Wasted</span>
          <span className="font-mono">{quality.wasted}</span>
        </div>
      </div>
    </div>
  );
}

function EffectivenessBar({ effectiveness }: { effectiveness: number }) {
  const color =
    effectiveness >= 60
      ? 'bg-green-500'
      : effectiveness >= 40
      ? 'bg-yellow-500'
      : 'bg-red-400';

  return (
    <div className="flex items-center gap-2">
      <div className="w-16 h-2 bg-secondary rounded-full overflow-hidden">
        <div
          className={cn('h-full transition-all', color)}
          style={{ width: `${Math.min(100, effectiveness)}%` }}
        />
      </div>
      <span className="font-mono w-10 text-right">{effectiveness.toFixed(0)}%</span>
    </div>
  );
}
