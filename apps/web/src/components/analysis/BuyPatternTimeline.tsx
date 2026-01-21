import { useMemo } from 'react';
import type { RoundEconomy, BuyType } from '@counterstrafe/shared';
import { Check, X } from 'lucide-react';
import { cn } from '@/lib/utils';

interface BuyPatternTimelineProps {
  economies: RoundEconomy[];
  roundWinners?: Array<{ roundNumber: number; winner: 'CT' | 'T' }>;
  onRoundClick?: (round: number) => void;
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
}: BuyPatternTimelineProps) {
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

      {/* Timeline Grid */}
      <div className="space-y-2">
        {/* CT Row */}
        <div className="flex items-center gap-2">
          <div className="w-8 text-xs font-semibold text-ct shrink-0">CT</div>
          <div className="flex gap-0.5 flex-1">
            {economies.map((economy, index) => (
              <RoundCell
                key={economy.roundNumber}
                roundNumber={economy.roundNumber}
                buyType={economy.ctBuyType}
                teamValue={economy.ctTeamValue}
                won={winnerMap.get(economy.roundNumber) === 'CT'}
                lossStreak={lossStreaks.ct[index]}
                isHalftime={isHalftime(economy.roundNumber)}
                onClick={() => onRoundClick?.(economy.roundNumber)}
              />
            ))}
          </div>
        </div>

        {/* T Row */}
        <div className="flex items-center gap-2">
          <div className="w-8 text-xs font-semibold text-t shrink-0">T</div>
          <div className="flex gap-0.5 flex-1">
            {economies.map((economy, index) => (
              <RoundCell
                key={economy.roundNumber}
                roundNumber={economy.roundNumber}
                buyType={economy.tBuyType}
                teamValue={economy.tTeamValue}
                won={winnerMap.get(economy.roundNumber) === 'T'}
                lossStreak={lossStreaks.t[index]}
                isHalftime={isHalftime(economy.roundNumber)}
                onClick={() => onRoundClick?.(economy.roundNumber)}
              />
            ))}
          </div>
        </div>
      </div>

      {/* Round Numbers */}
      <div className="flex items-center gap-2">
        <div className="w-8 shrink-0" />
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

      {/* Statistics Summary */}
      <div className="grid grid-cols-2 gap-4 pt-4 border-t border-border">
        <TeamBuyStats economies={economies} team="CT" winnerMap={winnerMap} />
        <TeamBuyStats economies={economies} team="T" winnerMap={winnerMap} />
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
}

function RoundCell({
  roundNumber,
  buyType,
  teamValue,
  won,
  lossStreak,
  isHalftime,
  onClick,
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
      title={`Round ${roundNumber}: ${buyType.toUpperCase()} ($${teamValue.toLocaleString()}) - ${won ? 'Won' : 'Lost'}${lossStreak > 0 ? ` | Loss Bonus: ${lossStreak}` : ''}`}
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
}

function TeamBuyStats({ economies, team, winnerMap }: TeamBuyStatsProps) {
  const stats = useMemo(() => {
    const buyTypeWins: Record<BuyType, { total: number; wins: number }> = {
      full: { total: 0, wins: 0 },
      half: { total: 0, wins: 0 },
      force: { total: 0, wins: 0 },
      eco: { total: 0, wins: 0 },
      pistol: { total: 0, wins: 0 },
    };

    for (const e of economies) {
      const bt = team === 'CT' ? e.ctBuyType : e.tBuyType;
      buyTypeWins[bt].total++;
      if (winnerMap.get(e.roundNumber) === team) {
        buyTypeWins[bt].wins++;
      }
    }

    return buyTypeWins;
  }, [economies, team, winnerMap]);

  const isCT = team === 'CT';

  return (
    <div className={cn('space-y-2 p-3 rounded-lg', isCT ? 'bg-ct/5' : 'bg-t/5')}>
      <div className={cn('text-xs font-semibold', isCT ? 'text-ct' : 'text-t')}>
        {team} Buy Win Rates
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
