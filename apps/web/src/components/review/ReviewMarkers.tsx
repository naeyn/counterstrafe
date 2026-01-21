import { useMemo, useState } from 'react';
import type { ReviewFlag, ReviewCategory, ParsedRound } from '@counterstrafe/shared';
import {
  Flag,
  AlertTriangle,
  ThumbsUp,
  MapPin,
  Zap,
  Timer,
  MessageCircle,
} from 'lucide-react';
import { cn } from '@/lib/utils';

interface ReviewMarkersProps {
  flags: ReviewFlag[];
  round: ParsedRound | undefined;
  onSeek: (tickIndex: number) => void;
  onSelectFlag?: (flag: ReviewFlag) => void;
}

interface MarkerFlag {
  flag: ReviewFlag;
  position: number; // 0-100 percentage
  tickIndex: number;
}

const CATEGORY_ICONS: Record<ReviewCategory, React.ReactNode> = {
  mistake: <AlertTriangle className="w-2.5 h-2.5" />,
  good_decision: <ThumbsUp className="w-2.5 h-2.5" />,
  spacing: <MapPin className="w-2.5 h-2.5" />,
  utility: <Zap className="w-2.5 h-2.5" />,
  timing: <Timer className="w-2.5 h-2.5" />,
  comms: <MessageCircle className="w-2.5 h-2.5" />,
};

const CATEGORY_COLORS: Record<ReviewCategory, string> = {
  mistake: 'bg-red-500 hover:bg-red-400',
  good_decision: 'bg-emerald-500 hover:bg-emerald-400',
  spacing: 'bg-blue-500 hover:bg-blue-400',
  utility: 'bg-purple-500 hover:bg-purple-400',
  timing: 'bg-amber-500 hover:bg-amber-400',
  comms: 'bg-cyan-500 hover:bg-cyan-400',
};

const CATEGORY_LABELS: Record<ReviewCategory, string> = {
  mistake: 'Mistake',
  good_decision: 'Good Decision',
  spacing: 'Spacing',
  utility: 'Utility',
  timing: 'Timing',
  comms: 'Communication',
};

export function ReviewMarkers({
  flags,
  round,
  onSeek,
  onSelectFlag,
}: ReviewMarkersProps) {
  const [hoveredFlag, setHoveredFlag] = useState<MarkerFlag | null>(null);

  const markerFlags = useMemo(() => {
    if (!round || round.ticks.length === 0) return [];

    const firstTick = round.ticks[0].tick;
    const lastTick = round.ticks[round.ticks.length - 1].tick;
    const tickRange = lastTick - firstTick;

    // Filter flags for current round
    const roundFlags = flags.filter((f) => f.roundNumber === round.roundNumber);

    return roundFlags.map((flag) => {
      // Calculate position as percentage
      const position = tickRange > 0
        ? ((flag.tick - firstTick) / tickRange) * 100
        : 0;

      // Find closest tick index for seeking
      let tickIndex = 0;
      let minDiff = Infinity;
      for (let i = 0; i < round.ticks.length; i++) {
        const diff = Math.abs(round.ticks[i].tick - flag.tick);
        if (diff < minDiff) {
          minDiff = diff;
          tickIndex = i;
        }
      }

      return { flag, position: Math.max(0, Math.min(100, position)), tickIndex };
    });
  }, [flags, round]);

  if (!round || markerFlags.length === 0) return null;

  return (
    <>
      {markerFlags.map((mf) => (
        <ReviewMarker
          key={mf.flag.id}
          markerFlag={mf}
          onSeek={onSeek}
          onHover={setHoveredFlag}
          onSelect={onSelectFlag}
          isHovered={hoveredFlag === mf}
        />
      ))}

      {/* Tooltip */}
      {hoveredFlag && (
        <ReviewTooltip
          flag={hoveredFlag.flag}
          position={hoveredFlag.position}
        />
      )}
    </>
  );
}

function ReviewMarker({
  markerFlag,
  onSeek,
  onHover,
  onSelect,
  isHovered,
}: {
  markerFlag: MarkerFlag;
  onSeek: (tickIndex: number) => void;
  onHover: (mf: MarkerFlag | null) => void;
  onSelect?: (flag: ReviewFlag) => void;
  isHovered: boolean;
}) {
  const { flag, position, tickIndex } = markerFlag;

  const handleClick = () => {
    onSeek(tickIndex);
    onSelect?.(flag);
  };

  return (
    <button
      onClick={handleClick}
      onMouseEnter={() => onHover(markerFlag)}
      onMouseLeave={() => onHover(null)}
      className={cn(
        'absolute -translate-y-1/2 -translate-x-1/2 z-10',
        'w-5 h-5 rounded-full flex items-center justify-center',
        'text-white transition-all duration-150',
        'ring-2 ring-background',
        CATEGORY_COLORS[flag.category],
        isHovered && 'scale-125 z-30'
      )}
      style={{ left: `${position}%`, top: '-8px' }}
    >
      {CATEGORY_ICONS[flag.category]}
    </button>
  );
}

function ReviewTooltip({
  flag,
  position,
}: {
  flag: ReviewFlag;
  position: number;
}) {
  const timeDisplay = (() => {
    const seconds = Math.floor(flag.tick / 64);
    const minutes = Math.floor(seconds / 60);
    const secs = seconds % 60;
    return `${minutes}:${secs.toString().padStart(2, '0')}`;
  })();

  // Calculate tooltip position - flip if too close to edge
  const tooltipLeft = position < 15 ? '0%' : position > 85 ? '100%' : `${position}%`;
  const translateX = position < 15 ? '0%' : position > 85 ? '-100%' : '-50%';

  return (
    <div
      className="absolute z-40 pointer-events-none"
      style={{ left: tooltipLeft, transform: `translateX(${translateX})`, top: '-60px' }}
    >
      <div className="bg-popover border border-border rounded-lg px-3 py-2 shadow-lg text-sm whitespace-nowrap max-w-[250px]">
        <div className="flex items-center gap-2 text-xs text-muted-foreground mb-1">
          <Flag className="w-3 h-3" />
          <span className="font-mono">{timeDisplay}</span>
          <span>&middot;</span>
          <span>{CATEGORY_LABELS[flag.category]}</span>
        </div>
        <div className="text-sm truncate">{flag.note}</div>
      </div>
    </div>
  );
}
