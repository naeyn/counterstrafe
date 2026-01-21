import type { SiteStats } from '@counterstrafe/shared';

interface SiteStatsPanelProps {
  siteStats: {
    A: SiteStats;
    B: SiteStats;
  };
}

export function SiteStatsPanel({ siteStats }: SiteStatsPanelProps) {
  const totalPlants = siteStats.A.plants + siteStats.B.plants;
  const aPlantRate = totalPlants > 0 ? (siteStats.A.plants / totalPlants) * 100 : 0;
  const bPlantRate = totalPlants > 0 ? (siteStats.B.plants / totalPlants) * 100 : 0;

  return (
    <div className="space-y-6">
      <h3 className="text-sm font-semibold text-muted-foreground uppercase tracking-wider">
        Bomb Site Statistics
      </h3>

      {totalPlants === 0 ? (
        <p className="text-muted-foreground text-sm">No bomb plants recorded in this match.</p>
      ) : (
        <>
          {/* Plant distribution bar */}
          <div className="space-y-2">
            <div className="flex justify-between text-sm">
              <span className="font-medium">Plant Distribution</span>
              <span className="text-muted-foreground">{totalPlants} total plants</span>
            </div>
            <div className="h-8 rounded-lg overflow-hidden flex">
              {siteStats.A.plants > 0 && (
                <div
                  className="bg-blue-500 flex items-center justify-center text-white text-sm font-medium transition-all"
                  style={{ width: `${aPlantRate}%` }}
                >
                  A ({siteStats.A.plants})
                </div>
              )}
              {siteStats.B.plants > 0 && (
                <div
                  className="bg-amber-500 flex items-center justify-center text-white text-sm font-medium transition-all"
                  style={{ width: `${bPlantRate}%` }}
                >
                  B ({siteStats.B.plants})
                </div>
              )}
            </div>
          </div>

          {/* Site comparison cards */}
          <div className="grid grid-cols-2 gap-4">
            <SiteCard site="A" stats={siteStats.A} color="blue" />
            <SiteCard site="B" stats={siteStats.B} color="amber" />
          </div>

          {/* Attack/Defense summary */}
          <div className="bg-secondary/50 rounded-lg p-4">
            <h4 className="text-xs font-medium text-muted-foreground uppercase tracking-wider mb-3">
              Post-Plant Outcomes
            </h4>
            <div className="grid grid-cols-2 gap-4 text-sm">
              <div>
                <div className="flex justify-between mb-1">
                  <span className="text-t">T Wins (Explosions)</span>
                  <span className="font-medium">
                    {siteStats.A.explosions + siteStats.B.explosions}
                  </span>
                </div>
                <div className="text-xs text-muted-foreground">
                  A: {siteStats.A.explosions} | B: {siteStats.B.explosions}
                </div>
              </div>
              <div>
                <div className="flex justify-between mb-1">
                  <span className="text-ct">CT Wins (Defuses)</span>
                  <span className="font-medium">
                    {siteStats.A.defuses + siteStats.B.defuses}
                  </span>
                </div>
                <div className="text-xs text-muted-foreground">
                  A: {siteStats.A.defuses} | B: {siteStats.B.defuses}
                </div>
              </div>
            </div>
          </div>
        </>
      )}
    </div>
  );
}

function SiteCard({
  site,
  stats,
  color,
}: {
  site: 'A' | 'B';
  stats: SiteStats;
  color: 'blue' | 'amber';
}) {
  const postPlantRounds = stats.attackWins + stats.defenseWins;
  const attackWinRate = postPlantRounds > 0
    ? (stats.attackWins / postPlantRounds) * 100
    : 0;

  const bgClass = color === 'blue' ? 'bg-blue-500/10 border-blue-500/30' : 'bg-amber-500/10 border-amber-500/30';
  const textClass = color === 'blue' ? 'text-blue-400' : 'text-amber-400';

  return (
    <div className={`rounded-lg border p-4 ${bgClass}`}>
      <div className="flex items-center justify-between mb-3">
        <span className={`text-2xl font-bold ${textClass}`}>{site}</span>
        <span className="text-sm text-muted-foreground">{stats.plants} plants</span>
      </div>

      <div className="space-y-2 text-sm">
        <div className="flex justify-between">
          <span className="text-muted-foreground">Explosions</span>
          <span className="text-t">{stats.explosions}</span>
        </div>
        <div className="flex justify-between">
          <span className="text-muted-foreground">Defuses</span>
          <span className="text-ct">{stats.defuses}</span>
        </div>
        {postPlantRounds > 0 && (
          <div className="pt-2 border-t border-border/50">
            <div className="flex justify-between">
              <span className="text-muted-foreground">T Post-Plant Win</span>
              <span className={attackWinRate >= 50 ? 'text-t' : 'text-ct'}>
                {attackWinRate.toFixed(0)}%
              </span>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
