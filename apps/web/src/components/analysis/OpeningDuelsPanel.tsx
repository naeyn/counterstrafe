import { useMemo } from 'react';
import type { OpeningDuel, PlayerStats } from '@counterstrafe/shared';

interface OpeningDuelsPanelProps {
  openingDuels: OpeningDuel[];
  players: PlayerStats[];
  ctTeamName?: string;
  tTeamName?: string;
}

export function OpeningDuelsPanel({ openingDuels, players, ctTeamName, tTeamName }: OpeningDuelsPanelProps) {
  const team1Name = ctTeamName || 'Team 1';
  const team2Name = tTeamName || 'Team 2';
  // Calculate opening duel stats per player
  const playerDuelStats = useMemo(() => {
    const stats = new Map<string, { wins: number; losses: number; name: string; team: 'CT' | 'T' }>();

    // Initialize all players
    for (const player of players) {
      stats.set(player.steamId, {
        wins: 0,
        losses: 0,
        name: player.name,
        team: player.startTeam,
      });
    }

    // Count wins/losses
    for (const duel of openingDuels) {
      const winnerStats = stats.get(duel.winner);
      const loserStats = stats.get(duel.loser);
      if (winnerStats) winnerStats.wins++;
      if (loserStats) loserStats.losses++;
    }

    return Array.from(stats.entries())
      .map(([steamId, data]) => ({
        steamId,
        ...data,
        total: data.wins + data.losses,
        winRate: data.wins + data.losses > 0
          ? (data.wins / (data.wins + data.losses)) * 100
          : 0,
      }))
      .filter(p => p.total > 0)
      .sort((a, b) => b.winRate - a.winRate);
  }, [openingDuels, players]);

  // Team opening duel stats
  const teamStats = useMemo(() => {
    let ctWins = 0;
    let tWins = 0;

    for (const duel of openingDuels) {
      if (duel.winnerTeam === 'CT') ctWins++;
      else tWins++;
    }

    return { ctWins, tWins };
  }, [openingDuels]);

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <h3 className="text-sm font-semibold text-muted-foreground uppercase tracking-wider">
          Opening Duels
        </h3>
        <div className="flex items-center gap-4 text-sm">
          <span className="flex items-center gap-2">
            <span className="w-3 h-3 bg-ct rounded-full" />
            <span className="text-ct font-medium">{team1Name}: {teamStats.ctWins}</span>
          </span>
          <span className="text-muted-foreground">-</span>
          <span className="flex items-center gap-2">
            <span className="text-t font-medium">{team2Name}: {teamStats.tWins}</span>
            <span className="w-3 h-3 bg-t rounded-full" />
          </span>
        </div>
      </div>

      {/* Player stats table */}
      <div className="overflow-x-auto">
        <table className="w-full text-sm">
          <thead>
            <tr className="border-b border-border">
              <th className="text-left py-3 px-2 font-medium text-muted-foreground">Player</th>
              <th className="text-center py-3 px-2 font-medium text-muted-foreground">Attempts</th>
              <th className="text-center py-3 px-2 font-medium text-green-500">Wins</th>
              <th className="text-center py-3 px-2 font-medium text-red-400">Losses</th>
              <th className="text-center py-3 px-2 font-medium text-muted-foreground">Win Rate</th>
            </tr>
          </thead>
          <tbody>
            {playerDuelStats.map((player) => (
              <tr
                key={player.steamId}
                className="border-b border-border/50 hover:bg-secondary/30 transition-colors"
              >
                <td className="py-3 px-2">
                  <div className="flex items-center gap-2">
                    <span
                      className={`w-2 h-2 rounded-full ${
                        player.team === 'CT' ? 'bg-ct' : 'bg-t'
                      }`}
                    />
                    <span className="font-medium truncate max-w-[120px]">{player.name}</span>
                  </div>
                </td>
                <td className="py-3 px-2 text-center text-muted-foreground">{player.total}</td>
                <td className="py-3 px-2 text-center text-green-500 font-medium">{player.wins}</td>
                <td className="py-3 px-2 text-center text-red-400">{player.losses}</td>
                <td className="py-3 px-2 text-center">
                  <WinRateBar winRate={player.winRate} />
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {/* Recent duels */}
      <div className="mt-6">
        <h4 className="text-xs font-medium text-muted-foreground uppercase tracking-wider mb-3">
          Round by Round
        </h4>
        <div className="flex flex-wrap gap-1">
          {openingDuels.map((duel) => (
            <div
              key={duel.round}
              className={`w-7 h-7 rounded flex items-center justify-center text-xs font-medium ${
                duel.winnerTeam === 'CT'
                  ? 'bg-ct/20 text-ct border border-ct/30'
                  : 'bg-t/20 text-t border border-t/30'
              }`}
              title={`R${duel.round}: ${duel.winnerName} (${duel.winnerTeam}) killed ${duel.loserName} with ${duel.weapon}${duel.headshot ? ' (HS)' : ''}`}
            >
              {duel.round}
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

function WinRateBar({ winRate }: { winRate: number }) {
  const color = winRate >= 60 ? 'bg-green-500' : winRate >= 40 ? 'bg-yellow-500' : 'bg-red-400';

  return (
    <div className="flex items-center gap-2">
      <div className="w-16 h-2 bg-secondary rounded-full overflow-hidden">
        <div
          className={`h-full ${color} transition-all`}
          style={{ width: `${winRate}%` }}
        />
      </div>
      <span className="text-xs font-mono w-10 text-right">{winRate.toFixed(0)}%</span>
    </div>
  );
}
