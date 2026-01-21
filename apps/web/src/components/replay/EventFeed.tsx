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

  const visibleEvents = round.events
    .filter((e) => e.tick <= currentTick)
    .slice(-10);

  return (
    <div className="card-premium overflow-hidden h-full flex flex-col">
      {/* Header */}
      <div className="px-4 py-3 border-b border-border-subtle bg-card/50">
        <span className="text-sm font-semibold text-foreground">Events</span>
      </div>

      {/* Events */}
      <div className="flex-1 p-3 space-y-1.5 overflow-y-auto">
        {visibleEvents.length === 0 ? (
          <div className="px-3 py-12 text-center text-sm text-muted-foreground">
            No events yet
          </div>
        ) : (
          visibleEvents.map((event, index) => (
            <EventRow
              key={`${event.tick}-${index}`}
              event={event}
              roundStartTick={round.startTick}
            />
          ))
        )}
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
      <div className="flex items-center gap-2.5 px-3 py-2 rounded-lg hover:bg-secondary/50 transition-colors">
        <span className="text-xs text-muted-foreground font-mono w-10 shrink-0 tabular-nums">
          {timeStr}
        </span>
        <span className="text-sm font-medium truncate text-foreground">
          {attackerName}
        </span>
        <div className="flex items-center gap-1.5 shrink-0">
          <Crosshair className="w-3.5 h-3.5 text-destructive" />
          <span className="text-xs text-muted-foreground font-medium">{weapon}</span>
          {headshot && (
            <span className="text-[10px] bg-yellow-500/20 text-yellow-400 font-semibold px-1.5 py-0.5 rounded">
              HS
            </span>
          )}
          {noScope && (
            <span className="text-[10px] bg-purple-500/20 text-purple-400 font-semibold px-1.5 py-0.5 rounded">
              NS
            </span>
          )}
          {throughSmoke && (
            <span className="text-[10px] bg-zinc-500/20 text-zinc-400 font-semibold px-1.5 py-0.5 rounded">
              SM
            </span>
          )}
        </div>
        <span className="text-sm font-medium truncate text-destructive">
          {victimName}
        </span>
      </div>
    );
  }

  if (event.data.type === 'bomb_planted') {
    return (
      <div className="flex items-center gap-2.5 px-3 py-2 rounded-lg bg-t/5 border border-t/20">
        <span className="text-xs text-muted-foreground font-mono w-10 shrink-0 tabular-nums">
          {timeStr}
        </span>
        <Bomb className="w-3.5 h-3.5 text-t shrink-0" />
        <span className="text-sm text-t">
          Bomb planted at <span className="font-semibold">{event.data.site}</span>
        </span>
      </div>
    );
  }

  if (event.data.type === 'bomb_defused') {
    return (
      <div className="flex items-center gap-2.5 px-3 py-2 rounded-lg bg-green-500/5 border border-green-500/20">
        <span className="text-xs text-muted-foreground font-mono w-10 shrink-0 tabular-nums">
          {timeStr}
        </span>
        <Timer className="w-3.5 h-3.5 text-green-500 shrink-0" />
        <span className="text-sm text-green-400 font-semibold">Bomb defused</span>
      </div>
    );
  }

  if (event.data.type === 'bomb_exploded') {
    return (
      <div className="flex items-center gap-2.5 px-3 py-2 rounded-lg bg-destructive/5 border border-destructive/20">
        <span className="text-xs text-muted-foreground font-mono w-10 shrink-0 tabular-nums">
          {timeStr}
        </span>
        <Bomb className="w-3.5 h-3.5 text-destructive shrink-0" />
        <span className="text-sm text-destructive font-semibold">Bomb exploded</span>
      </div>
    );
  }

  return null;
}
