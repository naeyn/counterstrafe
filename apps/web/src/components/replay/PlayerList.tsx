import type { TickData, Team } from '@counterstrafe/shared';
import { cn } from '@/lib/utils';
import { Skull, Shield, Heart, Eye, Crosshair } from 'lucide-react';

interface PlayerListProps {
  tickData: TickData | undefined;
  side?: 'left' | 'right';
  followedPlayer?: string | null;
  onPlayerClick?: (steamId: string) => void;
}

export function PlayerList({ tickData, side, followedPlayer, onPlayerClick }: PlayerListProps) {
  if (!tickData) {
    return (
      <div className="card-premium p-6 text-center text-sm text-muted-foreground">
        No player data
      </div>
    );
  }

  const ctPlayers = tickData.players.filter((p) => p.team === 'CT');
  const tPlayers = tickData.players.filter((p) => p.team === 'T');

  // For side layout, stack teams vertically
  if (side) {
    return (
      <div className="space-y-4">
        <TeamCard team="CT" players={ctPlayers} followedPlayer={followedPlayer} onPlayerClick={onPlayerClick} />
        <TeamCard team="T" players={tPlayers} followedPlayer={followedPlayer} onPlayerClick={onPlayerClick} />
      </div>
    );
  }

  // Default: side-by-side
  return (
    <div className="grid grid-cols-2 gap-4">
      <TeamCard team="CT" players={ctPlayers} followedPlayer={followedPlayer} onPlayerClick={onPlayerClick} />
      <TeamCard team="T" players={tPlayers} followedPlayer={followedPlayer} onPlayerClick={onPlayerClick} />
    </div>
  );
}

interface TeamCardProps {
  team: Team;
  players: TickData['players'];
  followedPlayer?: string | null;
  onPlayerClick?: (steamId: string) => void;
}

function TeamCard({ team, players, followedPlayer, onPlayerClick }: TeamCardProps) {
  const aliveCount = players.filter((p) => p.isAlive).length;
  const isCT = team === 'CT';

  return (
    <div className="card-premium overflow-hidden">
      {/* Team Header */}
      <div
        className={cn(
          'px-4 py-3 flex items-center justify-between border-b',
          isCT ? 'bg-ct/5 border-ct/20' : 'bg-t/5 border-t/20'
        )}
      >
        <div className="flex items-center gap-2">
          <div className={cn(
            'w-2.5 h-2.5 rounded-full',
            isCT ? 'bg-ct' : 'bg-t'
          )} />
          <span className={cn('text-sm font-semibold', isCT ? 'text-ct' : 'text-t')}>
            {isCT ? 'Counter-Terrorists' : 'Terrorists'}
          </span>
        </div>
        <span className={cn(
          'text-xs font-medium px-2 py-0.5 rounded-md',
          isCT ? 'bg-ct/10 text-ct' : 'bg-t/10 text-t'
        )}>
          {aliveCount} alive
        </span>
      </div>

      {/* Players */}
      <div className="divide-y divide-border-subtle">
        {players.map((player) => (
          <PlayerRow
            key={player.steamId}
            player={player}
            isFollowed={followedPlayer === player.steamId}
            onClick={onPlayerClick ? () => onPlayerClick(player.steamId) : undefined}
          />
        ))}
      </div>
    </div>
  );
}

interface PlayerRowProps {
  player: TickData['players'][0];
  isFollowed?: boolean;
  onClick?: () => void;
}

function PlayerRow({ player, isFollowed, onClick }: PlayerRowProps) {
  const isCT = player.team === 'CT';

  // Get weapon display info
  const weaponDisplay = formatWeaponName(player.weapon);
  const isPrimaryWeapon = isPrimary(player.weapon);

  // Parse grenades from inventory
  const grenades = player.inventory
    ? parseGrenades(player.inventory)
    : [];

  return (
    <div
      onClick={onClick}
      className={cn(
        'px-4 py-2.5 transition-colors',
        !player.isAlive && 'opacity-40 bg-card/50',
        onClick && 'cursor-pointer hover:bg-secondary/50',
        isFollowed && 'bg-primary/10 ring-1 ring-primary/30'
      )}
    >
      {/* Top row: status, name, health/armor */}
      <div className="flex items-center gap-3">
        {/* Follow indicator */}
        {isFollowed ? (
          <Eye className={cn('w-4 h-4 shrink-0', isCT ? 'text-ct' : 'text-t')} />
        ) : player.isAlive ? (
          <div
            className={cn(
              'w-2 h-2 rounded-full shrink-0',
              isCT ? 'bg-ct' : 'bg-t'
            )}
          />
        ) : (
          <Skull className="w-4 h-4 text-muted-foreground shrink-0" />
        )}

        {/* Name */}
        <span className={cn(
          'flex-1 text-sm font-medium truncate',
          isFollowed ? 'text-primary' : 'text-foreground'
        )}>
          {player.name}
        </span>

        {/* Stats */}
        {player.isAlive && (
          <div className="flex items-center gap-2 text-xs shrink-0">
            <div className="flex items-center gap-1">
              <Heart className="w-3.5 h-3.5 text-green-500" />
              <span className="tabular-nums w-6 text-right font-mono text-foreground">
                {player.health}
              </span>
            </div>
            {player.armor > 0 && (
              <div className="flex items-center gap-1">
                <Shield className={cn(
                  'w-3.5 h-3.5',
                  player.hasHelmet ? 'text-blue-400' : 'text-blue-400/60'
                )} />
                <span className="tabular-nums w-6 text-right font-mono text-foreground">
                  {player.armor}
                </span>
              </div>
            )}
          </div>
        )}
      </div>

      {/* Bottom row: weapon and loadout */}
      {player.isAlive && (
        <div className="flex items-center gap-2 mt-1.5 ml-5 text-xs">
          {/* Current weapon */}
          <div className={cn(
            'flex items-center gap-1 px-1.5 py-0.5 rounded',
            isPrimaryWeapon
              ? 'bg-emerald-500/15 text-emerald-400'
              : 'bg-neutral-500/15 text-neutral-400'
          )}>
            <Crosshair className="w-3 h-3" />
            <span className="font-medium">{weaponDisplay}</span>
          </div>

          {/* Defuser */}
          {player.hasDefuser && (
            <span className="px-1.5 py-0.5 rounded bg-ct/20 text-ct text-[10px] font-medium">
              Kit
            </span>
          )}

          {/* Bomb */}
          {player.hasBomb && (
            <span className="px-1.5 py-0.5 rounded bg-t/20 text-t text-[10px] font-medium">
              C4
            </span>
          )}

          {/* Utility icons */}
          {grenades.length > 0 && (
            <div className="flex items-center gap-0.5">
              {grenades.map((nade, i) => (
                <GrenadeIcon key={i} type={nade} />
              ))}
            </div>
          )}

          {/* Money/equipment value */}
          {player.money > 0 && (
            <span className="text-muted-foreground ml-auto">
              ${player.money.toLocaleString()}
            </span>
          )}
        </div>
      )}
    </div>
  );
}

// Grenade icon component
type GrenadeType = 'smoke' | 'flash' | 'he' | 'molotov' | 'decoy';

function GrenadeIcon({ type }: { type: GrenadeType }) {
  const config: Record<GrenadeType, { bg: string; color: string; label: string }> = {
    smoke: { bg: 'bg-gray-500/30', color: 'text-gray-300', label: 'S' },
    flash: { bg: 'bg-yellow-500/30', color: 'text-yellow-300', label: 'F' },
    he: { bg: 'bg-green-500/30', color: 'text-green-300', label: 'H' },
    molotov: { bg: 'bg-orange-500/30', color: 'text-orange-300', label: 'M' },
    decoy: { bg: 'bg-purple-500/30', color: 'text-purple-300', label: 'D' },
  };

  const { bg, color, label } = config[type];

  return (
    <span
      className={cn(
        'w-4 h-4 rounded flex items-center justify-center text-[9px] font-bold',
        bg,
        color
      )}
      title={type.charAt(0).toUpperCase() + type.slice(1)}
    >
      {label}
    </span>
  );
}

// Parse grenades from inventory into typed array
function parseGrenades(inventory: string[]): GrenadeType[] {
  const result: GrenadeType[] = [];

  for (const item of inventory) {
    const w = item.toLowerCase();
    if (w.includes('smoke')) {
      result.push('smoke');
    } else if (w.includes('flash')) {
      result.push('flash');
    } else if (w.includes('hegrenade') || w === 'he') {
      result.push('he');
    } else if (w.includes('molotov') || w.includes('incgrenade')) {
      result.push('molotov');
    } else if (w.includes('decoy')) {
      result.push('decoy');
    }
  }

  return result;
}

// Weapon classification helpers
function isPrimary(weapon: string): boolean {
  const w = weapon.toLowerCase();
  const primaries = [
    'ak47', 'awp', 'm4a1', 'm4a1_silencer', 'sg556', 'aug', 'ssg08', 'scar20', 'g3sg1',
    'famas', 'galilar', 'mac10', 'mp9', 'mp7', 'mp5sd', 'ump45', 'p90', 'bizon',
    'nova', 'xm1014', 'mag7', 'sawedoff', 'negev', 'm249'
  ];
  return primaries.includes(w);
}

function formatWeaponName(weapon: string): string {
  const names: Record<string, string> = {
    ak47: 'AK-47',
    awp: 'AWP',
    m4a1: 'M4A4',
    m4a1_silencer: 'M4A1-S',
    sg556: 'SG 553',
    aug: 'AUG',
    ssg08: 'Scout',
    scar20: 'SCAR-20',
    g3sg1: 'G3SG1',
    famas: 'FAMAS',
    galilar: 'Galil',
    mac10: 'MAC-10',
    mp9: 'MP9',
    mp7: 'MP7',
    mp5sd: 'MP5-SD',
    ump45: 'UMP-45',
    p90: 'P90',
    bizon: 'Bizon',
    nova: 'Nova',
    xm1014: 'XM1014',
    mag7: 'MAG-7',
    sawedoff: 'Sawed-Off',
    negev: 'Negev',
    m249: 'M249',
    glock: 'Glock',
    usp_silencer: 'USP-S',
    hkp2000: 'P2000',
    p250: 'P250',
    tec9: 'Tec-9',
    fiveseven: 'Five-SeveN',
    cz75a: 'CZ75',
    deagle: 'Deagle',
    revolver: 'R8',
    elite: 'Dualies',
    knife: 'Knife',
    knife_t: 'Knife',
    knife_ct: 'Knife',
    c4: 'C4',
  };

  const w = weapon.toLowerCase();
  return names[w] || weapon.charAt(0).toUpperCase() + weapon.slice(1);
}
