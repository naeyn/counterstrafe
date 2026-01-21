import type { ParsedRound, KillEvent } from '@counterstrafe/shared';
import { Crosshair } from 'lucide-react';
import { cn } from '@/lib/utils';

interface FirstBloodBadgeProps {
  round: ParsedRound | undefined;
  onSeek?: (tickIndex: number) => void;
}

export function FirstBloodBadge({ round, onSeek }: FirstBloodBadgeProps) {
  if (!round) return null;

  // Find first kill event
  const firstKill = round.events.find(
    (e) => e.type === 'kill' && e.data.type === 'kill'
  );

  if (!firstKill || firstKill.data.type !== 'kill') return null;

  const killData = firstKill.data as KillEvent;

  // Calculate tick index for seeking
  const handleClick = () => {
    if (!onSeek || round.ticks.length === 0) return;

    // Find the closest tick index
    let tickIndex = 0;
    let minDiff = Infinity;
    for (let i = 0; i < round.ticks.length; i++) {
      const diff = Math.abs(round.ticks[i].tick - firstKill.tick);
      if (diff < minDiff) {
        minDiff = diff;
        tickIndex = i;
      }
    }
    onSeek(tickIndex);
  };

  // Calculate time in round
  const timeInRound = Math.floor((firstKill.tick - round.startTick) / 64);
  const minutes = Math.floor(timeInRound / 60);
  const seconds = timeInRound % 60;
  const timeStr = `${minutes}:${seconds.toString().padStart(2, '0')}`;

  return (
    <button
      onClick={handleClick}
      className={cn(
        'flex items-center gap-2 px-3 py-1.5 rounded-lg transition-all',
        'bg-gradient-to-r from-red-500/10 to-orange-500/10',
        'border border-red-500/20',
        'hover:from-red-500/20 hover:to-orange-500/20',
        'hover:border-red-500/30',
        onSeek && 'cursor-pointer'
      )}
    >
      <span className="text-[10px] font-bold uppercase tracking-wider text-red-400">
        First Blood
      </span>
      <Crosshair className="w-3 h-3 text-red-400" />
      <span className="text-xs font-medium text-foreground">
        {killData.attackerName}
      </span>
      <span className="text-xs text-muted-foreground">→</span>
      <span className="text-xs font-medium text-destructive">
        {killData.victimName}
      </span>
      <span className="text-[10px] text-muted-foreground font-mono ml-1">
        {timeStr}
      </span>
      {killData.headshot && (
        <span className="text-[9px] bg-yellow-500/20 text-yellow-400 font-semibold px-1 py-0.5 rounded">
          HS
        </span>
      )}
    </button>
  );
}
