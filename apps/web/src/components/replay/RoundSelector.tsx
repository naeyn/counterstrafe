import type { ParsedRound } from '@counterstrafe/shared';
import { cn } from '@/lib/utils';
import { FirstBloodBadge } from './FirstBloodBadge';

interface RoundSelectorProps {
  rounds: ParsedRound[];
  currentRound: number;
  onRoundChange: (round: number) => void;
  onSeekToTick?: (tickIndex: number) => void;
}

export function RoundSelector({
  rounds,
  currentRound,
  onRoundChange,
  onSeekToTick,
}: RoundSelectorProps) {
  if (rounds.length === 0) {
    return null;
  }

  const lastRound = rounds[rounds.length - 1];
  const finalScore = {
    ct: lastRound?.ctScore ?? 0,
    t: lastRound?.tScore ?? 0,
  };

  const currentRoundData = rounds[currentRound - 1];

  return (
    <div className="card-premium p-5">
      {/* Score + Round Info */}
      <div className="flex items-center justify-between mb-6">
        {/* CT Score */}
        <div className="flex items-center gap-4">
          <div className="w-14 h-14 rounded-xl bg-ct/10 border border-ct/20 flex items-center justify-center">
            <span className="text-ct font-bold text-2xl tabular-nums">{finalScore.ct}</span>
          </div>
          <div>
            <span className="text-sm font-semibold text-ct block">CT</span>
            <span className="text-xs text-muted-foreground">Counter-Terrorists</span>
          </div>
        </div>

        {/* Current Round Info */}
        <div className="text-center">
          <div className="text-xs text-muted-foreground uppercase tracking-wider mb-1">Round</div>
          <div className="text-3xl font-bold tabular-nums text-foreground">{currentRound}</div>
          {currentRoundData && (
            <div className="text-sm text-muted-foreground mt-1">
              <span className={cn(
                'font-semibold',
                currentRoundData.winner === 'CT' ? 'text-ct' : 'text-t'
              )}>
                {currentRoundData.winner}
              </span>
              {' '}{formatWinReason(currentRoundData.winReason)}
            </div>
          )}
        </div>

        {/* T Score */}
        <div className="flex items-center gap-4">
          <div>
            <span className="text-sm font-semibold text-t block text-right">T</span>
            <span className="text-xs text-muted-foreground">Terrorists</span>
          </div>
          <div className="w-14 h-14 rounded-xl bg-t/10 border border-t/20 flex items-center justify-center">
            <span className="text-t font-bold text-2xl tabular-nums">{finalScore.t}</span>
          </div>
        </div>
      </div>

      {/* First Blood Badge */}
      <div className="flex justify-center mb-4">
        <FirstBloodBadge round={currentRoundData} onSeek={onSeekToTick} />
      </div>

      {/* Round pills */}
      <div className="flex flex-wrap gap-2 justify-center">
        {rounds.map((round) => (
          <RoundPill
            key={round.roundNumber}
            round={round}
            isActive={round.roundNumber === currentRound}
            onClick={() => onRoundChange(round.roundNumber)}
          />
        ))}
      </div>
    </div>
  );
}

interface RoundPillProps {
  round: ParsedRound;
  isActive: boolean;
  onClick: () => void;
}

function RoundPill({ round, isActive, onClick }: RoundPillProps) {
  return (
    <button
      onClick={onClick}
      className={cn(
        'w-8 h-8 rounded-lg text-xs font-semibold transition-all duration-200',
        'flex items-center justify-center',
        round.winner === 'CT'
          ? 'bg-ct/10 text-ct border border-ct/20 hover:bg-ct/20'
          : 'bg-t/10 text-t border border-t/20 hover:bg-t/20',
        isActive
          ? 'ring-2 ring-primary ring-offset-2 ring-offset-background scale-110'
          : 'opacity-70 hover:opacity-100'
      )}
    >
      {round.roundNumber}
    </button>
  );
}

function formatWinReason(reason: string): string {
  switch (reason) {
    case 'elimination':
      return 'eliminated';
    case 'bomb_defused':
      return 'defused';
    case 'bomb_exploded':
      return 'exploded';
    case 'time_ran_out':
      return 'time';
    case 'target_saved':
      return 'saved';
    default:
      return reason;
  }
}
