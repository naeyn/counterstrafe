import type { TickData, Team } from '@cs2-analyzer/shared';
import { cn } from '@/lib/utils';
import { Skull, Shield, Heart } from 'lucide-react';

interface PlayerListProps {
  tickData: TickData | undefined;
  side?: 'left' | 'right';
}

export function PlayerList({ tickData, side }: PlayerListProps) {
  if (!tickData) {
    return (
      <div className="card-premium p-6 text-center text-sm text-muted-foreground">
        No player data
      </div>
    );
  }

  const ctPlayers = tickData.players.filter((p) => p.team === 'CT');
  const tPlayers = tickData.players.filter((p) => p.team === 'T');

  // For side layout, stack teams vertically
  if (side) {
    return (
      <div className="space-y-4">
        <TeamCard team="CT" players={ctPlayers} />
        <TeamCard team="T" players={tPlayers} />
      </div>
    );
  }

  // Default: side-by-side
  return (
    <div className="grid grid-cols-2 gap-4">
      <TeamCard team="CT" players={ctPlayers} />
      <TeamCard team="T" players={tPlayers} />
    </div>
  );
}

interface TeamCardProps {
  team: Team;
  players: TickData['players'];
}

function TeamCard({ team, players }: TeamCardProps) {
  const aliveCount = players.filter((p) => p.isAlive).length;
  const isCT = team === 'CT';

  return (
    <div className="card-premium overflow-hidden">
      {/* Team Header */}
      <div
        className={cn(
          'px-4 py-3 flex items-center justify-between border-b',
          isCT ? 'bg-ct/5 border-ct/20' : 'bg-t/5 border-t/20'
        )}
      >
        <div className="flex items-center gap-2">
          <div className={cn(
            'w-2.5 h-2.5 rounded-full',
            isCT ? 'bg-ct' : 'bg-t'
          )} />
          <span className={cn('text-sm font-semibold', isCT ? 'text-ct' : 'text-t')}>
            {isCT ? 'Counter-Terrorists' : 'Terrorists'}
          </span>
        </div>
        <span className={cn(
          'text-xs font-medium px-2 py-0.5 rounded-md',
          isCT ? 'bg-ct/10 text-ct' : 'bg-t/10 text-t'
        )}>
          {aliveCount} alive
        </span>
      </div>

      {/* Players */}
      <div className="divide-y divide-border-subtle">
        {players.map((player) => (
          <PlayerRow key={player.steamId} player={player} />
        ))}
      </div>
    </div>
  );
}

interface PlayerRowProps {
  player: TickData['players'][0];
}

function PlayerRow({ player }: PlayerRowProps) {
  const isCT = player.team === 'CT';

  return (
    <div
      className={cn(
        'px-4 py-3 flex items-center gap-3 transition-colors',
        !player.isAlive && 'opacity-40 bg-card/50'
      )}
    >
      {/* Status indicator */}
      {player.isAlive ? (
        <div
          className={cn(
            'w-2 h-2 rounded-full shrink-0',
            isCT ? 'bg-ct' : 'bg-t'
          )}
        />
      ) : (
        <Skull className="w-4 h-4 text-muted-foreground shrink-0" />
      )}

      {/* Name */}
      <span className="flex-1 text-sm font-medium truncate text-foreground">
        {player.name}
      </span>

      {/* Stats */}
      {player.isAlive && (
        <div className="flex items-center gap-3 text-xs shrink-0">
          <div className="flex items-center gap-1.5">
            <Heart className="w-3.5 h-3.5 text-green-500" />
            <span className="tabular-nums w-7 text-right font-mono text-foreground">
              {player.health}
            </span>
          </div>
          {player.armor > 0 && (
            <div className="flex items-center gap-1.5">
              <Shield className="w-3.5 h-3.5 text-blue-400" />
              <span className="tabular-nums w-7 text-right font-mono text-foreground">
                {player.armor}
              </span>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
