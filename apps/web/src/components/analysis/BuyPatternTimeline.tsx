import { useMemo } from 'react';
import type { RoundEconomy, BuyType } from '@counterstrafe/shared';
import { Check, X } from 'lucide-react';
import { cn } from '@/lib/utils';

interface BuyPatternTimelineProps {
  economies: RoundEconomy[];
  roundWinners?: Array<{ roundNumber: number; winner: 'CT' | 'T' }>;
  onRoundClick?: (round: number) => void;
  ctTeamName?: string;
  tTeamName?: string;
}

const BUY_TYPE_COLORS: Record<BuyType, { bg: string; text: string; label: string }> = {
  full: { bg: 'bg-green-500', text: 'text-green-400', label: 'Full' },
  half: { bg: 'bg-yellow-500', text: 'text-yellow-400', label: 'Half' },
  force: { bg: 'bg-orange-500', text: 'text-orange-400', label: 'Force' },
  eco: { bg: 'bg-red-500', text: 'text-red-400', label: 'Eco' },
  pistol: { bg: 'bg-purple-500', text: 'text-purple-400', label: 'Pistol' },
};

export function BuyPatternTimeline({
  economies,
  roundWinners = [],
  onRoundClick,
  ctTeamName,
  tTeamName,
}: BuyPatternTimelineProps) {
  const team1Name = ctTeamName || 'Team 1';
  const team2Name = tTeamName || 'Team 2';
  const winnerMap = useMemo(() => {
    const map = new Map<number, 'CT' | 'T'>();
    for (const rw of roundWinners) {
      map.set(rw.roundNumber, rw.winner);
    }
    return map;
  }, [roundWinners]);

  // Calculate loss bonus streaks
  const lossStreaks = useMemo(() => {
    const ctStreaks: number[] = [];
    const tStreaks: number[] = [];
    let ctStreak = 0;
    let tStreak = 0;

    for (const economy of economies) {
      const winner = winnerMap.get(economy.roundNumber);
      if (winner === 'CT') {
        ctStreak = 0;
        tStreak = Math.min(tStreak + 1, 5);
      } else if (winner === 'T') {
        tStreak = 0;
        ctStreak = Math.min(ctStreak + 1, 5);
      }
      ctStreaks.push(ctStreak);
      tStreaks.push(tStreak);
    }

    return { ct: ctStreaks, t: tStreaks };
  }, [economies, winnerMap]);

  const isHalftime = (round: number) => round === 12;

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <h3 className="text-sm font-semibold text-foreground">Buy Pattern Timeline</h3>
        <div className="flex items-center gap-3 text-xs">
          {Object.entries(BUY_TYPE_COLORS).map(([type, { bg, label }]) => (
            <div key={type} className="flex items-center gap-1.5">
              <div className={cn('w-3 h-3 rounded', bg)} />
              <span className="text-muted-foreground">{label}</span>
            </div>
          ))}
        </div>
      </div>

      {/* Timeline Grid - organized by actual team, showing side per half */}
      <div className="space-y-2">
        {/* Team 1 Row (CT start) */}
        <div className="flex items-center gap-2">
          <div className="w-24 text-xs shrink-0">
            <span className="font-semibold text-ct">{team1Name}</span>
          </div>
          <div className="flex gap-0.5 flex-1">
            {economies.map((economy, index) => {
              // Team 1 plays CT side in first half, T side in second half
              const isSecondHalf = economy.roundNumber > 12;
              const buyType = isSecondHalf ? economy.tBuyType : economy.ctBuyType;
              const teamValue = isSecondHalf ? economy.tTeamValue : economy.ctTeamValue;
              const won = winnerMap.get(economy.roundNumber) === (isSecondHalf ? 'T' : 'CT');
              const lossStreak = isSecondHalf ? lossStreaks.t[index] : lossStreaks.ct[index];

              return (
                <RoundCell
                  key={economy.roundNumber}
                  roundNumber={economy.roundNumber}
                  buyType={buyType}
                  teamValue={teamValue}
                  won={won}
                  lossStreak={lossStreak}
                  isHalftime={isHalftime(economy.roundNumber)}
                  onClick={() => onRoundClick?.(economy.roundNumber)}
                  side={isSecondHalf ? 'T' : 'CT'}
                />
              );
            })}
          </div>
        </div>

        {/* Team 2 Row (T start) */}
        <div className="flex items-center gap-2">
          <div className="w-24 text-xs shrink-0">
            <span className="font-semibold text-t">{team2Name}</span>
          </div>
          <div className="flex gap-0.5 flex-1">
            {economies.map((economy, index) => {
              // Team 2 plays T side in first half, CT side in second half
              const isSecondHalf = economy.roundNumber > 12;
              const buyType = isSecondHalf ? economy.ctBuyType : economy.tBuyType;
              const teamValue = isSecondHalf ? economy.ctTeamValue : economy.tTeamValue;
              const won = winnerMap.get(economy.roundNumber) === (isSecondHalf ? 'CT' : 'T');
              const lossStreak = isSecondHalf ? lossStreaks.ct[index] : lossStreaks.t[index];

              return (
                <RoundCell
                  key={economy.roundNumber}
                  roundNumber={economy.roundNumber}
                  buyType={buyType}
                  teamValue={teamValue}
                  won={won}
                  lossStreak={lossStreak}
                  isHalftime={isHalftime(economy.roundNumber)}
                  onClick={() => onRoundClick?.(economy.roundNumber)}
                  side={isSecondHalf ? 'CT' : 'T'}
                />
              );
            })}
          </div>
        </div>
      </div>

      {/* Round Numbers */}
      <div className="flex items-center gap-2">
        <div className="w-24 shrink-0" />
        <div className="flex gap-0.5 flex-1">
          {economies.map((economy) => (
            <div
              key={economy.roundNumber}
              className={cn(
                'flex-1 text-center text-[10px] text-muted-foreground',
                isHalftime(economy.roundNumber) && 'border-r border-border pr-0.5 mr-0.5'
              )}
            >
              {economy.roundNumber}
            </div>
          ))}
        </div>
      </div>

      {/* Half indicators */}
      <div className="flex items-center gap-2 text-[10px] text-muted-foreground">
        <div className="w-24 shrink-0" />
        <div className="flex-1 flex">
          <div className="flex-1 text-center">First Half</div>
          <div className="flex-1 text-center">Second Half</div>
        </div>
      </div>

      {/* Statistics Summary */}
      <div className="grid grid-cols-2 gap-4 pt-4 border-t border-border">
        <TeamBuyStats economies={economies} team="CT" winnerMap={winnerMap} teamName={team1Name} />
        <TeamBuyStats economies={economies} team="T" winnerMap={winnerMap} teamName={team2Name} />
      </div>
    </div>
  );
}

interface RoundCellProps {
  roundNumber: number;
  buyType: BuyType;
  teamValue: number;
  won: boolean;
  lossStreak: number;
  isHalftime: boolean;
  onClick?: () => void;
  side?: 'CT' | 'T';
}

function RoundCell({
  roundNumber,
  buyType,
  teamValue,
  won,
  lossStreak,
  isHalftime,
  onClick,
  side,
}: RoundCellProps) {
  const { bg } = BUY_TYPE_COLORS[buyType];

  return (
    <div
      onClick={onClick}
      className={cn(
        'flex-1 min-w-[20px] max-w-[32px] aspect-square rounded cursor-pointer',
        'flex flex-col items-center justify-center gap-0.5',
        'transition-all hover:scale-110 hover:z-10',
        bg,
        isHalftime && 'border-r-2 border-background mr-0.5'
      )}
      title={`Round ${roundNumber}${side ? ` (${side} side)` : ''}: ${buyType.toUpperCase()} ($${teamValue.toLocaleString()}) - ${won ? 'Won' : 'Lost'}${lossStreak > 0 ? ` | Loss Bonus: ${lossStreak}` : ''}`}
    >
      {/* Win/Loss indicator */}
      {won ? (
        <Check className="w-3 h-3 text-white" strokeWidth={3} />
      ) : (
        <X className="w-3 h-3 text-white/60" strokeWidth={3} />
      )}
    </div>
  );
}

interface TeamBuyStatsProps {
  economies: RoundEconomy[];
  team: 'CT' | 'T';
  winnerMap: Map<number, 'CT' | 'T'>;
  teamName?: string;
}

function TeamBuyStats({ economies, team, winnerMap, teamName }: TeamBuyStatsProps) {
  // Stats are now computed by actual team, not by side
  // Team that started CT plays T side in second half and vice versa
  const stats = useMemo(() => {
    const buyTypeWins: Record<BuyType, { total: number; wins: number }> = {
      full: { total: 0, wins: 0 },
      half: { total: 0, wins: 0 },
      force: { total: 0, wins: 0 },
      eco: { total: 0, wins: 0 },
      pistol: { total: 0, wins: 0 },
    };

    for (const e of economies) {
      const isSecondHalf = e.roundNumber > 12;
      // For CT-start team: CT side first half, T side second half
      // For T-start team: T side first half, CT side second half
      const bt = team === 'CT'
        ? (isSecondHalf ? e.tBuyType : e.ctBuyType)
        : (isSecondHalf ? e.ctBuyType : e.tBuyType);
      const won = team === 'CT'
        ? winnerMap.get(e.roundNumber) === (isSecondHalf ? 'T' : 'CT')
        : winnerMap.get(e.roundNumber) === (isSecondHalf ? 'CT' : 'T');

      buyTypeWins[bt].total++;
      if (won) {
        buyTypeWins[bt].wins++;
      }
    }

    return buyTypeWins;
  }, [economies, team, winnerMap]);

  const isCT = team === 'CT';
  const displayName = teamName || (isCT ? 'Team 1' : 'Team 2');

  return (
    <div className={cn('space-y-2 p-3 rounded-lg', isCT ? 'bg-ct/5' : 'bg-t/5')}>
      <div className={cn('text-xs font-semibold', isCT ? 'text-ct' : 'text-t')}>
        {displayName} Buy Win Rates
      </div>
      <div className="space-y-1">
        {Object.entries(stats).map(([type, { total, wins }]) => {
          if (total === 0) return null;
          const winRate = total > 0 ? Math.round((wins / total) * 100) : 0;
          const { text, label } = BUY_TYPE_COLORS[type as BuyType];

          return (
            <div key={type} className="flex items-center justify-between text-xs">
              <span className={text}>{label}</span>
              <div className="flex items-center gap-2">
                <span className="text-muted-foreground">
                  {wins}/{total}
                </span>
                <span className="font-mono w-10 text-right text-foreground">
                  {winRate}%
                </span>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
