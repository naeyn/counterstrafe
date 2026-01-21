import { useMemo, useState } from 'react';
import type { PlayerStats, Team } from '@counterstrafe/shared';
import { cn } from '@/lib/utils';
import { Trophy, Skull, Shield } from 'lucide-react';

interface ClutchFinderPanelProps {
  players: PlayerStats[];
  // Future: will enable jumping to clutch replay
  _onSeekToRound?: (round: number) => void;
  ctTeamName?: string;
  tTeamName?: string;
}

type FilterType = 'all' | 'won' | 'lost';
type SortType = 'total' | 'winRate' | 'won';

export function ClutchFinderPanel({ players, ctTeamName, tTeamName }: ClutchFinderPanelProps) {
  const team1Name = ctTeamName || 'Team 1';
  const team2Name = tTeamName || 'Team 2';
  const [filterType, setFilterType] = useState<FilterType>('all');
  const [sortBy, setSortBy] = useState<SortType>('total');
  const [teamFilter, setTeamFilter] = useState<'all' | 'ct' | 't'>('all');

  // Calculate clutch rankings
  const clutchRankings = useMemo(() => {
    return players
      .map((player) => {
        const total = player.clutchesWon + player.clutchesLost;
        const winRate = total > 0 ? (player.clutchesWon / total) * 100 : 0;

        return {
          player,
          won: player.clutchesWon,
          lost: player.clutchesLost,
          total,
          winRate,
        };
      })
      .filter((p) => {
        // Filter by team
        if (teamFilter === 'ct' && p.player.startTeam !== 'CT') return false;
        if (teamFilter === 't' && p.player.startTeam !== 'T') return false;

        // Filter by result
        if (filterType === 'won') return p.won > 0;
        if (filterType === 'lost') return p.lost > 0;
        return p.total > 0;
      })
      .sort((a, b) => {
        switch (sortBy) {
          case 'winRate':
            return b.winRate - a.winRate;
          case 'won':
            return b.won - a.won;
          case 'total':
          default:
            return b.total - a.total;
        }
      });
  }, [players, filterType, sortBy, teamFilter]);

  // Aggregate stats
  const stats = useMemo(() => {
    const totalClutches = players.reduce(
      (acc, p) => acc + p.clutchesWon + p.clutchesLost,
      0
    );
    const totalWon = players.reduce((acc, p) => acc + p.clutchesWon, 0);

    const ctWon = players
      .filter((p) => p.startTeam === 'CT')
      .reduce((acc, p) => acc + p.clutchesWon, 0);
    const ctTotal = players
      .filter((p) => p.startTeam === 'CT')
      .reduce((acc, p) => acc + p.clutchesWon + p.clutchesLost, 0);

    const tWon = players
      .filter((p) => p.startTeam === 'T')
      .reduce((acc, p) => acc + p.clutchesWon, 0);
    const tTotal = players
      .filter((p) => p.startTeam === 'T')
      .reduce((acc, p) => acc + p.clutchesWon + p.clutchesLost, 0);

    return {
      totalClutches,
      totalWon,
      overallWinRate: totalClutches > 0 ? (totalWon / totalClutches) * 100 : 0,
      ctWon,
      ctTotal,
      ctWinRate: ctTotal > 0 ? (ctWon / ctTotal) * 100 : 0,
      tWon,
      tTotal,
      tWinRate: tTotal > 0 ? (tWon / tTotal) * 100 : 0,
    };
  }, [players]);

  // Find clutch king (most clutches won)
  const clutchKing = useMemo(() => {
    return players.reduce(
      (king, player) => {
        if (player.clutchesWon > (king?.clutchesWon ?? 0)) {
          return player;
        }
        return king;
      },
      null as PlayerStats | null
    );
  }, [players]);

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <h3 className="text-sm font-semibold text-muted-foreground uppercase tracking-wider">
          Clutch Performance
        </h3>
        <span className="text-xs text-muted-foreground">
          {stats.totalClutches} total situations
        </span>
      </div>

      {/* Summary Stats */}
      <div className="grid grid-cols-3 gap-4">
        <div className="bg-secondary/30 rounded-lg p-3 text-center">
          <div className="text-2xl font-bold text-green-500">{stats.totalWon}</div>
          <div className="text-xs text-muted-foreground">Won</div>
        </div>
        <div className="bg-secondary/30 rounded-lg p-3 text-center">
          <div className="text-2xl font-bold text-foreground">
            {stats.overallWinRate.toFixed(0)}%
          </div>
          <div className="text-xs text-muted-foreground">Win Rate</div>
        </div>
        <div className="bg-secondary/30 rounded-lg p-3 text-center">
          <div className="text-2xl font-bold text-red-400">
            {stats.totalClutches - stats.totalWon}
          </div>
          <div className="text-xs text-muted-foreground">Lost</div>
        </div>
      </div>

      {/* Team Comparison */}
      <div className="grid grid-cols-2 gap-4">
        <div className="bg-ct/5 rounded-lg p-3">
          <div className="text-xs font-semibold text-ct mb-2">{team1Name}</div>
          <div className="flex items-center justify-between">
            <span className="text-lg font-bold">
              {stats.ctWon}/{stats.ctTotal}
            </span>
            <span className="text-sm text-muted-foreground">
              {stats.ctWinRate.toFixed(0)}%
            </span>
          </div>
          <ClutchBar won={stats.ctWon} total={stats.ctTotal} team="CT" />
        </div>
        <div className="bg-t/5 rounded-lg p-3">
          <div className="text-xs font-semibold text-t mb-2">{team2Name}</div>
          <div className="flex items-center justify-between">
            <span className="text-lg font-bold">
              {stats.tWon}/{stats.tTotal}
            </span>
            <span className="text-sm text-muted-foreground">
              {stats.tWinRate.toFixed(0)}%
            </span>
          </div>
          <ClutchBar won={stats.tWon} total={stats.tTotal} team="T" />
        </div>
      </div>

      {/* Clutch King */}
      {clutchKing && clutchKing.clutchesWon > 0 && (
        <div className="bg-gradient-to-r from-yellow-500/10 to-orange-500/10 border border-yellow-500/20 rounded-lg p-4">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-full bg-yellow-500/20 flex items-center justify-center">
              <Trophy className="w-5 h-5 text-yellow-500" />
            </div>
            <div className="flex-1">
              <div className="text-xs text-yellow-500 font-semibold uppercase">
                Clutch King
              </div>
              <div className="flex items-center gap-2">
                <span
                  className={cn(
                    'w-2 h-2 rounded-full',
                    clutchKing.startTeam === 'CT' ? 'bg-ct' : 'bg-t'
                  )}
                />
                <span className="font-semibold">{clutchKing.name}</span>
                <span className="text-muted-foreground text-sm">
                  {clutchKing.clutchesWon} won / {clutchKing.clutchesLost} lost
                </span>
              </div>
            </div>
            <div className="text-right">
              <div className="text-2xl font-bold text-yellow-500">
                {clutchKing.clutchesWon + clutchKing.clutchesLost > 0
                  ? (
                      (clutchKing.clutchesWon /
                        (clutchKing.clutchesWon + clutchKing.clutchesLost)) *
                      100
                    ).toFixed(0)
                  : 0}
                %
              </div>
              <div className="text-xs text-muted-foreground">Win Rate</div>
            </div>
          </div>
        </div>
      )}

      {/* Filters */}
      <div className="flex flex-wrap gap-4">
        <div className="flex gap-2">
          <FilterButton active={filterType === 'all'} onClick={() => setFilterType('all')}>
            All
          </FilterButton>
          <FilterButton active={filterType === 'won'} onClick={() => setFilterType('won')}>
            Won
          </FilterButton>
          <FilterButton active={filterType === 'lost'} onClick={() => setFilterType('lost')}>
            Lost
          </FilterButton>
        </div>

        <div className="flex gap-2">
          <FilterButton active={teamFilter === 'all'} onClick={() => setTeamFilter('all')}>
            Both
          </FilterButton>
          <FilterButton
            active={teamFilter === 'ct'}
            onClick={() => setTeamFilter('ct')}
            className="text-ct"
          >
            {team1Name}
          </FilterButton>
          <FilterButton
            active={teamFilter === 't'}
            onClick={() => setTeamFilter('t')}
            className="text-t"
          >
            {team2Name}
          </FilterButton>
        </div>

        <div className="flex gap-2">
          <FilterButton active={sortBy === 'total'} onClick={() => setSortBy('total')}>
            Total
          </FilterButton>
          <FilterButton active={sortBy === 'won'} onClick={() => setSortBy('won')}>
            Won
          </FilterButton>
          <FilterButton active={sortBy === 'winRate'} onClick={() => setSortBy('winRate')}>
            Win %
          </FilterButton>
        </div>
      </div>

      {/* Player Rankings */}
      <div className="space-y-2">
        {clutchRankings.length === 0 ? (
          <div className="text-center text-muted-foreground py-8">
            No clutch situations found with current filters
          </div>
        ) : (
          clutchRankings.map((data, index) => (
            <div
              key={data.player.steamId}
              className={cn(
                'flex items-center gap-3 p-3 rounded-lg',
                'bg-secondary/30 hover:bg-secondary/50 transition-colors'
              )}
            >
              <span className="text-xs font-bold text-muted-foreground w-5">
                #{index + 1}
              </span>

              <span
                className={cn(
                  'w-2.5 h-2.5 rounded-full shrink-0',
                  data.player.startTeam === 'CT' ? 'bg-ct' : 'bg-t'
                )}
              />

              <span className="flex-1 font-medium truncate">{data.player.name}</span>

              <div className="flex items-center gap-4 text-sm">
                <div className="flex items-center gap-1">
                  <Shield className="w-4 h-4 text-green-500" />
                  <span className="font-mono w-4 text-right">{data.won}</span>
                </div>

                <div className="flex items-center gap-1">
                  <Skull className="w-4 h-4 text-red-400" />
                  <span className="font-mono w-4 text-right">{data.lost}</span>
                </div>

                <ClutchWinRateBar winRate={data.winRate} />

                <span className="font-mono w-10 text-right text-muted-foreground">
                  {data.winRate.toFixed(0)}%
                </span>
              </div>
            </div>
          ))
        )}
      </div>

      {/* Info Note */}
      <div className="text-xs text-muted-foreground text-center pt-2 border-t border-border">
        A clutch is when a player is the last alive on their team and wins/loses the round
      </div>
    </div>
  );
}

interface ClutchBarProps {
  won: number;
  total: number;
  team: Team;
}

function ClutchBar({ won, total, team }: ClutchBarProps) {
  const percentage = total > 0 ? (won / total) * 100 : 0;

  return (
    <div className="h-2 bg-secondary rounded-full overflow-hidden mt-2">
      <div
        className={cn(
          'h-full transition-all duration-300',
          team === 'CT' ? 'bg-ct' : 'bg-t'
        )}
        style={{ width: `${percentage}%` }}
      />
    </div>
  );
}

function ClutchWinRateBar({ winRate }: { winRate: number }) {
  const color =
    winRate >= 60
      ? 'bg-green-500'
      : winRate >= 40
      ? 'bg-yellow-500'
      : 'bg-red-400';

  return (
    <div className="w-16 h-2 bg-secondary rounded-full overflow-hidden">
      <div
        className={cn('h-full transition-all', color)}
        style={{ width: `${Math.min(100, winRate)}%` }}
      />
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
