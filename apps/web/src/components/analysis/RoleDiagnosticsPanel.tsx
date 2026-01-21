import { useState, useMemo } from 'react';
import type {
  RoleAnalysis,
  PlayerRoleSummary,
  PlayerRole,
  RoundRoleData,
} from '@counterstrafe/shared';
import { Users, Target, Shield, Clock, ChevronDown, ChevronUp } from 'lucide-react';

interface RoleDiagnosticsPanelProps {
  roles: RoleAnalysis;
  onRoundClick?: (roundNumber: number) => void;
}

const ROLE_LABELS: Record<PlayerRole, string> = {
  entry: 'Entry',
  support: 'Support',
  lurk: 'Lurk',
  anchor: 'Anchor',
  awper: 'AWPer',
  igl: 'IGL',
};

const ROLE_COLORS: Record<PlayerRole, string> = {
  entry: 'bg-red-500/20 text-red-400 border-red-500/30',
  support: 'bg-blue-500/20 text-blue-400 border-blue-500/30',
  lurk: 'bg-purple-500/20 text-purple-400 border-purple-500/30',
  anchor: 'bg-emerald-500/20 text-emerald-400 border-emerald-500/30',
  awper: 'bg-amber-500/20 text-amber-400 border-amber-500/30',
  igl: 'bg-cyan-500/20 text-cyan-400 border-cyan-500/30',
};

const ROLE_ICONS: Record<PlayerRole, string> = {
  entry: 'text-red-400',
  support: 'text-blue-400',
  lurk: 'text-purple-400',
  anchor: 'text-emerald-400',
  awper: 'text-amber-400',
  igl: 'text-cyan-400',
};

export function RoleDiagnosticsPanel({ roles, onRoundClick }: RoleDiagnosticsPanelProps) {
  const [selectedTeam, setSelectedTeam] = useState<'all' | 'CT' | 'T'>('all');
  const [expandedPlayer, setExpandedPlayer] = useState<string | null>(null);

  const filteredPlayers = useMemo(() => {
    if (selectedTeam === 'all') return roles.playerRoleSummary;
    return roles.playerRoleSummary.filter((p) => p.team === selectedTeam);
  }, [roles.playerRoleSummary, selectedTeam]);

  const teamMetrics = roles.teamAnalysis;

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <h3 className="text-sm font-semibold text-muted-foreground uppercase tracking-wider">
          Role & Spacing Diagnostics
        </h3>
        <span className="text-xs text-muted-foreground">
          {roles.roundRoles.length} rounds analyzed
        </span>
      </div>

      {/* Team Coordination Summary */}
      <div className="grid grid-cols-2 gap-4">
        <TeamCoordinationCard
          teamName="CT"
          team={teamMetrics.ct}
          color="ct"
        />
        <TeamCoordinationCard
          teamName="T"
          team={teamMetrics.t}
          color="t"
        />
      </div>

      {/* Team Filter */}
      <div className="flex items-center gap-4">
        <span className="text-sm text-muted-foreground">Show:</span>
        <div className="flex rounded-lg overflow-hidden border border-border">
          {(['all', 'CT', 'T'] as const).map((team) => (
            <button
              key={team}
              onClick={() => setSelectedTeam(team)}
              className={`px-4 py-1.5 text-sm font-medium transition-colors ${
                selectedTeam === team
                  ? team === 'CT'
                    ? 'bg-ct text-white'
                    : team === 'T'
                      ? 'bg-t text-white'
                      : 'bg-primary text-primary-foreground'
                  : 'bg-secondary hover:bg-secondary/80'
              }`}
            >
              {team === 'all' ? 'All' : team}
            </button>
          ))}
        </div>
      </div>

      {/* Player Role Summaries */}
      <div className="space-y-2">
        <h4 className="text-xs font-medium text-muted-foreground uppercase tracking-wider">
          Player Roles
        </h4>

        {filteredPlayers.length === 0 ? (
          <div className="text-center py-8 text-muted-foreground">
            No players for selected team
          </div>
        ) : (
          <div className="space-y-2">
            {filteredPlayers.map((player) => (
              <PlayerRoleCard
                key={player.steamId}
                player={player}
                expanded={expandedPlayer === player.steamId}
                onToggle={() =>
                  setExpandedPlayer(
                    expandedPlayer === player.steamId ? null : player.steamId
                  )
                }
                roundRoles={roles.roundRoles}
                onRoundClick={onRoundClick}
              />
            ))}
          </div>
        )}
      </div>

      {/* Spacing Metrics Overview */}
      <SpacingOverview roles={roles} />
    </div>
  );
}

interface TeamCoordinationCardProps {
  teamName: string;
  team: RoleAnalysis['teamAnalysis']['ct'];
  color: 'ct' | 't';
}

function TeamCoordinationCard({ teamName, team, color }: TeamCoordinationCardProps) {
  const colorClass = color === 'ct' ? 'border-ct/30 bg-ct/5' : 'border-t/30 bg-t/5';
  const textColor = color === 'ct' ? 'text-ct' : 'text-t';

  return (
    <div className={`rounded-lg border p-4 ${colorClass}`}>
      <div className="flex items-center gap-2 mb-3">
        {color === 'ct' ? (
          <Shield className={`w-4 h-4 ${textColor}`} />
        ) : (
          <Target className={`w-4 h-4 ${textColor}`} />
        )}
        <span className={`font-semibold ${textColor}`}>
          {team.teamName || teamName}
        </span>
      </div>

      <div className="space-y-2">
        <div className="flex justify-between text-sm">
          <span className="text-muted-foreground">Coordination Score</span>
          <span className="font-medium">
            {team.coordinationScore.toFixed(0)}/100
          </span>
        </div>
        <div className="h-2 bg-secondary rounded-full overflow-hidden">
          <div
            className={`h-full ${color === 'ct' ? 'bg-ct' : 'bg-t'} transition-all`}
            style={{ width: `${team.coordinationScore}%` }}
          />
        </div>

        <div className="grid grid-cols-2 gap-2 mt-3 text-xs">
          <div>
            <span className="text-muted-foreground">Avg Spread</span>
            <p className="font-medium">{team.avgTeamSpread.toFixed(0)} units</p>
          </div>
          <div>
            <span className="text-muted-foreground">Trade Distance</span>
            <p className="font-medium">{team.avgTradeDistance.toFixed(0)} units</p>
          </div>
          <div>
            <span className="text-muted-foreground">Refrag Lag</span>
            <p className="font-medium">{(team.avgRefragLag / 64).toFixed(1)}s</p>
          </div>
          <div>
            <span className="text-muted-foreground">Over-stack Rate</span>
            <p className="font-medium">{(team.overStackRate * 100).toFixed(0)}%</p>
          </div>
        </div>
      </div>
    </div>
  );
}

interface PlayerRoleCardProps {
  player: PlayerRoleSummary;
  expanded: boolean;
  onToggle: () => void;
  roundRoles: RoundRoleData[];
  onRoundClick?: (roundNumber: number) => void;
}

function PlayerRoleCard({
  player,
  expanded,
  onToggle,
  roundRoles,
  onRoundClick,
}: PlayerRoleCardProps) {
  const teamColor = player.team === 'CT' ? 'text-ct' : 'text-t';

  // Get role distribution as percentage
  const rolePercentages = useMemo(() => {
    const total = Object.values(player.roleDistribution).reduce((a, b) => a + b, 0);
    if (total === 0) return {};
    return Object.fromEntries(
      Object.entries(player.roleDistribution).map(([role, count]) => [
        role,
        (count / total) * 100,
      ])
    ) as Record<PlayerRole, number>;
  }, [player.roleDistribution]);

  // Get rounds where this player participated
  const playerRounds = useMemo(() => {
    return roundRoles
      .map((rd) => ({
        roundNumber: rd.roundNumber,
        role: rd.roles.find((r) => r.steamId === player.steamId),
      }))
      .filter((r) => r.role);
  }, [roundRoles, player.steamId]);

  return (
    <div className="bg-secondary/30 rounded-lg overflow-hidden">
      <button
        onClick={onToggle}
        className="w-full flex items-center gap-4 p-3 hover:bg-secondary/50 transition-colors"
      >
        {/* Player Info */}
        <div className="flex-shrink-0 w-32">
          <div className="flex items-center gap-2">
            <span className={`w-2 h-2 rounded-full ${player.team === 'CT' ? 'bg-ct' : 'bg-t'}`} />
            <span className="text-sm font-medium truncate">{player.name}</span>
          </div>
          <span className={`text-xs ${teamColor}`}>{player.team}</span>
        </div>

        {/* Dominant Role */}
        <div className="flex-shrink-0">
          <span
            className={`inline-flex items-center px-2.5 py-1 rounded-lg border text-xs font-medium ${
              ROLE_COLORS[player.dominantRole]
            }`}
          >
            {ROLE_LABELS[player.dominantRole]}
          </span>
        </div>

        {/* Consistency */}
        <div className="flex-1 flex items-center gap-2">
          <span className="text-xs text-muted-foreground">Consistency:</span>
          <div className="flex-1 h-1.5 bg-secondary rounded-full max-w-[100px]">
            <div
              className={`h-full rounded-full ${ROLE_ICONS[player.dominantRole].replace('text-', 'bg-')}`}
              style={{ width: `${player.roleConsistency * 100}%` }}
            />
          </div>
          <span className="text-xs font-medium">
            {(player.roleConsistency * 100).toFixed(0)}%
          </span>
        </div>

        {/* Key Metrics */}
        <div className="flex items-center gap-4 text-xs text-muted-foreground">
          <div className="flex items-center gap-1">
            <Clock className="w-3 h-3" />
            <span>{(player.avgRefragLag).toFixed(1)}s refrag</span>
          </div>
          <div className="flex items-center gap-1">
            <Users className="w-3 h-3" />
            <span>{(player.successfulTradeRate * 100).toFixed(0)}% trade</span>
          </div>
        </div>

        {/* Expand/Collapse */}
        <div className="flex-shrink-0">
          {expanded ? (
            <ChevronUp className="w-4 h-4 text-muted-foreground" />
          ) : (
            <ChevronDown className="w-4 h-4 text-muted-foreground" />
          )}
        </div>
      </button>

      {/* Expanded Details */}
      {expanded && (
        <div className="px-4 pb-4 space-y-4 border-t border-border/50">
          {/* Role Distribution Bar */}
          <div className="pt-4">
            <div className="text-xs text-muted-foreground mb-2">Role Distribution</div>
            <div className="h-6 rounded-lg overflow-hidden flex">
              {(Object.entries(rolePercentages) as [PlayerRole, number][])
                .filter(([, pct]) => pct > 0)
                .sort((a, b) => b[1] - a[1])
                .map(([role, pct]) => (
                  <div
                    key={role}
                    className={`flex items-center justify-center text-[10px] font-medium transition-all ${
                      ROLE_COLORS[role].split(' ')[0]
                    } ${ROLE_COLORS[role].split(' ')[1]}`}
                    style={{ width: `${pct}%` }}
                    title={`${ROLE_LABELS[role]}: ${pct.toFixed(0)}%`}
                  >
                    {pct > 15 && ROLE_LABELS[role]}
                  </div>
                ))}
            </div>
          </div>

          {/* Role-Specific Metrics */}
          <div className="grid grid-cols-3 gap-3">
            {player.entrySuccessRate !== undefined && (
              <MetricBox
                label="Entry Success"
                value={`${(player.entrySuccessRate * 100).toFixed(0)}%`}
              />
            )}
            {player.avgTimeToFirstContact !== undefined && (
              <MetricBox
                label="Time to Contact"
                value={`${player.avgTimeToFirstContact.toFixed(1)}s`}
              />
            )}
            {player.avgFlashAssists !== undefined && (
              <MetricBox
                label="Flash Assists"
                value={player.avgFlashAssists.toFixed(1)}
              />
            )}
            {player.avgUtilityPerRound !== undefined && (
              <MetricBox
                label="Utility/Round"
                value={player.avgUtilityPerRound.toFixed(1)}
              />
            )}
            {player.avgIsolationDistance !== undefined && (
              <MetricBox
                label="Isolation Dist"
                value={`${player.avgIsolationDistance.toFixed(0)} units`}
              />
            )}
            <MetricBox
              label="Over-stack Rate"
              value={`${(player.overStackRate * 100).toFixed(0)}%`}
            />
            <MetricBox
              label="Avg Trade Dist"
              value={`${player.avgTradeDistance.toFixed(0)} units`}
            />
          </div>

          {/* Round-by-Round Roles */}
          <div>
            <div className="text-xs text-muted-foreground mb-2">Rounds</div>
            <div className="flex flex-wrap gap-1">
              {playerRounds.slice(0, 30).map(({ roundNumber, role }) => (
                <button
                  key={roundNumber}
                  onClick={() => onRoundClick?.(roundNumber)}
                  className={`w-7 h-7 rounded text-[10px] font-medium transition-colors ${
                    role ? ROLE_COLORS[role.role] : 'bg-secondary text-muted-foreground'
                  } hover:opacity-80`}
                  title={`Round ${roundNumber}: ${role ? ROLE_LABELS[role.role] : 'Unknown'}`}
                >
                  {roundNumber}
                </button>
              ))}
              {playerRounds.length > 30 && (
                <span className="text-xs text-muted-foreground self-center ml-1">
                  +{playerRounds.length - 30} more
                </span>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

function MetricBox({ label, value }: { label: string; value: string }) {
  return (
    <div className="bg-secondary/50 rounded-lg p-2">
      <div className="text-[10px] text-muted-foreground">{label}</div>
      <div className="text-sm font-medium">{value}</div>
    </div>
  );
}

function SpacingOverview({ roles }: { roles: RoleAnalysis }) {
  const avgMetrics = useMemo(() => {
    const allMetrics = roles.roundRoles.flatMap((r) => r.spacingMetrics);
    if (allMetrics.length === 0) return null;

    const sum = allMetrics.reduce(
      (acc, m) => ({
        avgSpread: acc.avgSpread + m.avgTeamSpread,
        maxSpread: acc.maxSpread + m.maxSpread,
        minSpread: acc.minSpread + m.minSpread,
        overStack: acc.overStack + m.overStackIncidents,
        tradeDistance: acc.tradeDistance + m.avgTradeDistance,
        refragLag: acc.refragLag + m.avgRefragLag,
      }),
      { avgSpread: 0, maxSpread: 0, minSpread: 0, overStack: 0, tradeDistance: 0, refragLag: 0 }
    );

    const count = allMetrics.length;
    return {
      avgSpread: sum.avgSpread / count,
      maxSpread: sum.maxSpread / count,
      minSpread: sum.minSpread / count,
      overStack: sum.overStack / count,
      tradeDistance: sum.tradeDistance / count,
      refragLag: sum.refragLag / count,
    };
  }, [roles.roundRoles]);

  if (!avgMetrics) return null;

  return (
    <div className="bg-secondary/30 rounded-lg p-4">
      <h4 className="text-xs font-medium text-muted-foreground uppercase tracking-wider mb-3">
        Spacing Metrics (Match Average)
      </h4>
      <div className="grid grid-cols-3 lg:grid-cols-6 gap-3">
        <MetricBox label="Avg Spread" value={`${avgMetrics.avgSpread.toFixed(0)} units`} />
        <MetricBox label="Max Spread" value={`${avgMetrics.maxSpread.toFixed(0)} units`} />
        <MetricBox label="Min Spread" value={`${avgMetrics.minSpread.toFixed(0)} units`} />
        <MetricBox label="Over-stacks/Rd" value={avgMetrics.overStack.toFixed(1)} />
        <MetricBox label="Trade Distance" value={`${avgMetrics.tradeDistance.toFixed(0)} units`} />
        <MetricBox label="Refrag Lag" value={`${(avgMetrics.refragLag / 64).toFixed(1)}s`} />
      </div>
    </div>
  );
}
