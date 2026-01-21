import { useMemo } from 'react';
import type { RoundEconomy, BuyType } from '@counterstrafe/shared';

interface EconomyGraphProps {
  economies: RoundEconomy[];
  currentRound?: number;
  onRoundClick?: (round: number) => void;
}

export function EconomyGraph({ economies, currentRound, onRoundClick }: EconomyGraphProps) {
  const maxValue = useMemo(() => {
    return Math.max(
      ...economies.map(e => Math.max(e.ctTeamValue, e.tTeamValue))
    );
  }, [economies]);

  return (
    <div className="bg-neutral-900 rounded-lg p-4">
      <h3 className="text-sm font-medium text-neutral-400 mb-4">Team Economy</h3>

      <div className="flex items-end gap-1 h-32">
        {economies.map((economy) => (
          <RoundBar
            key={economy.roundNumber}
            economy={economy}
            maxValue={maxValue}
            isActive={currentRound === economy.roundNumber}
            isHalftime={economy.roundNumber === 12}
            onClick={() => onRoundClick?.(economy.roundNumber)}
          />
        ))}
      </div>

      {/* Legend */}
      <div className="flex justify-center gap-6 mt-4 text-xs">
        <div className="flex items-center gap-2">
          <div className="w-3 h-3 bg-blue-500 rounded" />
          <span className="text-neutral-400">CT Side</span>
        </div>
        <div className="flex items-center gap-2">
          <div className="w-3 h-3 bg-yellow-500 rounded" />
          <span className="text-neutral-400">T Side</span>
        </div>
      </div>

      {/* Buy type indicators */}
      <div className="mt-4 flex gap-1">
        {economies.map((economy) => (
          <div
            key={economy.roundNumber}
            className="flex-1 flex flex-col items-center gap-0.5"
          >
            <BuyTypeIndicator type={economy.ctBuyType} team="CT" />
            <BuyTypeIndicator type={economy.tBuyType} team="T" />
          </div>
        ))}
      </div>
    </div>
  );
}

interface RoundBarProps {
  economy: RoundEconomy;
  maxValue: number;
  isActive: boolean;
  isHalftime: boolean;
  onClick: () => void;
}

function RoundBar({ economy, maxValue, isActive, isHalftime, onClick }: RoundBarProps) {
  const ctHeight = (economy.ctTeamValue / maxValue) * 100;
  const tHeight = (economy.tTeamValue / maxValue) * 100;

  return (
    <div
      className={`flex-1 flex flex-col items-center cursor-pointer hover:opacity-80 ${
        isHalftime ? 'border-r-2 border-neutral-600 pr-1 mr-1' : ''
      }`}
      onClick={onClick}
    >
      <div className="flex gap-0.5 items-end h-full w-full">
        <div
          className={`flex-1 rounded-t transition-all ${
            isActive ? 'bg-blue-400' : 'bg-blue-500/70'
          }`}
          style={{ height: `${ctHeight}%` }}
          title={`CT: $${economy.ctTeamValue.toLocaleString()}`}
        />
        <div
          className={`flex-1 rounded-t transition-all ${
            isActive ? 'bg-yellow-400' : 'bg-yellow-500/70'
          }`}
          style={{ height: `${tHeight}%` }}
          title={`T: $${economy.tTeamValue.toLocaleString()}`}
        />
      </div>
      <span
        className={`text-[10px] mt-1 ${
          isActive ? 'text-white font-bold' : 'text-neutral-500'
        }`}
      >
        {economy.roundNumber}
      </span>
    </div>
  );
}

function BuyTypeIndicator({ type, team }: { type: BuyType; team: 'CT' | 'T' }) {
  const colors: Record<BuyType, string> = {
    full: 'bg-green-500',
    half: 'bg-yellow-500',
    force: 'bg-orange-500',
    eco: 'bg-red-500',
    pistol: 'bg-purple-500',
  };

  return (
    <div
      className={`w-full h-1 rounded ${colors[type]}`}
      title={`${team} ${type} buy`}
    />
  );
}

// Compact economy summary for sidebar
interface EconomySummaryProps {
  economy: RoundEconomy;
}

export function EconomySummary({ economy }: EconomySummaryProps) {
  return (
    <div className="space-y-2">
      <div className="flex justify-between text-sm">
        <span className="text-blue-400">CT</span>
        <span className="font-mono">${economy.ctTeamValue.toLocaleString()}</span>
        <BuyTypeBadge type={economy.ctBuyType} />
      </div>
      <div className="flex justify-between text-sm">
        <span className="text-yellow-400">T</span>
        <span className="font-mono">${economy.tTeamValue.toLocaleString()}</span>
        <BuyTypeBadge type={economy.tBuyType} />
      </div>
    </div>
  );
}

function BuyTypeBadge({ type }: { type: BuyType }) {
  const styles: Record<BuyType, string> = {
    full: 'bg-green-500/20 text-green-400',
    half: 'bg-yellow-500/20 text-yellow-400',
    force: 'bg-orange-500/20 text-orange-400',
    eco: 'bg-red-500/20 text-red-400',
    pistol: 'bg-purple-500/20 text-purple-400',
  };

  return (
    <span className={`px-2 py-0.5 rounded text-xs font-medium ${styles[type]}`}>
      {type.toUpperCase()}
    </span>
  );
}
