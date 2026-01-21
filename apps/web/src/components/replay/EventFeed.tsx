import type { GameEvent, ParsedRound } from '@cs2-analyzer/shared';
import { Crosshair, Bomb, Timer } from 'lucide-react';

interface EventFeedProps {
  round: ParsedRound | undefined;
  currentTick: number;
}

export function EventFeed({ round, currentTick }: EventFeedProps) {
  if (!round) {
    return null;
  }

  // Get events up to current tick
  const visibleEvents = round.events
    .filter((e) => e.tick <= currentTick)
    .slice(-8); // Show last 8 events

  if (visibleEvents.length === 0) {
    return (
      <div className="p-4 bg-card rounded-lg border text-center text-muted-foreground text-sm">
        No events yet
      </div>
    );
  }

  return (
    <div className="p-4 bg-card rounded-lg border space-y-2">
      <h3 className="text-sm font-medium text-muted-foreground mb-2">
        Event Feed
      </h3>
      <div className="space-y-1">
        {visibleEvents.map((event, index) => (
          <EventRow
            key={`${event.tick}-${index}`}
            event={event}
            roundStartTick={round.startTick}
          />
        ))}
      </div>
    </div>
  );
}

interface EventRowProps {
  event: GameEvent;
  roundStartTick: number;
}

function EventRow({ event, roundStartTick }: EventRowProps) {
  const timeInRound = Math.floor((event.tick - roundStartTick) / 64);
  const minutes = Math.floor(timeInRound / 60);
  const seconds = timeInRound % 60;
  const timeStr = `${minutes}:${seconds.toString().padStart(2, '0')}`;

  if (event.type === 'kill' && event.data.type === 'kill') {
    const { attackerName, victimName, weapon, headshot, noScope, throughSmoke } = event.data;

    return (
      <div className="flex items-center gap-2 text-xs">
        <span className="text-muted-foreground w-10 font-mono">{timeStr}</span>
        <Crosshair className="w-3 h-3 text-destructive" />
        <span className="font-medium">{attackerName}</span>
        <span className="text-muted-foreground flex items-center gap-1">
          <span className="text-[10px]">{weapon}</span>
          {headshot && <span className="text-yellow-500">HS</span>}
          {noScope && <span className="text-purple-500">NS</span>}
          {throughSmoke && <span className="text-gray-400">SM</span>}
        </span>
        <span className="font-medium text-destructive">{victimName}</span>
      </div>
    );
  }

  if (event.data.type === 'bomb_planted') {
    return (
      <div className="flex items-center gap-2 text-xs">
        <span className="text-muted-foreground w-10 font-mono">{timeStr}</span>
        <Bomb className="w-3 h-3 text-yellow-500" />
        <span className="text-yellow-500">Bomb planted at {event.data.site}</span>
      </div>
    );
  }

  if (event.data.type === 'bomb_defused') {
    return (
      <div className="flex items-center gap-2 text-xs">
        <span className="text-muted-foreground w-10 font-mono">{timeStr}</span>
        <Timer className="w-3 h-3 text-green-500" />
        <span className="text-green-500">Bomb defused!</span>
      </div>
    );
  }

  if (event.data.type === 'bomb_exploded') {
    return (
      <div className="flex items-center gap-2 text-xs">
        <span className="text-muted-foreground w-10 font-mono">{timeStr}</span>
        <Bomb className="w-3 h-3 text-red-500" />
        <span className="text-red-500">Bomb exploded!</span>
      </div>
    );
  }

  return null;
}
