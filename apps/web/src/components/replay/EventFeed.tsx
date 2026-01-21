import { useState } from 'react';
import type { GameEvent, ParsedRound, PlayerHurtEvent, PlayerBlindEvent, GrenadeDetonateEvent } from '@counterstrafe/shared';
import { Crosshair, Bomb, Timer, Eye, Flame, Wind, Zap, List, ListTree } from 'lucide-react';
import { cn } from '@/lib/utils';

interface EventFeedProps {
  round: ParsedRound | undefined;
  currentTick: number;
}

export function EventFeed({ round, currentTick }: EventFeedProps) {
  const [detailedMode, setDetailedMode] = useState(false);

  if (!round) {
    return null;
  }

  // Find first kill tick for highlighting
  const firstKillTick = round.events.find(
    (e) => e.type === 'kill' && e.data.type === 'kill'
  )?.tick;

  // Filter events based on mode
  const filteredEvents = round.events.filter((e) => {
    if (e.tick > currentTick) return false;

    if (detailedMode) {
      // Show all event types in detailed mode
      return ['kill', 'bomb_planted', 'bomb_defused', 'bomb_exploded', 'player_hurt', 'player_blind', 'grenade_detonate'].includes(e.data.type);
    } else {
      // Simple mode: only kills and bomb events
      return ['kill', 'bomb_planted', 'bomb_defused', 'bomb_exploded'].includes(e.data.type);
    }
  });

  const visibleEvents = filteredEvents.slice(detailedMode ? -20 : -10);

  return (
    <div className="card-premium overflow-hidden h-full flex flex-col">
      {/* Header with toggle */}
      <div className="px-4 py-3 border-b border-border-subtle bg-card/50 flex items-center justify-between">
        <span className="text-sm font-semibold text-foreground">Events</span>
        <button
          onClick={() => setDetailedMode(!detailedMode)}
          className={cn(
            'flex items-center gap-1.5 px-2 py-1 rounded-md text-xs font-medium transition-colors',
            detailedMode
              ? 'bg-primary/20 text-primary'
              : 'bg-secondary text-muted-foreground hover:text-foreground'
          )}
          title={detailedMode ? 'Switch to simple view' : 'Switch to detailed view'}
        >
          {detailedMode ? (
            <>
              <ListTree className="w-3.5 h-3.5" />
              Detailed
            </>
          ) : (
            <>
              <List className="w-3.5 h-3.5" />
              Simple
            </>
          )}
        </button>
      </div>

      {/* Events */}
      <div className="flex-1 p-3 space-y-1 overflow-y-auto">
        {visibleEvents.length === 0 ? (
          <div className="px-3 py-12 text-center text-sm text-muted-foreground">
            No events yet
          </div>
        ) : (
          visibleEvents.map((event, index) => (
            <EventRow
              key={`${event.tick}-${event.data.type}-${index}`}
              event={event}
              roundStartTick={round.startTick}
              isFirstBlood={event.tick === firstKillTick && event.type === 'kill'}
              compact={detailedMode}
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
  isFirstBlood?: boolean;
  compact?: boolean;
}

function EventRow({ event, roundStartTick, isFirstBlood, compact }: EventRowProps) {
  const timeInRound = Math.floor((event.tick - roundStartTick) / 64);
  const minutes = Math.floor(timeInRound / 60);
  const seconds = timeInRound % 60;
  const timeStr = `${minutes}:${seconds.toString().padStart(2, '0')}`;

  const baseClasses = cn(
    'flex items-center gap-2 rounded-lg transition-colors',
    compact ? 'px-2 py-1.5' : 'px-3 py-2'
  );

  // Kill event
  if (event.type === 'kill' && event.data.type === 'kill') {
    const { attackerName, victimName, weapon, headshot, noScope, throughSmoke, penetrated, attackerBlind } = event.data;

    return (
      <div
        className={cn(
          baseClasses,
          isFirstBlood
            ? 'bg-gradient-to-r from-red-500/10 to-orange-500/10 border border-red-500/20'
            : 'hover:bg-secondary/50'
        )}
      >
        {isFirstBlood && (
          <span className="text-[9px] font-bold uppercase tracking-wider text-red-400 shrink-0">
            FB
          </span>
        )}
        <span className="text-xs text-muted-foreground font-mono w-10 shrink-0 tabular-nums">
          {timeStr}
        </span>
        <span className={cn('font-medium truncate text-foreground', compact ? 'text-xs' : 'text-sm')}>
          {attackerName}
        </span>
        <div className="flex items-center gap-1 shrink-0">
          <Crosshair className="w-3.5 h-3.5 text-destructive" />
          <span className="text-xs text-muted-foreground font-medium">{weapon}</span>
          {headshot && (
            <span className="text-[9px] bg-yellow-500/20 text-yellow-400 font-semibold px-1 py-0.5 rounded">
              HS
            </span>
          )}
          {noScope && (
            <span className="text-[9px] bg-purple-500/20 text-purple-400 font-semibold px-1 py-0.5 rounded">
              NS
            </span>
          )}
          {throughSmoke && (
            <span className="text-[9px] bg-zinc-500/20 text-zinc-400 font-semibold px-1 py-0.5 rounded">
              SM
            </span>
          )}
          {penetrated && (
            <span className="text-[9px] bg-blue-500/20 text-blue-400 font-semibold px-1 py-0.5 rounded">
              WB
            </span>
          )}
          {attackerBlind && (
            <span className="text-[9px] bg-amber-500/20 text-amber-400 font-semibold px-1 py-0.5 rounded">
              BL
            </span>
          )}
        </div>
        <span className={cn('font-medium truncate text-destructive', compact ? 'text-xs' : 'text-sm')}>
          {victimName}
        </span>
      </div>
    );
  }

  // Bomb planted
  if (event.data.type === 'bomb_planted') {
    return (
      <div className={cn(baseClasses, 'bg-t/5 border border-t/20')}>
        <span className="text-xs text-muted-foreground font-mono w-10 shrink-0 tabular-nums">
          {timeStr}
        </span>
        <Bomb className="w-3.5 h-3.5 text-t shrink-0" />
        <span className={cn('text-t', compact ? 'text-xs' : 'text-sm')}>
          Bomb planted at <span className="font-semibold">{event.data.site}</span>
        </span>
      </div>
    );
  }

  // Bomb defused
  if (event.data.type === 'bomb_defused') {
    return (
      <div className={cn(baseClasses, 'bg-green-500/5 border border-green-500/20')}>
        <span className="text-xs text-muted-foreground font-mono w-10 shrink-0 tabular-nums">
          {timeStr}
        </span>
        <Timer className="w-3.5 h-3.5 text-green-500 shrink-0" />
        <span className={cn('text-green-400 font-semibold', compact ? 'text-xs' : 'text-sm')}>
          Bomb defused
        </span>
      </div>
    );
  }

  // Bomb exploded
  if (event.data.type === 'bomb_exploded') {
    return (
      <div className={cn(baseClasses, 'bg-destructive/5 border border-destructive/20')}>
        <span className="text-xs text-muted-foreground font-mono w-10 shrink-0 tabular-nums">
          {timeStr}
        </span>
        <Bomb className="w-3.5 h-3.5 text-destructive shrink-0" />
        <span className={cn('text-destructive font-semibold', compact ? 'text-xs' : 'text-sm')}>
          Bomb exploded
        </span>
      </div>
    );
  }

  // Player hurt (damage) - only in detailed mode
  if (event.data.type === 'player_hurt') {
    const hurt = event.data as PlayerHurtEvent;
    // Skip self-damage and very low damage
    if (hurt.attacker === hurt.victim || hurt.damage < 5) return null;

    return (
      <div className={cn(baseClasses, 'bg-orange-500/5 hover:bg-orange-500/10')}>
        <span className="text-xs text-muted-foreground font-mono w-10 shrink-0 tabular-nums">
          {timeStr}
        </span>
        <Zap className="w-3 h-3 text-orange-400 shrink-0" />
        <span className="text-xs text-muted-foreground truncate">
          <span className="text-foreground">{hurt.attackerName || 'Unknown'}</span>
          {' → '}
          <span className="text-orange-400 font-medium">-{hurt.damage}</span>
          {' → '}
          <span className="text-foreground">{hurt.victimName || 'Unknown'}</span>
        </span>
        <span className="text-[10px] text-muted-foreground/70 ml-auto shrink-0">
          {hurt.weapon}
        </span>
      </div>
    );
  }

  // Player blind (flashed) - only in detailed mode
  if (event.data.type === 'player_blind') {
    const blind = event.data as PlayerBlindEvent;
    // Skip very short flashes
    if (blind.blindDuration < 0.5) return null;

    return (
      <div className={cn(baseClasses, 'bg-yellow-500/5 hover:bg-yellow-500/10')}>
        <span className="text-xs text-muted-foreground font-mono w-10 shrink-0 tabular-nums">
          {timeStr}
        </span>
        <Eye className="w-3 h-3 text-yellow-400 shrink-0" />
        <span className="text-xs text-muted-foreground truncate">
          <span className="text-foreground">{blind.attackerName}</span>
          {' flashed '}
          <span className="text-yellow-400">{blind.victimName}</span>
        </span>
        <span className="text-[10px] text-yellow-400/70 ml-auto shrink-0">
          {blind.blindDuration.toFixed(1)}s
        </span>
      </div>
    );
  }

  // Grenade detonate - only in detailed mode
  if (event.data.type === 'grenade_detonate') {
    const nade = event.data as GrenadeDetonateEvent;

    const nadeConfig: Record<string, { icon: typeof Flame; color: string; bg: string }> = {
      smoke: { icon: Wind, color: 'text-gray-400', bg: 'bg-gray-500/5' },
      flashbang: { icon: Eye, color: 'text-yellow-400', bg: 'bg-yellow-500/5' },
      hegrenade: { icon: Zap, color: 'text-green-400', bg: 'bg-green-500/5' },
      molotov: { icon: Flame, color: 'text-orange-400', bg: 'bg-orange-500/5' },
      incendiary: { icon: Flame, color: 'text-orange-400', bg: 'bg-orange-500/5' },
    };

    const config = nadeConfig[nade.grenadeType] || { icon: Zap, color: 'text-muted-foreground', bg: 'bg-secondary/50' };
    const Icon = config.icon;

    return (
      <div className={cn(baseClasses, config.bg, 'hover:opacity-80')}>
        <span className="text-xs text-muted-foreground font-mono w-10 shrink-0 tabular-nums">
          {timeStr}
        </span>
        <Icon className={cn('w-3 h-3 shrink-0', config.color)} />
        <span className="text-xs text-muted-foreground truncate">
          <span className="text-foreground">{nade.throwerName}</span>
          {' threw '}
          <span className={config.color}>{formatGrenadeName(nade.grenadeType)}</span>
        </span>
      </div>
    );
  }

  return null;
}

// Helper to format grenade names
function formatGrenadeName(type: string): string {
  const names: Record<string, string> = {
    smoke: 'Smoke',
    flashbang: 'Flash',
    hegrenade: 'HE',
    molotov: 'Molotov',
    incendiary: 'Incendiary',
  };
  return names[type] || type;
}

