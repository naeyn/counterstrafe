import { useState, useMemo } from 'react';
import type {
  PatternLibrary,
  RoundPattern,
  RoundArchetype,
  PatternConfidence,
} from '@counterstrafe/shared';
import { Target, Shield, TrendingUp, Clock, Zap, Filter } from 'lucide-react';

interface PatternLibraryPanelProps {
  patterns: PatternLibrary;
  onRoundClick?: (roundNumber: number) => void;
}

const ARCHETYPE_LABELS: Record<RoundArchetype, string> = {
  a_exec: 'A Execute',
  b_exec: 'B Execute',
  mid_split: 'Mid Split',
  default: 'Default',
  fast_push: 'Fast Push',
  slow_play: 'Slow Play',
  retake: 'Retake',
  eco_rush: 'Eco Rush',
  save: 'Save',
  unclassified: 'Unclassified',
};

const ARCHETYPE_COLORS: Record<RoundArchetype, string> = {
  a_exec: 'bg-blue-500/20 text-blue-400 border-blue-500/30',
  b_exec: 'bg-amber-500/20 text-amber-400 border-amber-500/30',
  mid_split: 'bg-purple-500/20 text-purple-400 border-purple-500/30',
  default: 'bg-slate-500/20 text-slate-400 border-slate-500/30',
  fast_push: 'bg-red-500/20 text-red-400 border-red-500/30',
  slow_play: 'bg-cyan-500/20 text-cyan-400 border-cyan-500/30',
  retake: 'bg-emerald-500/20 text-emerald-400 border-emerald-500/30',
  eco_rush: 'bg-orange-500/20 text-orange-400 border-orange-500/30',
  save: 'bg-neutral-500/20 text-neutral-400 border-neutral-500/30',
  unclassified: 'bg-neutral-500/10 text-neutral-500 border-neutral-500/20',
};

export function PatternLibraryPanel({ patterns, onRoundClick }: PatternLibraryPanelProps) {
  const [filterArchetype, setFilterArchetype] = useState<RoundArchetype | 'all'>('all');
  const [filterSide, setFilterSide] = useState<'all' | 'T' | 'CT'>('all');
  const [filterOutcome, setFilterOutcome] = useState<'all' | 'win' | 'loss'>('all');

  const filteredPatterns = useMemo(() => {
    return patterns.patterns.filter((p) => {
      if (filterArchetype !== 'all' && p.archetype !== filterArchetype) return false;
      if (filterSide !== 'all' && p.attackingSide !== filterSide) return false;
      if (filterOutcome !== 'all') {
        const isWin = p.winner === p.attackingSide;
        if (filterOutcome === 'win' && !isWin) return false;
        if (filterOutcome === 'loss' && isWin) return false;
      }
      return true;
    });
  }, [patterns.patterns, filterArchetype, filterSide, filterOutcome]);

  const activeArchetypes = useMemo(() => {
    const archetypes = new Set<RoundArchetype>();
    patterns.patterns.forEach((p) => archetypes.add(p.archetype));
    return Array.from(archetypes).sort();
  }, [patterns.patterns]);

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <h3 className="text-sm font-semibold text-muted-foreground uppercase tracking-wider">
          Tactical Patterns
        </h3>
        <span className="text-xs text-muted-foreground">
          {patterns.summary.classifiedRounds} / {patterns.summary.totalRounds} rounds classified
        </span>
      </div>

      {/* Summary Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <SummaryCard
          icon={<Target className="w-4 h-4 text-t" />}
          label="A Executes"
          value={patterns.summary.bySite.A.executes}
          subValue={`${(patterns.summary.bySite.A.winRate * 100).toFixed(0)}% win`}
        />
        <SummaryCard
          icon={<Target className="w-4 h-4 text-amber-400" />}
          label="B Executes"
          value={patterns.summary.bySite.B.executes}
          subValue={`${(patterns.summary.bySite.B.winRate * 100).toFixed(0)}% win`}
        />
        <SummaryCard
          icon={<Shield className="w-4 h-4 text-ct" />}
          label="Retakes"
          value={patterns.summary.byArchetype.retake?.count || 0}
          subValue={`${((patterns.summary.byArchetype.retake?.winRate || 0) * 100).toFixed(0)}% win`}
        />
        <SummaryCard
          icon={<TrendingUp className="w-4 h-4 text-emerald-400" />}
          label="Defaults"
          value={patterns.summary.byArchetype.default?.count || 0}
          subValue={`${((patterns.summary.byArchetype.default?.winRate || 0) * 100).toFixed(0)}% win`}
        />
      </div>

      {/* Archetype Distribution */}
      <div className="bg-secondary/30 rounded-lg p-4">
        <h4 className="text-xs font-medium text-muted-foreground uppercase tracking-wider mb-3">
          Pattern Distribution
        </h4>
        <div className="flex flex-wrap gap-2">
          {activeArchetypes.map((archetype) => {
            const stats = patterns.summary.byArchetype[archetype];
            if (!stats || stats.count === 0) return null;
            return (
              <button
                key={archetype}
                onClick={() =>
                  setFilterArchetype(filterArchetype === archetype ? 'all' : archetype)
                }
                className={`px-3 py-1.5 rounded-lg border text-sm font-medium transition-all ${
                  ARCHETYPE_COLORS[archetype]
                } ${filterArchetype === archetype ? 'ring-2 ring-primary' : 'hover:opacity-80'}`}
              >
                {ARCHETYPE_LABELS[archetype]} ({stats.count})
              </button>
            );
          })}
        </div>
      </div>

      {/* Filters */}
      <div className="flex items-center gap-4 flex-wrap">
        <div className="flex items-center gap-2">
          <Filter className="w-4 h-4 text-muted-foreground" />
          <span className="text-sm text-muted-foreground">Filters:</span>
        </div>

        <select
          value={filterSide}
          onChange={(e) => setFilterSide(e.target.value as 'all' | 'T' | 'CT')}
          className="bg-secondary border border-border rounded-lg px-3 py-1.5 text-sm focus:outline-none focus:ring-2 focus:ring-primary/50"
        >
          <option value="all">All Sides</option>
          <option value="T">T-Side</option>
          <option value="CT">CT-Side</option>
        </select>

        <select
          value={filterOutcome}
          onChange={(e) => setFilterOutcome(e.target.value as 'all' | 'win' | 'loss')}
          className="bg-secondary border border-border rounded-lg px-3 py-1.5 text-sm focus:outline-none focus:ring-2 focus:ring-primary/50"
        >
          <option value="all">All Outcomes</option>
          <option value="win">Wins Only</option>
          <option value="loss">Losses Only</option>
        </select>

        {(filterArchetype !== 'all' || filterSide !== 'all' || filterOutcome !== 'all') && (
          <button
            onClick={() => {
              setFilterArchetype('all');
              setFilterSide('all');
              setFilterOutcome('all');
            }}
            className="text-sm text-muted-foreground hover:text-foreground transition-colors"
          >
            Clear filters
          </button>
        )}
      </div>

      {/* Round Pattern List */}
      <div className="space-y-2">
        <div className="flex items-center justify-between text-sm text-muted-foreground mb-2">
          <span>Round Patterns</span>
          <span>{filteredPatterns.length} rounds</span>
        </div>

        {filteredPatterns.length === 0 ? (
          <div className="text-center py-8 text-muted-foreground">
            No patterns match the current filters
          </div>
        ) : (
          <div className="space-y-2 max-h-[400px] overflow-y-auto pr-2">
            {filteredPatterns.map((pattern) => (
              <RoundPatternCard
                key={pattern.roundNumber}
                pattern={pattern}
                onClick={() => onRoundClick?.(pattern.roundNumber)}
              />
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

function SummaryCard({
  icon,
  label,
  value,
  subValue,
}: {
  icon: React.ReactNode;
  label: string;
  value: number;
  subValue: string;
}) {
  return (
    <div className="bg-secondary/30 rounded-lg p-3">
      <div className="flex items-center gap-2 mb-1">
        {icon}
        <span className="text-xs text-muted-foreground">{label}</span>
      </div>
      <div className="flex items-baseline gap-2">
        <span className="text-xl font-bold">{value}</span>
        <span className="text-xs text-muted-foreground">{subValue}</span>
      </div>
    </div>
  );
}

function RoundPatternCard({
  pattern,
  onClick,
}: {
  pattern: RoundPattern;
  onClick?: () => void;
}) {
  const isWin = pattern.winner === pattern.attackingSide;
  const sideColor = pattern.attackingSide === 'T' ? 'text-t' : 'text-ct';

  return (
    <button
      onClick={onClick}
      className="w-full flex items-center gap-4 p-3 bg-secondary/30 rounded-lg hover:bg-secondary/50 transition-colors text-left"
    >
      {/* Round Number */}
      <div className="flex-shrink-0 w-12 text-center">
        <span className="text-lg font-bold">{pattern.roundNumber}</span>
      </div>

      {/* Pattern Badge */}
      <div className="flex-shrink-0">
        <span
          className={`inline-flex items-center px-2.5 py-1 rounded-lg border text-xs font-medium ${
            ARCHETYPE_COLORS[pattern.archetype]
          }`}
        >
          {ARCHETYPE_LABELS[pattern.archetype]}
        </span>
      </div>

      {/* Details */}
      <div className="flex-1 flex items-center gap-4 text-sm">
        {/* Side */}
        <div className="flex items-center gap-1">
          {pattern.attackingSide === 'T' ? (
            <Target className="w-3.5 h-3.5 text-t" />
          ) : (
            <Shield className="w-3.5 h-3.5 text-ct" />
          )}
          <span className={sideColor}>{pattern.attackingSide}</span>
        </div>

        {/* Plant Site */}
        {pattern.plantSite && (
          <span className="text-muted-foreground">
            Plant: <span className="font-medium text-foreground">{pattern.plantSite}</span>
          </span>
        )}

        {/* Time to site */}
        {pattern.detectionDetails.siteEntryTime && (
          <div className="flex items-center gap-1 text-muted-foreground">
            <Clock className="w-3.5 h-3.5" />
            <span>{pattern.detectionDetails.siteEntryTime.toFixed(1)}s</span>
          </div>
        )}

        {/* Utility */}
        {pattern.detectionDetails.utilityCount > 0 && (
          <div className="flex items-center gap-1 text-muted-foreground">
            <Zap className="w-3.5 h-3.5" />
            <span>{pattern.detectionDetails.utilityCount} util</span>
          </div>
        )}
      </div>

      {/* Confidence */}
      <div className="flex-shrink-0">
        <ConfidenceBadge level={pattern.confidenceLevel} />
      </div>

      {/* Outcome */}
      <div className="flex-shrink-0">
        <span
          className={`px-2 py-0.5 rounded text-xs font-medium ${
            isWin
              ? 'bg-emerald-500/20 text-emerald-400'
              : 'bg-red-500/20 text-red-400'
          }`}
        >
          {isWin ? 'Win' : 'Loss'}
        </span>
      </div>
    </button>
  );
}

function ConfidenceBadge({ level }: { level: PatternConfidence }) {
  const styles: Record<PatternConfidence, string> = {
    high: 'bg-emerald-500/10 text-emerald-400',
    medium: 'bg-amber-500/10 text-amber-400',
    low: 'bg-neutral-500/10 text-neutral-400',
  };

  return (
    <span className={`px-1.5 py-0.5 rounded text-[10px] font-medium ${styles[level]}`}>
      {level}
    </span>
  );
}
