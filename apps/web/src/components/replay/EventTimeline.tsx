import { useMemo, useState } from 'react';
import type { GameEvent, ParsedRound, KillEvent, BombEvent, ReviewFlag } from '@counterstrafe/shared';
import { Skull, Bomb, Timer, Flame, Flag } from 'lucide-react';
import { cn } from '@/lib/utils';
import { ReviewMarkers } from '../review/ReviewMarkers';

interface EventTimelineProps {
  round: ParsedRound | undefined;
  currentTickIndex: number;
  totalTicks: number;
  onSeek: (tickIndex: number) => void;
  reviewFlags?: ReviewFlag[];
  onSelectFlag?: (flag: ReviewFlag) => void;
}

interface TimelineEvent {
  event: GameEvent;
  position: number; // 0-100 percentage
  tickIndex: number;
}

export function EventTimeline({
  round,
  currentTickIndex,
  totalTicks,
  onSeek,
  reviewFlags = [],
  onSelectFlag,
}: EventTimelineProps) {
  const [hoveredEvent, setHoveredEvent] = useState<TimelineEvent | null>(null);

  const timelineEvents = useMemo(() => {
    if (!round || round.ticks.length === 0) return [];

    const events: TimelineEvent[] = [];
    const firstTick = round.ticks[0].tick;
    const lastTick = round.ticks[round.ticks.length - 1].tick;
    const tickRange = lastTick - firstTick;

    for (const event of round.events) {
      // Only show kill and bomb events
      if (
        event.type !== 'kill' &&
        event.data.type !== 'bomb_planted' &&
        event.data.type !== 'bomb_defused' &&
        event.data.type !== 'bomb_exploded'
      ) {
        continue;
      }

      // Calculate position as percentage
      const position = tickRange > 0
        ? ((event.tick - firstTick) / tickRange) * 100
        : 0;

      // Find closest tick index for seeking
      let tickIndex = 0;
      let minDiff = Infinity;
      for (let i = 0; i < round.ticks.length; i++) {
        const diff = Math.abs(round.ticks[i].tick - event.tick);
        if (diff < minDiff) {
          minDiff = diff;
          tickIndex = i;
        }
      }

      events.push({ event, position, tickIndex });
    }

    return events;
  }, [round]);

  // Calculate current position indicator
  const currentPosition = totalTicks > 1
    ? (currentTickIndex / (totalTicks - 1)) * 100
    : 0;

  if (!round) return null;

  return (
    <div className="max-w-[700px] mx-auto">
      <div className="relative h-10 bg-secondary/50 rounded-lg border border-border-subtle overflow-visible">
        {/* Background track */}
        <div className="absolute inset-0 rounded-lg" />

        {/* Event markers */}
        {timelineEvents.map((te, index) => (
          <EventMarker
            key={`${te.event.tick}-${index}`}
            timelineEvent={te}
            onSeek={onSeek}
            onHover={setHoveredEvent}
            isHovered={hoveredEvent === te}
          />
        ))}

        {/* Review flag markers */}
        <ReviewMarkers
          flags={reviewFlags}
          round={round}
          onSeek={onSeek}
          onSelectFlag={onSelectFlag}
        />

        {/* Current position indicator */}
        <div
          className="absolute top-0 bottom-0 w-0.5 bg-primary shadow-glow z-20 transition-all duration-75"
          style={{ left: `${currentPosition}%` }}
        >
          <div className="absolute -top-1 left-1/2 -translate-x-1/2 w-2 h-2 rounded-full bg-primary" />
          <div className="absolute -bottom-1 left-1/2 -translate-x-1/2 w-2 h-2 rounded-full bg-primary" />
        </div>

        {/* Tooltip */}
        {hoveredEvent && (
          <EventTooltip
            event={hoveredEvent.event}
            position={hoveredEvent.position}
            roundStartTick={round.startTick}
          />
        )}
      </div>

      {/* Legend */}
      <div className="flex items-center justify-center gap-4 mt-2 text-xs text-muted-foreground">
        <div className="flex items-center gap-1.5">
          <Skull className="w-3 h-3 text-ct" />
          <span>CT Kill</span>
        </div>
        <div className="flex items-center gap-1.5">
          <Skull className="w-3 h-3 text-t" />
          <span>T Kill</span>
        </div>
        <div className="flex items-center gap-1.5">
          <Bomb className="w-3 h-3 text-t" />
          <span>Plant</span>
        </div>
        <div className="flex items-center gap-1.5">
          <Timer className="w-3 h-3 text-green-500" />
          <span>Defuse</span>
        </div>
        <div className="flex items-center gap-1.5">
          <Flame className="w-3 h-3 text-destructive" />
          <span>Explode</span>
        </div>
        {reviewFlags.length > 0 && (
          <div className="flex items-center gap-1.5">
            <Flag className="w-3 h-3 text-amber-500" />
            <span>Review Flag</span>
          </div>
        )}
      </div>
    </div>
  );
}

interface EventMarkerProps {
  timelineEvent: TimelineEvent;
  onSeek: (tickIndex: number) => void;
  onHover: (event: TimelineEvent | null) => void;
  isHovered: boolean;
}

function EventMarker({ timelineEvent, onSeek, onHover, isHovered }: EventMarkerProps) {
  const { event, position, tickIndex } = timelineEvent;

  const handleClick = () => {
    onSeek(tickIndex);
  };

  // Determine marker style based on event type
  let icon: React.ReactNode;
  let bgColor: string;
  let hoverBgColor: string;

  if (event.type === 'kill' && event.data.type === 'kill') {
    const killData = event.data as KillEvent;
    icon = <Skull className="w-3 h-3" />;
    bgColor = 'bg-neutral-600';
    hoverBgColor = 'hover:bg-neutral-500';

    // Check if it's a headshot for special styling
    if (killData.headshot) {
      bgColor = 'bg-yellow-600';
      hoverBgColor = 'hover:bg-yellow-500';
    }
  } else if (event.data.type === 'bomb_planted') {
    icon = <Bomb className="w-3 h-3" />;
    bgColor = 'bg-t';
    hoverBgColor = 'hover:bg-t/80';
  } else if (event.data.type === 'bomb_defused') {
    icon = <Timer className="w-3 h-3" />;
    bgColor = 'bg-green-500';
    hoverBgColor = 'hover:bg-green-400';
  } else if (event.data.type === 'bomb_exploded') {
    icon = <Flame className="w-3 h-3" />;
    bgColor = 'bg-destructive';
    hoverBgColor = 'hover:bg-destructive/80';
  } else {
    return null;
  }

  return (
    <button
      onClick={handleClick}
      onMouseEnter={() => onHover(timelineEvent)}
      onMouseLeave={() => onHover(null)}
      className={cn(
        'absolute top-1/2 -translate-y-1/2 -translate-x-1/2 z-10',
        'w-6 h-6 rounded-full flex items-center justify-center',
        'text-white transition-all duration-150',
        'ring-2 ring-background',
        bgColor,
        hoverBgColor,
        isHovered && 'scale-125 z-30'
      )}
      style={{ left: `${position}%` }}
    >
      {icon}
    </button>
  );
}

interface EventTooltipProps {
  event: GameEvent;
  position: number;
  roundStartTick: number;
}

function EventTooltip({ event, position, roundStartTick }: EventTooltipProps) {
  const timeInRound = Math.floor((event.tick - roundStartTick) / 64);
  const minutes = Math.floor(timeInRound / 60);
  const seconds = timeInRound % 60;
  const timeStr = `${minutes}:${seconds.toString().padStart(2, '0')}`;

  let content: React.ReactNode;

  if (event.type === 'kill' && event.data.type === 'kill') {
    const { attackerName, victimName, weapon, headshot, noScope, throughSmoke } = event.data as KillEvent;
    content = (
      <div className="flex flex-col gap-1">
        <div className="flex items-center gap-2">
          <span className="font-medium">{attackerName}</span>
          <Skull className="w-3 h-3 text-destructive" />
          <span className="font-medium">{victimName}</span>
        </div>
        <div className="flex items-center gap-2 text-muted-foreground">
          <span>{weapon}</span>
          {headshot && <span className="text-yellow-400 text-xs font-semibold">HS</span>}
          {noScope && <span className="text-purple-400 text-xs font-semibold">NS</span>}
          {throughSmoke && <span className="text-zinc-400 text-xs font-semibold">SM</span>}
        </div>
      </div>
    );
  } else if (event.data.type === 'bomb_planted') {
    const { site, playerName } = event.data as BombEvent;
    content = (
      <div className="flex items-center gap-2">
        <Bomb className="w-3 h-3 text-t" />
        <span>
          {playerName ? `${playerName} planted` : 'Bomb planted'} at{' '}
          <span className="font-semibold">{site}</span>
        </span>
      </div>
    );
  } else if (event.data.type === 'bomb_defused') {
    const { playerName } = event.data as BombEvent;
    content = (
      <div className="flex items-center gap-2">
        <Timer className="w-3 h-3 text-green-500" />
        <span>{playerName ? `${playerName} defused` : 'Bomb defused'}</span>
      </div>
    );
  } else if (event.data.type === 'bomb_exploded') {
    content = (
      <div className="flex items-center gap-2">
        <Flame className="w-3 h-3 text-destructive" />
        <span>Bomb exploded</span>
      </div>
    );
  }

  // Calculate tooltip position - flip if too close to edge
  const tooltipLeft = position < 15 ? '0%' : position > 85 ? '100%' : `${position}%`;
  const translateX = position < 15 ? '0%' : position > 85 ? '-100%' : '-50%';

  return (
    <div
      className="absolute bottom-full mb-2 z-40 pointer-events-none"
      style={{ left: tooltipLeft, transform: `translateX(${translateX})` }}
    >
      <div className="bg-popover border border-border rounded-lg px-3 py-2 shadow-lg text-sm whitespace-nowrap">
        <div className="text-xs text-muted-foreground mb-1 font-mono">{timeStr}</div>
        {content}
      </div>
    </div>
  );
}
