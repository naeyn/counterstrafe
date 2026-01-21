import type { ParsedRound } from '@cs2-analyzer/shared';
import { cn } from '@/lib/utils';
import { Badge } from '@/components/ui/badge';

interface RoundSelectorProps {
  rounds: ParsedRound[];
  currentRound: number;
  onRoundChange: (round: number) => void;
}

export function RoundSelector({
  rounds,
  currentRound,
  onRoundChange,
}: RoundSelectorProps) {
  if (rounds.length === 0) {
    return null;
  }

  const lastRound = rounds[rounds.length - 1];
  const finalScore = {
    ct: lastRound?.ctScore ?? 0,
    t: lastRound?.tScore ?? 0,
  };

  return (
    <div className="space-y-3 p-4 bg-card rounded-lg border">
      {/* Score display */}
      <div className="flex items-center justify-center gap-4">
        <div className="flex items-center gap-2">
          <Badge variant="ct" className="text-lg px-3 py-1">
            CT
          </Badge>
          <span className="text-2xl font-bold">{finalScore.ct}</span>
        </div>
        <span className="text-muted-foreground">vs</span>
        <div className="flex items-center gap-2">
          <span className="text-2xl font-bold">{finalScore.t}</span>
          <Badge variant="t" className="text-lg px-3 py-1">
            T
          </Badge>
        </div>
      </div>

      {/* Round pills */}
      <div className="flex flex-wrap gap-1 justify-center">
        {rounds.map((round) => (
          <RoundPill
            key={round.roundNumber}
            round={round}
            isActive={round.roundNumber === currentRound}
            onClick={() => onRoundChange(round.roundNumber)}
          />
        ))}
      </div>

      {/* Current round info */}
      <div className="text-center text-sm text-muted-foreground">
        Round {currentRound} of {rounds.length}
        {rounds[currentRound - 1] && (
          <span className="ml-2">
            - Won by{' '}
            <span
              className={cn(
                'font-medium',
                rounds[currentRound - 1].winner === 'CT'
                  ? 'text-ct'
                  : 'text-t'
              )}
            >
              {rounds[currentRound - 1].winner}
            </span>
            {' '}({formatWinReason(rounds[currentRound - 1].winReason)})
          </span>
        )}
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
  const winnerColor = round.winner === 'CT' ? 'bg-ct' : 'bg-t';

  return (
    <button
      onClick={onClick}
      className={cn(
        'w-7 h-7 rounded text-xs font-medium transition-all',
        'flex items-center justify-center',
        isActive
          ? cn(winnerColor, 'text-white ring-2 ring-white ring-offset-2 ring-offset-background')
          : cn(
              winnerColor,
              'text-white/80 opacity-60 hover:opacity-100'
            )
      )}
    >
      {round.roundNumber}
    </button>
  );
}

function formatWinReason(reason: string): string {
  switch (reason) {
    case 'elimination':
      return 'Elimination';
    case 'bomb_defused':
      return 'Bomb Defused';
    case 'bomb_exploded':
      return 'Bomb Exploded';
    case 'time_ran_out':
      return 'Time';
    case 'target_saved':
      return 'Target Saved';
    default:
      return reason;
  }
}
