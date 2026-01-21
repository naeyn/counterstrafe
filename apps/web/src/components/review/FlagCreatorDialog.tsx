import { useState } from 'react';
import type { ReviewCategory, CreateReviewFlagInput } from '@counterstrafe/shared';
import {
  X,
  Flag,
  AlertTriangle,
  ThumbsUp,
  MapPin,
  Zap,
  Timer,
  MessageCircle,
} from 'lucide-react';
import { cn } from '@/lib/utils';

interface FlagCreatorDialogProps {
  isOpen: boolean;
  onClose: () => void;
  onSubmit: (input: CreateReviewFlagInput) => void;
  currentTick: number;
  currentRound: number;
  isSubmitting?: boolean;
}

const CATEGORIES: { value: ReviewCategory; label: string; icon: React.ReactNode; description: string }[] = [
  {
    value: 'mistake',
    label: 'Mistake',
    icon: <AlertTriangle className="w-4 h-4" />,
    description: 'Poor decision or execution error',
  },
  {
    value: 'good_decision',
    label: 'Good Decision',
    icon: <ThumbsUp className="w-4 h-4" />,
    description: 'Smart play worth reinforcing',
  },
  {
    value: 'spacing',
    label: 'Spacing',
    icon: <MapPin className="w-4 h-4" />,
    description: 'Positioning issue or suggestion',
  },
  {
    value: 'utility',
    label: 'Utility',
    icon: <Zap className="w-4 h-4" />,
    description: 'Grenade usage feedback',
  },
  {
    value: 'timing',
    label: 'Timing',
    icon: <Timer className="w-4 h-4" />,
    description: 'Timing-related observation',
  },
  {
    value: 'comms',
    label: 'Communication',
    icon: <MessageCircle className="w-4 h-4" />,
    description: 'Communication reminder or praise',
  },
];

export function FlagCreatorDialog({
  isOpen,
  onClose,
  onSubmit,
  currentTick,
  currentRound,
  isSubmitting,
}: FlagCreatorDialogProps) {
  const [category, setCategory] = useState<ReviewCategory>('mistake');
  const [note, setNote] = useState('');

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!note.trim()) return;

    onSubmit({
      tick: currentTick,
      roundNumber: currentRound,
      category,
      note: note.trim(),
    });

    // Reset form
    setNote('');
    setCategory('mistake');
  };

  if (!isOpen) return null;

  const timeDisplay = (() => {
    const seconds = Math.floor(currentTick / 64);
    const minutes = Math.floor(seconds / 60);
    const secs = seconds % 60;
    return `${minutes}:${secs.toString().padStart(2, '0')}`;
  })();

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center">
      {/* Backdrop */}
      <div
        className="absolute inset-0 bg-black/60 backdrop-blur-sm"
        onClick={onClose}
      />

      {/* Dialog */}
      <div className="relative bg-card border border-border rounded-2xl shadow-2xl w-full max-w-md mx-4 overflow-hidden">
        {/* Header */}
        <div className="flex items-center justify-between px-4 py-3 border-b border-border">
          <div className="flex items-center gap-2">
            <Flag className="w-4 h-4 text-primary" />
            <h2 className="text-sm font-semibold">Flag for Review</h2>
          </div>
          <button
            onClick={onClose}
            className="p-1 rounded-lg hover:bg-secondary transition-colors"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Content */}
        <form onSubmit={handleSubmit} className="p-4 space-y-4">
          {/* Context info */}
          <div className="flex items-center gap-4 p-3 bg-secondary/50 rounded-lg text-sm">
            <div>
              <span className="text-muted-foreground">Round </span>
              <span className="font-medium">{currentRound}</span>
            </div>
            <div>
              <span className="text-muted-foreground">Time </span>
              <span className="font-mono font-medium">{timeDisplay}</span>
            </div>
          </div>

          {/* Category selector */}
          <div>
            <label className="block text-xs text-muted-foreground mb-2">
              Category
            </label>
            <div className="grid grid-cols-2 gap-2">
              {CATEGORIES.map((cat) => (
                <button
                  key={cat.value}
                  type="button"
                  onClick={() => setCategory(cat.value)}
                  className={cn(
                    'flex items-center gap-2 p-2 rounded-lg border text-left transition-colors',
                    category === cat.value
                      ? 'bg-primary/10 border-primary text-primary'
                      : 'bg-secondary/30 border-transparent hover:bg-secondary/50'
                  )}
                >
                  {cat.icon}
                  <div>
                    <div className="text-xs font-medium">{cat.label}</div>
                  </div>
                </button>
              ))}
            </div>
          </div>

          {/* Note input */}
          <div>
            <label className="block text-xs text-muted-foreground mb-2">
              Note
            </label>
            <textarea
              value={note}
              onChange={(e) => setNote(e.target.value)}
              placeholder={`Describe what happened and what should be improved...`}
              className="w-full h-24 px-3 py-2 bg-secondary/50 border border-border rounded-lg text-sm placeholder:text-muted-foreground resize-none focus:outline-none focus:ring-2 focus:ring-primary/50"
              autoFocus
            />
          </div>

          {/* Actions */}
          <div className="flex items-center gap-2 pt-2">
            <button
              type="button"
              onClick={onClose}
              className="flex-1 px-4 py-2 rounded-lg bg-secondary text-sm font-medium hover:bg-secondary/80 transition-colors"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={!note.trim() || isSubmitting}
              className="flex-1 px-4 py-2 rounded-lg bg-primary text-primary-foreground text-sm font-medium hover:bg-primary/90 transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
            >
              {isSubmitting ? 'Creating...' : 'Create Flag'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
