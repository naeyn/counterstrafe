import { useState, useMemo } from 'react';
import type {
  MidRoundAnalysis,
  DecisionCard,
  InflectionType,
  DecisionType,
} from '@counterstrafe/shared';
import {
  AlertCircle,
  Target,
  Shield,
  Clock,
  ChevronDown,
  ChevronUp,
  Crosshair,
  Bomb,
  Users,
  TrendingUp,
  CheckCircle,
  XCircle,
} from 'lucide-react';

interface DecisionReviewPanelProps {
  decisions: MidRoundAnalysis;
  onSeekToTick?: (tick: number) => void;
}

const INFLECTION_LABELS: Record<InflectionType, string> = {
  first_contact: 'First Contact',
  first_kill: 'First Kill',
  first_death: 'First Death',
  bomb_pickup: 'Bomb Pickup',
  bomb_plant: 'Bomb Plant',
  bomb_defuse_start: 'Defuse Start',
  rotation_trigger: 'Rotation Trigger',
  man_advantage_swing: 'Man Advantage',
  utility_spike: 'Utility Spike',
  site_take: 'Site Take',
  post_plant: 'Post-Plant',
};

const INFLECTION_COLORS: Record<InflectionType, string> = {
  first_contact: 'bg-orange-500/20 text-orange-400',
  first_kill: 'bg-red-500/20 text-red-400',
  first_death: 'bg-red-500/20 text-red-400',
  bomb_pickup: 'bg-amber-500/20 text-amber-400',
  bomb_plant: 'bg-t/20 text-t',
  bomb_defuse_start: 'bg-ct/20 text-ct',
  rotation_trigger: 'bg-purple-500/20 text-purple-400',
  man_advantage_swing: 'bg-emerald-500/20 text-emerald-400',
  utility_spike: 'bg-blue-500/20 text-blue-400',
  site_take: 'bg-amber-500/20 text-amber-400',
  post_plant: 'bg-t/20 text-t',
};

const DECISION_LABELS: Record<DecisionType, string> = {
  rotate: 'Rotate',
  hold: 'Hold',
  push: 'Push',
  retake: 'Retake',
  save: 'Save',
  stack: 'Stack',
  lurk: 'Lurk',
  execute: 'Execute',
  fake: 'Fake',
  trade: 'Trade',
  unknown: 'Unknown',
};

export function DecisionReviewPanel({
  decisions,
  onSeekToTick,
}: DecisionReviewPanelProps) {
  const [selectedRound, setSelectedRound] = useState<number | null>(null);
  const [filterInflection, setFilterInflection] = useState<InflectionType | 'all'>('all');
  const [filterOutcome, setFilterOutcome] = useState<'all' | 'correct' | 'incorrect'>('all');

  const roundsWithDecisions = useMemo(() => {
    return decisions.rounds.filter((r) => r.decisionCards.length > 0);
  }, [decisions.rounds]);

  const selectedRoundData = useMemo(() => {
    if (selectedRound === null) return null;
    return decisions.rounds.find((r) => r.roundNumber === selectedRound);
  }, [decisions.rounds, selectedRound]);

  const filteredCards = useMemo(() => {
    let cards = selectedRoundData?.decisionCards || [];

    if (filterInflection !== 'all') {
      cards = cards.filter((c) => c.inflectionPoint.type === filterInflection);
    }

    if (filterOutcome !== 'all') {
      cards = cards.filter((c) =>
        filterOutcome === 'correct'
          ? c.outcome.correctDecision
          : !c.outcome.correctDecision
      );
    }

    return cards;
  }, [selectedRoundData, filterInflection, filterOutcome]);

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <h3 className="text-sm font-semibold text-muted-foreground uppercase tracking-wider">
          Mid-Round Decision Review
        </h3>
        <span className="text-xs text-muted-foreground">
          {decisions.summary.totalDecisionCards} decision points analyzed
        </span>
      </div>

      {/* Summary Stats */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <SummaryCard
          icon={<AlertCircle className="w-4 h-4 text-orange-400" />}
          label="Inflection Points"
          value={decisions.summary.totalInflectionPoints}
        />
        <SummaryCard
          icon={<TrendingUp className="w-4 h-4 text-emerald-400" />}
          label="Decision Cards"
          value={decisions.summary.totalDecisionCards}
        />
        <SummaryCard
          icon={<Shield className="w-4 h-4 text-ct" />}
          label={`${decisions.summary.teamDecisionQuality.CT.name} Decision Quality`}
          value={`${decisions.summary.teamDecisionQuality.CT.quality.toFixed(0)}/100`}
        />
        <SummaryCard
          icon={<Target className="w-4 h-4 text-t" />}
          label={`${decisions.summary.teamDecisionQuality.T.name} Decision Quality`}
          value={`${decisions.summary.teamDecisionQuality.T.quality.toFixed(0)}/100`}
        />
      </div>

      {/* Decision Type Breakdown */}
      <div className="bg-secondary/30 rounded-lg p-4">
        <h4 className="text-xs font-medium text-muted-foreground uppercase tracking-wider mb-3">
          Decision Types
        </h4>
        <div className="grid grid-cols-2 lg:grid-cols-5 gap-2">
          {(Object.entries(decisions.summary.byDecisionType) as [
            DecisionType,
            { count: number; successRate: number; avgResponseTime: number }
          ][])
            .filter(([, stats]) => stats.count > 0)
            .sort((a, b) => b[1].count - a[1].count)
            .map(([type, stats]) => (
              <div
                key={type}
                className="bg-secondary/50 rounded-lg p-2 text-center"
              >
                <div className="text-xs text-muted-foreground">
                  {DECISION_LABELS[type]}
                </div>
                <div className="text-lg font-bold">{stats.count}</div>
                <div className="text-xs text-muted-foreground">
                  {(stats.successRate * 100).toFixed(0)}% success
                </div>
              </div>
            ))}
        </div>
      </div>

      {/* Round Selector */}
      <div className="flex items-center gap-4 flex-wrap">
        <span className="text-sm text-muted-foreground">Select Round:</span>
        <div className="flex flex-wrap gap-1">
          {roundsWithDecisions.map((round) => (
            <button
              key={round.roundNumber}
              onClick={() =>
                setSelectedRound(
                  selectedRound === round.roundNumber ? null : round.roundNumber
                )
              }
              className={`w-8 h-8 rounded text-sm font-medium transition-colors ${
                selectedRound === round.roundNumber
                  ? 'bg-primary text-primary-foreground'
                  : round.keyDecision?.outcome.correctDecision === false
                    ? 'bg-red-500/20 text-red-400 hover:bg-red-500/30'
                    : 'bg-secondary hover:bg-secondary/80'
              }`}
              title={`Round ${round.roundNumber}: ${round.decisionCards.length} decisions`}
            >
              {round.roundNumber}
            </button>
          ))}
        </div>
        {roundsWithDecisions.length === 0 && (
          <span className="text-sm text-muted-foreground italic">
            No decision points detected
          </span>
        )}
      </div>

      {/* Selected Round Details */}
      {selectedRoundData && (
        <div className="space-y-4">
          <div className="flex items-center justify-between">
            <h4 className="text-sm font-semibold">
              Round {selectedRoundData.roundNumber}
              <span className="ml-2 text-xs text-muted-foreground font-normal">
                Quality: {selectedRoundData.decisionQuality.toFixed(0)}/100
              </span>
            </h4>

            {/* Filters */}
            <div className="flex items-center gap-2">
              <select
                value={filterInflection}
                onChange={(e) =>
                  setFilterInflection(e.target.value as InflectionType | 'all')
                }
                className="bg-secondary border border-border rounded-lg px-2 py-1 text-xs focus:outline-none focus:ring-2 focus:ring-primary/50"
              >
                <option value="all">All Types</option>
                {Object.entries(INFLECTION_LABELS).map(([type, label]) => (
                  <option key={type} value={type}>
                    {label}
                  </option>
                ))}
              </select>

              <select
                value={filterOutcome}
                onChange={(e) =>
                  setFilterOutcome(e.target.value as 'all' | 'correct' | 'incorrect')
                }
                className="bg-secondary border border-border rounded-lg px-2 py-1 text-xs focus:outline-none focus:ring-2 focus:ring-primary/50"
              >
                <option value="all">All Outcomes</option>
                <option value="correct">Correct Decisions</option>
                <option value="incorrect">Incorrect Decisions</option>
              </select>
            </div>
          </div>

          {/* Decision Cards */}
          {filteredCards.length === 0 ? (
            <div className="text-center py-8 text-muted-foreground">
              No decisions match the current filters
            </div>
          ) : (
            <div className="space-y-3">
              {filteredCards.map((card) => (
                <DecisionCardComponent
                  key={card.id}
                  card={card}
                  onSeekToTick={onSeekToTick}
                />
              ))}
            </div>
          )}
        </div>
      )}

      {/* Show prompt when no round selected */}
      {!selectedRoundData && roundsWithDecisions.length > 0 && (
        <div className="text-center py-8 text-muted-foreground">
          Select a round above to view decision details
        </div>
      )}
    </div>
  );
}

function SummaryCard({
  icon,
  label,
  value,
}: {
  icon: React.ReactNode;
  label: string;
  value: number | string;
}) {
  return (
    <div className="bg-secondary/30 rounded-lg p-3">
      <div className="flex items-center gap-2 mb-1">
        {icon}
        <span className="text-xs text-muted-foreground">{label}</span>
      </div>
      <div className="text-xl font-bold">{value}</div>
    </div>
  );
}

function DecisionCardComponent({
  card,
  onSeekToTick,
}: {
  card: DecisionCard;
  onSeekToTick?: (tick: number) => void;
}) {
  const [expanded, setExpanded] = useState(false);
  const inflection = card.inflectionPoint;
  const decision = card.decision;
  const outcome = card.outcome;

  const teamColor = decision.team === 'CT' ? 'text-ct' : 'text-t';
  const teamBg = decision.team === 'CT' ? 'bg-ct/10 border-ct/30' : 'bg-t/10 border-t/30';

  return (
    <div className={`rounded-lg border overflow-hidden ${teamBg}`}>
      <button
        onClick={() => setExpanded(!expanded)}
        className="w-full flex items-center gap-4 p-3 hover:bg-secondary/30 transition-colors text-left"
      >
        {/* Time */}
        <div className="flex-shrink-0 w-14 text-center">
          <div className="text-sm font-mono font-medium">{card.displayTime}</div>
        </div>

        {/* Inflection Type Badge */}
        <div className="flex-shrink-0">
          <span
            className={`inline-flex items-center px-2 py-0.5 rounded text-[10px] font-medium ${
              INFLECTION_COLORS[inflection.type]
            }`}
          >
            {INFLECTION_LABELS[inflection.type]}
          </span>
        </div>

        {/* Decision Info */}
        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-2">
            {decision.team === 'CT' ? (
              <Shield className="w-3.5 h-3.5 text-ct flex-shrink-0" />
            ) : (
              <Target className="w-3.5 h-3.5 text-t flex-shrink-0" />
            )}
            <span className={`text-sm font-medium ${teamColor}`}>
              {DECISION_LABELS[decision.type]}
            </span>
            <span className="text-xs text-muted-foreground truncate">
              {decision.description}
            </span>
          </div>
        </div>

        {/* State Summary */}
        <div className="flex items-center gap-3 text-xs text-muted-foreground">
          <div className="flex items-center gap-1">
            <Users className="w-3 h-3" />
            <span className="text-ct">{inflection.state.ctAlive}</span>
            <span>v</span>
            <span className="text-t">{inflection.state.tAlive}</span>
          </div>

          {inflection.state.bombStatus === 'planted' && (
            <div className="flex items-center gap-1">
              <Bomb className="w-3 h-3 text-t" />
              <span className="text-t">{inflection.state.bombSite}</span>
            </div>
          )}
        </div>

        {/* Outcome */}
        <div className="flex-shrink-0">
          {outcome.correctDecision ? (
            <CheckCircle className="w-4 h-4 text-emerald-400" />
          ) : (
            <XCircle className="w-4 h-4 text-red-400" />
          )}
        </div>

        {/* Expand */}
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
          {/* Inflection Description */}
          <div className="pt-4">
            <div className="text-xs text-muted-foreground mb-1">Inflection Point</div>
            <p className="text-sm">{inflection.description}</p>
            {inflection.involvedPlayers && (
              <div className="mt-2 text-xs text-muted-foreground">
                {inflection.involvedPlayers.attackerName && (
                  <span>
                    <Crosshair className="w-3 h-3 inline mr-1" />
                    {inflection.involvedPlayers.attackerName}
                  </span>
                )}
                {inflection.involvedPlayers.victimName && (
                  <span className="ml-3">
                    {' '}
                    killed {inflection.involvedPlayers.victimName}
                    {inflection.involvedPlayers.weapon && (
                      <span className="text-muted-foreground/70">
                        {' '}
                        with {inflection.involvedPlayers.weapon}
                      </span>
                    )}
                  </span>
                )}
              </div>
            )}
          </div>

          {/* Decision Details */}
          <div className="grid grid-cols-2 gap-4">
            <div>
              <div className="text-xs text-muted-foreground mb-1">Decision</div>
              <div className="text-sm font-medium">{DECISION_LABELS[decision.type]}</div>
              <p className="text-xs text-muted-foreground mt-1">{decision.description}</p>
              {decision.responseTime !== undefined && (
                <div className="flex items-center gap-1 mt-2 text-xs text-muted-foreground">
                  <Clock className="w-3 h-3" />
                  <span>{decision.responseTime.toFixed(1)}s response</span>
                </div>
              )}
            </div>

            <div>
              <div className="text-xs text-muted-foreground mb-1">Players Involved</div>
              <div className="flex flex-wrap gap-1">
                {decision.playerNames.map((name, i) => (
                  <span
                    key={i}
                    className={`px-1.5 py-0.5 rounded text-[10px] font-medium ${
                      decision.team === 'CT'
                        ? 'bg-ct/20 text-ct'
                        : 'bg-t/20 text-t'
                    }`}
                  >
                    {name}
                  </span>
                ))}
              </div>
            </div>
          </div>

          {/* Outcome Assessment */}
          <div
            className={`rounded-lg p-3 ${
              outcome.correctDecision
                ? 'bg-emerald-500/10 border border-emerald-500/30'
                : 'bg-red-500/10 border border-red-500/30'
            }`}
          >
            <div className="flex items-center gap-2 mb-2">
              {outcome.correctDecision ? (
                <CheckCircle className="w-4 h-4 text-emerald-400" />
              ) : (
                <XCircle className="w-4 h-4 text-red-400" />
              )}
              <span
                className={`text-sm font-medium ${
                  outcome.correctDecision ? 'text-emerald-400' : 'text-red-400'
                }`}
              >
                {outcome.correctDecision ? 'Good Decision' : 'Suboptimal Decision'}
              </span>
              <span
                className={`ml-auto text-xs ${
                  outcome.decisionTeamWon ? 'text-emerald-400' : 'text-red-400'
                }`}
              >
                Round {outcome.decisionTeamWon ? 'Won' : 'Lost'}
              </span>
            </div>
            <p className="text-sm text-muted-foreground">{outcome.assessmentReason}</p>

            {outcome.suggestedAlternative && (
              <div className="mt-2 pt-2 border-t border-border/50">
                <span className="text-xs text-muted-foreground">
                  Alternative: {DECISION_LABELS[outcome.suggestedAlternative]}
                </span>
                {outcome.alternativeReason && (
                  <p className="text-xs text-muted-foreground mt-1">
                    {outcome.alternativeReason}
                  </p>
                )}
              </div>
            )}
          </div>

          {/* Tags */}
          {card.tags.length > 0 && (
            <div className="flex flex-wrap gap-1">
              {card.tags.map((tag) => (
                <span
                  key={tag}
                  className="px-1.5 py-0.5 rounded text-[10px] font-medium bg-secondary text-muted-foreground"
                >
                  {tag}
                </span>
              ))}
            </div>
          )}

          {/* Actions */}
          {onSeekToTick && (
            <button
              onClick={() => onSeekToTick(inflection.tick)}
              className="flex items-center gap-2 px-3 py-1.5 rounded-lg bg-primary/10 text-primary text-sm hover:bg-primary/20 transition-colors"
            >
              <Clock className="w-3.5 h-3.5" />
              Jump to moment
            </button>
          )}
        </div>
      )}
    </div>
  );
}
