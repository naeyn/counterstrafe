import { useState, useMemo } from 'react';
import type { ReviewFlag, ReviewCategory, ReviewStatus } from '@counterstrafe/shared';
import {
  Flag,
  CheckCircle,
  Eye,
  Clock,
  ChevronDown,
  ChevronUp,
  MessageSquare,
  Trash2,
  AlertTriangle,
  ThumbsUp,
  MapPin,
  Zap,
  Timer,
  MessageCircle,
} from 'lucide-react';
import { cn } from '@/lib/utils';
import { ReplyThread } from './ReplyThread';

interface ReviewQueuePanelProps {
  flags: ReviewFlag[];
  onSeekToTick: (tick: number) => void;
  onUpdateStatus: (flagId: string, status: ReviewStatus) => void;
  onDeleteFlag: (flagId: string) => void;
  onAddReply: (flagId: string, body: string) => void;
  isLoading?: boolean;
}

const CATEGORY_LABELS: Record<ReviewCategory, string> = {
  mistake: 'Mistake',
  good_decision: 'Good Decision',
  spacing: 'Spacing',
  utility: 'Utility',
  timing: 'Timing',
  comms: 'Comms',
};

const CATEGORY_ICONS: Record<ReviewCategory, React.ReactNode> = {
  mistake: <AlertTriangle className="w-3 h-3" />,
  good_decision: <ThumbsUp className="w-3 h-3" />,
  spacing: <MapPin className="w-3 h-3" />,
  utility: <Zap className="w-3 h-3" />,
  timing: <Timer className="w-3 h-3" />,
  comms: <MessageCircle className="w-3 h-3" />,
};

const CATEGORY_COLORS: Record<ReviewCategory, string> = {
  mistake: 'bg-red-500/20 text-red-400 border-red-500/30',
  good_decision: 'bg-emerald-500/20 text-emerald-400 border-emerald-500/30',
  spacing: 'bg-blue-500/20 text-blue-400 border-blue-500/30',
  utility: 'bg-purple-500/20 text-purple-400 border-purple-500/30',
  timing: 'bg-amber-500/20 text-amber-400 border-amber-500/30',
  comms: 'bg-cyan-500/20 text-cyan-400 border-cyan-500/30',
};

const STATUS_LABELS: Record<ReviewStatus, string> = {
  flagged: 'Flagged',
  reviewed: 'Reviewed',
  acknowledged: 'Acknowledged',
};

const STATUS_ICONS: Record<ReviewStatus, React.ReactNode> = {
  flagged: <Flag className="w-3 h-3" />,
  reviewed: <Eye className="w-3 h-3" />,
  acknowledged: <CheckCircle className="w-3 h-3" />,
};

export function ReviewQueuePanel({
  flags,
  onSeekToTick,
  onUpdateStatus,
  onDeleteFlag,
  onAddReply,
  isLoading,
}: ReviewQueuePanelProps) {
  const [filterStatus, setFilterStatus] = useState<ReviewStatus | 'all'>('all');
  const [filterCategory, setFilterCategory] = useState<ReviewCategory | 'all'>('all');
  const [expandedFlag, setExpandedFlag] = useState<string | null>(null);

  const filteredFlags = useMemo(() => {
    let result = flags;

    if (filterStatus !== 'all') {
      result = result.filter((f) => f.status === filterStatus);
    }

    if (filterCategory !== 'all') {
      result = result.filter((f) => f.category === filterCategory);
    }

    return result;
  }, [flags, filterStatus, filterCategory]);

  const statusCounts = useMemo(() => {
    return {
      flagged: flags.filter((f) => f.status === 'flagged').length,
      reviewed: flags.filter((f) => f.status === 'reviewed').length,
      acknowledged: flags.filter((f) => f.status === 'acknowledged').length,
    };
  }, [flags]);

  if (isLoading) {
    return (
      <div className="flex items-center justify-center py-8 text-muted-foreground">
        <Clock className="w-4 h-4 animate-spin mr-2" />
        Loading review flags...
      </div>
    );
  }

  return (
    <div className="space-y-4">
      {/* Header */}
      <div className="flex items-center justify-between">
        <h3 className="text-sm font-semibold text-muted-foreground uppercase tracking-wider">
          Coach Review Queue
        </h3>
        <span className="text-xs text-muted-foreground">
          {flags.length} total flags
        </span>
      </div>

      {/* Status Summary */}
      <div className="grid grid-cols-3 gap-2">
        <StatusCard
          status="flagged"
          count={statusCounts.flagged}
          isActive={filterStatus === 'flagged'}
          onClick={() => setFilterStatus(filterStatus === 'flagged' ? 'all' : 'flagged')}
        />
        <StatusCard
          status="reviewed"
          count={statusCounts.reviewed}
          isActive={filterStatus === 'reviewed'}
          onClick={() => setFilterStatus(filterStatus === 'reviewed' ? 'all' : 'reviewed')}
        />
        <StatusCard
          status="acknowledged"
          count={statusCounts.acknowledged}
          isActive={filterStatus === 'acknowledged'}
          onClick={() => setFilterStatus(filterStatus === 'acknowledged' ? 'all' : 'acknowledged')}
        />
      </div>

      {/* Filters */}
      <div className="flex items-center gap-2">
        <select
          value={filterCategory}
          onChange={(e) => setFilterCategory(e.target.value as ReviewCategory | 'all')}
          className="bg-secondary border border-border rounded-lg px-2 py-1 text-xs focus:outline-none focus:ring-2 focus:ring-primary/50"
        >
          <option value="all">All Categories</option>
          {Object.entries(CATEGORY_LABELS).map(([cat, label]) => (
            <option key={cat} value={cat}>
              {label}
            </option>
          ))}
        </select>

        {(filterStatus !== 'all' || filterCategory !== 'all') && (
          <button
            onClick={() => {
              setFilterStatus('all');
              setFilterCategory('all');
            }}
            className="text-xs text-muted-foreground hover:text-foreground"
          >
            Clear filters
          </button>
        )}
      </div>

      {/* Flags List */}
      {filteredFlags.length === 0 ? (
        <div className="text-center py-8 text-muted-foreground">
          {flags.length === 0
            ? 'No review flags yet. Use the + button to flag a moment.'
            : 'No flags match the current filters'}
        </div>
      ) : (
        <div className="space-y-2">
          {filteredFlags.map((flag) => (
            <FlagCard
              key={flag.id}
              flag={flag}
              isExpanded={expandedFlag === flag.id}
              onToggleExpand={() =>
                setExpandedFlag(expandedFlag === flag.id ? null : flag.id)
              }
              onSeek={() => onSeekToTick(flag.tick)}
              onUpdateStatus={(status) => onUpdateStatus(flag.id, status)}
              onDelete={() => onDeleteFlag(flag.id)}
              onAddReply={(body) => onAddReply(flag.id, body)}
            />
          ))}
        </div>
      )}
    </div>
  );
}

function StatusCard({
  status,
  count,
  isActive,
  onClick,
}: {
  status: ReviewStatus;
  count: number;
  isActive: boolean;
  onClick: () => void;
}) {
  return (
    <button
      onClick={onClick}
      className={cn(
        'rounded-lg p-2 text-center transition-colors',
        isActive
          ? 'bg-primary/20 border border-primary/50'
          : 'bg-secondary/50 hover:bg-secondary/70 border border-transparent'
      )}
    >
      <div className="flex items-center justify-center gap-1 mb-1">
        {STATUS_ICONS[status]}
        <span className="text-xs text-muted-foreground">{STATUS_LABELS[status]}</span>
      </div>
      <div className="text-lg font-bold">{count}</div>
    </button>
  );
}

function FlagCard({
  flag,
  isExpanded,
  onToggleExpand,
  onSeek,
  onUpdateStatus,
  onDelete,
  onAddReply,
}: {
  flag: ReviewFlag;
  isExpanded: boolean;
  onToggleExpand: () => void;
  onSeek: () => void;
  onUpdateStatus: (status: ReviewStatus) => void;
  onDelete: () => void;
  onAddReply: (body: string) => void;
}) {
  const timeDisplay = useMemo(() => {
    // Assuming 64 tickrate
    const seconds = Math.floor(flag.tick / 64);
    const minutes = Math.floor(seconds / 60);
    const secs = seconds % 60;
    return `${minutes}:${secs.toString().padStart(2, '0')}`;
  }, [flag.tick]);

  return (
    <div
      className={cn(
        'rounded-lg border overflow-hidden',
        CATEGORY_COLORS[flag.category]
      )}
    >
      {/* Header */}
      <button
        onClick={onToggleExpand}
        className="w-full flex items-center gap-3 p-3 hover:bg-black/10 transition-colors text-left"
      >
        {/* Category Icon */}
        <div className="flex-shrink-0">
          {CATEGORY_ICONS[flag.category]}
        </div>

        {/* Round + Time */}
        <div className="flex-shrink-0 w-16">
          <div className="text-xs text-muted-foreground">R{flag.roundNumber}</div>
          <div className="text-sm font-mono">{timeDisplay}</div>
        </div>

        {/* Note preview */}
        <div className="flex-1 min-w-0">
          <div className="text-sm truncate">{flag.note}</div>
        </div>

        {/* Reply count */}
        {flag.replies && flag.replies.length > 0 && (
          <div className="flex items-center gap-1 text-xs text-muted-foreground">
            <MessageSquare className="w-3 h-3" />
            {flag.replies.length}
          </div>
        )}

        {/* Status badge */}
        <div className="flex-shrink-0">
          <span
            className={cn(
              'inline-flex items-center gap-1 px-2 py-0.5 rounded text-[10px] font-medium',
              flag.status === 'flagged' && 'bg-amber-500/20 text-amber-400',
              flag.status === 'reviewed' && 'bg-blue-500/20 text-blue-400',
              flag.status === 'acknowledged' && 'bg-emerald-500/20 text-emerald-400'
            )}
          >
            {STATUS_ICONS[flag.status]}
            {STATUS_LABELS[flag.status]}
          </span>
        </div>

        {/* Expand indicator */}
        <div className="flex-shrink-0">
          {isExpanded ? (
            <ChevronUp className="w-4 h-4 text-muted-foreground" />
          ) : (
            <ChevronDown className="w-4 h-4 text-muted-foreground" />
          )}
        </div>
      </button>

      {/* Expanded Content */}
      {isExpanded && (
        <div className="px-4 pb-4 space-y-4 border-t border-current/20">
          {/* Full note */}
          <div className="pt-4">
            <div className="text-xs text-muted-foreground mb-1">Note</div>
            <p className="text-sm">{flag.note}</p>
          </div>

          {/* Actions */}
          <div className="flex flex-wrap items-center gap-2">
            <button
              onClick={onSeek}
              className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-primary/10 text-primary text-xs hover:bg-primary/20 transition-colors"
            >
              <Clock className="w-3 h-3" />
              Jump to moment
            </button>

            {flag.status === 'flagged' && (
              <button
                onClick={() => onUpdateStatus('reviewed')}
                className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-blue-500/10 text-blue-400 text-xs hover:bg-blue-500/20 transition-colors"
              >
                <Eye className="w-3 h-3" />
                Mark Reviewed
              </button>
            )}

            {flag.status !== 'acknowledged' && (
              <button
                onClick={() => onUpdateStatus('acknowledged')}
                className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-emerald-500/10 text-emerald-400 text-xs hover:bg-emerald-500/20 transition-colors"
              >
                <CheckCircle className="w-3 h-3" />
                Acknowledge
              </button>
            )}

            <button
              onClick={onDelete}
              className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-red-500/10 text-red-400 text-xs hover:bg-red-500/20 transition-colors ml-auto"
            >
              <Trash2 className="w-3 h-3" />
              Delete
            </button>
          </div>

          {/* Reply Thread */}
          <ReplyThread
            replies={flag.replies || []}
            onAddReply={onAddReply}
          />

          {/* Meta info */}
          <div className="text-xs text-muted-foreground">
            {flag.createdBy && <span>Created by {flag.createdBy} &middot; </span>}
            <span>
              {new Date(flag.createdAt).toLocaleDateString()} at{' '}
              {new Date(flag.createdAt).toLocaleTimeString()}
            </span>
          </div>
        </div>
      )}
    </div>
  );
}
