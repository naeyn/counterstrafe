import type { UtilityStats, PlayerStats } from '@counterstrafe/shared';

interface UtilityStatsPanelProps {
  utilityStats: Record<string, UtilityStats>;
  players: PlayerStats[];
}

export function UtilityStatsPanel({ utilityStats, players }: UtilityStatsPanelProps) {
  // Sort players by enemy flash effectiveness
  const sortedPlayers = [...players].sort((a, b) => {
    const statsA = utilityStats[a.steamId];
    const statsB = utilityStats[b.steamId];
    return (statsB?.enemiesFlashed || 0) - (statsA?.enemiesFlashed || 0);
  });

  return (
    <div className="space-y-6">
      <h3 className="text-sm font-semibold text-muted-foreground uppercase tracking-wider">
        Utility Usage
      </h3>

      <div className="overflow-x-auto">
        <table className="w-full text-sm">
          <thead>
            <tr className="border-b border-border">
              <th className="text-left py-3 px-2 font-medium text-muted-foreground">Player</th>
              <th className="text-center py-3 px-2 font-medium text-muted-foreground" title="Flashbangs Thrown">
                <span className="inline-flex items-center gap-1">
                  <FlashIcon className="w-4 h-4" />
                  Thrown
                </span>
              </th>
              <th className="text-center py-3 px-2 font-medium text-muted-foreground" title="Enemies Flashed">
                <span className="text-green-500">Enemies</span>
              </th>
              <th className="text-center py-3 px-2 font-medium text-muted-foreground" title="Teammates Flashed">
                <span className="text-red-400">Team</span>
              </th>
              <th className="text-center py-3 px-2 font-medium text-muted-foreground" title="Enemy Blind Time">
                Blind Time
              </th>
              <th className="text-center py-3 px-2 font-medium text-muted-foreground" title="Smokes">
                <SmokeIcon className="w-4 h-4 mx-auto" />
              </th>
              <th className="text-center py-3 px-2 font-medium text-muted-foreground" title="Molotovs">
                <MolotovIcon className="w-4 h-4 mx-auto" />
              </th>
              <th className="text-center py-3 px-2 font-medium text-muted-foreground" title="HE Grenades">
                <HeIcon className="w-4 h-4 mx-auto" />
              </th>
              <th className="text-center py-3 px-2 font-medium text-muted-foreground" title="Utility Damage">
                Util DMG
              </th>
            </tr>
          </thead>
          <tbody>
            {sortedPlayers.map((player) => {
              const stats = utilityStats[player.steamId];
              if (!stats) return null;

              const totalUtilDamage = stats.heDamage + stats.mollyDamage;
              const flashEfficiency = stats.flashesThrown > 0
                ? ((stats.enemiesFlashed / stats.flashesThrown) * 100).toFixed(0)
                : '0';

              return (
                <tr
                  key={player.steamId}
                  className="border-b border-border/50 hover:bg-secondary/30 transition-colors"
                >
                  <td className="py-3 px-2">
                    <div className="flex items-center gap-2">
                      <span
                        className={`w-2 h-2 rounded-full ${
                          player.startTeam === 'CT' ? 'bg-ct' : 'bg-t'
                        }`}
                      />
                      <span className="font-medium truncate max-w-[120px]">{player.name}</span>
                    </div>
                  </td>
                  <td className="py-3 px-2 text-center">{stats.flashesThrown}</td>
                  <td className="py-3 px-2 text-center">
                    <span className="text-green-500 font-medium">{stats.enemiesFlashed}</span>
                    <span className="text-muted-foreground text-xs ml-1">({flashEfficiency}%)</span>
                  </td>
                  <td className="py-3 px-2 text-center">
                    <span className={stats.teammatesFlashed > 3 ? 'text-red-400' : 'text-muted-foreground'}>
                      {stats.teammatesFlashed}
                    </span>
                  </td>
                  <td className="py-3 px-2 text-center">
                    <span className="font-mono text-xs">
                      {stats.totalEnemyBlindTime.toFixed(1)}s
                    </span>
                  </td>
                  <td className="py-3 px-2 text-center text-muted-foreground">{stats.smokesThrown}</td>
                  <td className="py-3 px-2 text-center text-muted-foreground">{stats.molliesThrown}</td>
                  <td className="py-3 px-2 text-center text-muted-foreground">{stats.heGrenadesThrown}</td>
                  <td className="py-3 px-2 text-center">
                    <span className={totalUtilDamage > 100 ? 'text-orange-400 font-medium' : 'text-muted-foreground'}>
                      {totalUtilDamage}
                    </span>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
}

function FlashIcon({ className }: { className?: string }) {
  return (
    <svg className={className} viewBox="0 0 24 24" fill="currentColor">
      <circle cx="12" cy="12" r="8" fill="currentColor" opacity="0.8" />
      <circle cx="12" cy="12" r="4" fill="white" />
    </svg>
  );
}

function SmokeIcon({ className }: { className?: string }) {
  return (
    <svg className={className} viewBox="0 0 24 24" fill="currentColor" opacity="0.6">
      <circle cx="12" cy="12" r="8" />
      <circle cx="8" cy="10" r="4" />
      <circle cx="16" cy="14" r="4" />
    </svg>
  );
}

function MolotovIcon({ className }: { className?: string }) {
  return (
    <svg className={className} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
      <path d="M12 3v4M12 7l-3 3v8a3 3 0 006 0v-8l-3-3z" fill="#f97316" stroke="#f97316" />
    </svg>
  );
}

function HeIcon({ className }: { className?: string }) {
  return (
    <svg className={className} viewBox="0 0 24 24" fill="currentColor">
      <circle cx="12" cy="12" r="6" fill="#22c55e" />
      <path d="M12 6v-2M12 20v-2M6 12h-2M20 12h-2" stroke="#22c55e" strokeWidth="2" />
    </svg>
  );
}
