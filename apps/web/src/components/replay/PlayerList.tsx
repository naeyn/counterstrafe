import type { TickData, Team } from '@cs2-analyzer/shared';
import { cn } from '@/lib/utils';
import { Skull, Shield, Heart } from 'lucide-react';

interface PlayerListProps {
  tickData: TickData | undefined;
}

export function PlayerList({ tickData }: PlayerListProps) {
  if (!tickData) {
    return (
      <div className="p-4 bg-card rounded-lg border text-center text-muted-foreground">
        No player data
      </div>
    );
  }

  const ctPlayers = tickData.players.filter((p) => p.team === 'CT');
  const tPlayers = tickData.players.filter((p) => p.team === 'T');

  return (
    <div className="grid grid-cols-2 gap-4">
      <TeamList team="CT" players={ctPlayers} />
      <TeamList team="T" players={tPlayers} />
    </div>
  );
}

interface TeamListProps {
  team: Team;
  players: TickData['players'];
}

function TeamList({ team, players }: TeamListProps) {
  const aliveCount = players.filter((p) => p.isAlive).length;

  return (
    <div
      className={cn(
        'rounded-lg border overflow-hidden',
        team === 'CT' ? 'border-ct/30' : 'border-t/30'
      )}
    >
      <div
        className={cn(
          'px-3 py-2 font-medium text-sm flex items-center justify-between',
          team === 'CT' ? 'bg-ct/20 text-ct' : 'bg-t/20 text-t'
        )}
      >
        <span>{team === 'CT' ? 'Counter-Terrorists' : 'Terrorists'}</span>
        <span className="text-xs opacity-70">{aliveCount} alive</span>
      </div>
      <div className="divide-y divide-border">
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
  return (
    <div
      className={cn(
        'px-3 py-2 flex items-center gap-2 text-sm',
        !player.isAlive && 'opacity-50'
      )}
    >
      {/* Status icon */}
      {player.isAlive ? (
        <div
          className={cn(
            'w-2 h-2 rounded-full',
            player.team === 'CT' ? 'bg-ct' : 'bg-t'
          )}
        />
      ) : (
        <Skull className="w-3 h-3 text-destructive" />
      )}

      {/* Name */}
      <span className="flex-1 truncate font-medium">{player.name}</span>

      {/* Health & Armor */}
      {player.isAlive && (
        <div className="flex items-center gap-2 text-xs text-muted-foreground">
          <div className="flex items-center gap-1">
            <Heart className="w-3 h-3 text-green-500" />
            <span>{player.health}</span>
          </div>
          {player.armor > 0 && (
            <div className="flex items-center gap-1">
              <Shield className="w-3 h-3 text-blue-500" />
              <span>{player.armor}</span>
            </div>
          )}
        </div>
      )}

      {/* Weapon */}
      {player.isAlive && (
        <span className="text-xs text-muted-foreground w-16 truncate text-right">
          {player.weapon}
        </span>
      )}
    </div>
  );
}
