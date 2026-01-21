import { useState, useMemo } from 'react';
import type { RoundEconomy, PlayerLoadout, Team } from '@counterstrafe/shared';
import { ChevronLeft, ChevronRight, Shield, Target } from 'lucide-react';

interface RoundLoadoutsPanelProps {
  economies: RoundEconomy[];
  ctTeamName?: string;
  tTeamName?: string;
}

export function RoundLoadoutsPanel({ economies, ctTeamName, tTeamName }: RoundLoadoutsPanelProps) {
  const [selectedRound, setSelectedRound] = useState(1);

  const currentEconomy = useMemo(() => {
    return economies.find((e) => e.roundNumber === selectedRound);
  }, [economies, selectedRound]);

  const ctPlayers = useMemo(() => {
    return currentEconomy?.players.filter((p) => p.team === 'CT') || [];
  }, [currentEconomy]);

  const tPlayers = useMemo(() => {
    return currentEconomy?.players.filter((p) => p.team === 'T') || [];
  }, [currentEconomy]);

  const handlePrevRound = () => {
    setSelectedRound((r) => Math.max(1, r - 1));
  };

  const handleNextRound = () => {
    setSelectedRound((r) => Math.min(economies.length, r + 1));
  };

  if (!currentEconomy) {
    return (
      <div className="text-center py-8 text-muted-foreground">
        No loadout data available
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <h3 className="text-sm font-semibold text-muted-foreground uppercase tracking-wider">
          Round Loadouts
        </h3>

        {/* Round Navigation */}
        <div className="flex items-center gap-3">
          <button
            onClick={handlePrevRound}
            disabled={selectedRound === 1}
            className="p-1.5 rounded-lg hover:bg-secondary disabled:opacity-30 disabled:cursor-not-allowed transition-colors"
          >
            <ChevronLeft className="w-5 h-5" />
          </button>

          <div className="flex items-center gap-2">
            <span className="text-sm font-medium">Round</span>
            <select
              value={selectedRound}
              onChange={(e) => setSelectedRound(Number(e.target.value))}
              className="bg-secondary border border-border rounded-lg px-3 py-1.5 text-sm font-medium focus:outline-none focus:ring-2 focus:ring-primary/50"
            >
              {economies.map((e) => (
                <option key={e.roundNumber} value={e.roundNumber}>
                  {e.roundNumber}
                </option>
              ))}
            </select>
            <span className="text-sm text-muted-foreground">/ {economies.length}</span>
          </div>

          <button
            onClick={handleNextRound}
            disabled={selectedRound === economies.length}
            className="p-1.5 rounded-lg hover:bg-secondary disabled:opacity-30 disabled:cursor-not-allowed transition-colors"
          >
            <ChevronRight className="w-5 h-5" />
          </button>
        </div>
      </div>

      {/* Buy Type Summary */}
      <div className="flex items-center justify-center gap-8 py-3 bg-secondary/30 rounded-lg">
        <div className="flex items-center gap-2">
          <span className="w-3 h-3 rounded-full bg-ct" />
          <span className="text-sm font-medium">{ctTeamName || 'CT'}</span>
          <BuyTypeBadge buyType={currentEconomy.ctBuyType} />
          <span className="text-xs text-muted-foreground">
            ${currentEconomy.ctTeamValue.toLocaleString()}
          </span>
        </div>
        <div className="w-px h-6 bg-border" />
        <div className="flex items-center gap-2">
          <span className="w-3 h-3 rounded-full bg-t" />
          <span className="text-sm font-medium">{tTeamName || 'T'}</span>
          <BuyTypeBadge buyType={currentEconomy.tBuyType} />
          <span className="text-xs text-muted-foreground">
            ${currentEconomy.tTeamValue.toLocaleString()}
          </span>
        </div>
      </div>

      {/* Team Loadouts */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* CT Team */}
        <div className="space-y-3">
          <div className="flex items-center gap-2 pb-2 border-b border-ct/30">
            <Shield className="w-4 h-4 text-ct" />
            <span className="text-sm font-semibold text-ct">{ctTeamName || 'Counter-Terrorists'}</span>
          </div>
          {ctPlayers.map((player) => (
            <PlayerLoadoutRow
              key={player.steamId}
              name={player.name}
              team="CT"
              loadout={player.loadout}
              equipmentValue={player.equipmentValue}
            />
          ))}
        </div>

        {/* T Team */}
        <div className="space-y-3">
          <div className="flex items-center gap-2 pb-2 border-b border-t/30">
            <Target className="w-4 h-4 text-t" />
            <span className="text-sm font-semibold text-t">{tTeamName || 'Terrorists'}</span>
          </div>
          {tPlayers.map((player) => (
            <PlayerLoadoutRow
              key={player.steamId}
              name={player.name}
              team="T"
              loadout={player.loadout}
              equipmentValue={player.equipmentValue}
            />
          ))}
        </div>
      </div>
    </div>
  );
}

interface PlayerLoadoutRowProps {
  name: string;
  team: Team;
  loadout?: PlayerLoadout;
  equipmentValue: number;
}

function PlayerLoadoutRow({ name, team, loadout, equipmentValue }: PlayerLoadoutRowProps) {
  return (
    <div className="flex items-center gap-3 p-3 bg-secondary/30 rounded-lg hover:bg-secondary/50 transition-colors">
      {/* Player Name */}
      <div className="flex-shrink-0 w-32">
        <div className="flex items-center gap-2">
          <span className={`w-2 h-2 rounded-full ${team === 'CT' ? 'bg-ct' : 'bg-t'}`} />
          <span className="text-sm font-medium truncate">{name}</span>
        </div>
        <div className="text-xs text-muted-foreground mt-0.5">
          ${equipmentValue.toLocaleString()}
        </div>
      </div>

      {/* Loadout Display */}
      {loadout ? (
        <div className="flex-1 flex items-center gap-4 overflow-x-auto">
          {/* Primary Weapon */}
          <div className="flex-shrink-0">
            {loadout.primary ? (
              <WeaponBadge weapon={loadout.primary} isPrimary />
            ) : (
              <span className="text-xs text-muted-foreground italic">No primary</span>
            )}
          </div>

          {/* Secondary Weapon */}
          <div className="flex-shrink-0">
            {loadout.secondary && (
              <WeaponBadge weapon={loadout.secondary} />
            )}
          </div>

          {/* Armor */}
          <div className="flex-shrink-0">
            <ArmorBadge armor={loadout.armor} />
          </div>

          {/* Defuser/Bomb */}
          {loadout.hasDefuser && (
            <div className="flex-shrink-0">
              <span className="px-2 py-0.5 text-xs font-medium bg-ct/20 text-ct rounded">
                Kit
              </span>
            </div>
          )}
          {loadout.hasBomb && (
            <div className="flex-shrink-0">
              <span className="px-2 py-0.5 text-xs font-medium bg-t/20 text-t rounded">
                C4
              </span>
            </div>
          )}

          {/* Grenades */}
          {loadout.grenades.length > 0 && (
            <div className="flex items-center gap-1 flex-shrink-0">
              {loadout.grenades.map((nade, i) => (
                <GrenadeBadge key={i} type={nade} />
              ))}
            </div>
          )}
        </div>
      ) : (
        <div className="flex-1 text-xs text-muted-foreground italic">
          Loadout data not available
        </div>
      )}
    </div>
  );
}

function WeaponBadge({ weapon, isPrimary }: { weapon: string; isPrimary?: boolean }) {
  const displayName = formatWeaponName(weapon);
  const isAWP = weapon.toLowerCase() === 'awp';
  const isAK = weapon.toLowerCase() === 'ak47';
  const isM4 = weapon.toLowerCase().includes('m4a1');

  return (
    <span
      className={`inline-flex items-center gap-1 px-2 py-0.5 text-xs font-medium rounded ${
        isPrimary
          ? isAWP
            ? 'bg-amber-500/20 text-amber-400'
            : isAK
              ? 'bg-orange-500/20 text-orange-400'
              : isM4
                ? 'bg-blue-500/20 text-blue-400'
                : 'bg-emerald-500/20 text-emerald-400'
          : 'bg-neutral-500/20 text-neutral-400'
      }`}
    >
      {displayName}
    </span>
  );
}

function ArmorBadge({ armor }: { armor: 'none' | 'kevlar' | 'kevlar+helmet' }) {
  if (armor === 'none') {
    return (
      <span className="text-xs text-muted-foreground/50">No armor</span>
    );
  }

  return (
    <span
      className={`px-2 py-0.5 text-xs font-medium rounded ${
        armor === 'kevlar+helmet'
          ? 'bg-sky-500/20 text-sky-400'
          : 'bg-sky-500/10 text-sky-400/70'
      }`}
    >
      {armor === 'kevlar+helmet' ? 'Helmet + Kevlar' : 'Kevlar'}
    </span>
  );
}

function GrenadeBadge({ type }: { type: string }) {
  const colors: Record<string, string> = {
    Flash: 'bg-yellow-500/20 text-yellow-400',
    Smoke: 'bg-gray-500/20 text-gray-400',
    HE: 'bg-green-500/20 text-green-400',
    Molotov: 'bg-orange-500/20 text-orange-400',
    Decoy: 'bg-purple-500/20 text-purple-400',
  };

  const color = colors[type] || 'bg-neutral-500/20 text-neutral-400';

  return (
    <span className={`px-1.5 py-0.5 text-[10px] font-medium rounded ${color}`}>
      {type}
    </span>
  );
}

function BuyTypeBadge({ buyType }: { buyType: string }) {
  const styles: Record<string, string> = {
    full: 'bg-green-500/20 text-green-400',
    half: 'bg-yellow-500/20 text-yellow-400',
    force: 'bg-orange-500/20 text-orange-400',
    eco: 'bg-red-500/20 text-red-400',
    pistol: 'bg-purple-500/20 text-purple-400',
  };

  const labels: Record<string, string> = {
    full: 'Full Buy',
    half: 'Half Buy',
    force: 'Force',
    eco: 'Eco',
    pistol: 'Pistol',
  };

  return (
    <span className={`px-2 py-0.5 text-xs font-medium rounded ${styles[buyType] || styles.eco}`}>
      {labels[buyType] || buyType}
    </span>
  );
}

function formatWeaponName(weapon: string): string {
  const names: Record<string, string> = {
    ak47: 'AK-47',
    awp: 'AWP',
    m4a1: 'M4A4',
    m4a1_silencer: 'M4A1-S',
    sg556: 'SG 553',
    aug: 'AUG',
    ssg08: 'SSG 08',
    scar20: 'SCAR-20',
    g3sg1: 'G3SG1',
    famas: 'FAMAS',
    galilar: 'Galil AR',
    mac10: 'MAC-10',
    mp9: 'MP9',
    mp7: 'MP7',
    mp5sd: 'MP5-SD',
    ump45: 'UMP-45',
    p90: 'P90',
    bizon: 'PP-Bizon',
    nova: 'Nova',
    xm1014: 'XM1014',
    mag7: 'MAG-7',
    sawedoff: 'Sawed-Off',
    negev: 'Negev',
    m249: 'M249',
    glock: 'Glock-18',
    usp_silencer: 'USP-S',
    hkp2000: 'P2000',
    p250: 'P250',
    tec9: 'Tec-9',
    fiveseven: 'Five-SeveN',
    cz75a: 'CZ75-Auto',
    deagle: 'Desert Eagle',
    revolver: 'R8 Revolver',
    elite: 'Dual Berettas',
  };

  return names[weapon.toLowerCase()] || weapon.toUpperCase();
}
