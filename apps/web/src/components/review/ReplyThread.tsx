import { useState } from 'react';
import type { ReviewReply } from '@counterstrafe/shared';
import { Send, User } from 'lucide-react';

interface ReplyThreadProps {
  replies: ReviewReply[];
  onAddReply: (body: string) => void;
}

export function ReplyThread({ replies, onAddReply }: ReplyThreadProps) {
  const [newReply, setNewReply] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newReply.trim() || isSubmitting) return;

    setIsSubmitting(true);
    try {
      await onAddReply(newReply.trim());
      setNewReply('');
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="space-y-3">
      <div className="text-xs text-muted-foreground font-medium">
        Discussion ({replies.length})
      </div>

      {/* Existing replies */}
      {replies.length > 0 && (
        <div className="space-y-2">
          {replies.map((reply) => (
            <div
              key={reply.id}
              className="flex gap-2 p-2 rounded-lg bg-black/10"
            >
              <div className="flex-shrink-0 w-6 h-6 rounded-full bg-secondary flex items-center justify-center">
                <User className="w-3 h-3 text-muted-foreground" />
              </div>
              <div className="flex-1 min-w-0">
                <div className="flex items-center gap-2 mb-1">
                  <span className="text-xs font-medium">
                    {reply.authorId || 'Anonymous'}
                  </span>
                  <span className="text-[10px] text-muted-foreground">
                    {new Date(reply.createdAt).toLocaleString()}
                  </span>
                </div>
                <p className="text-sm">{reply.body}</p>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* New reply form */}
      <form onSubmit={handleSubmit} className="flex gap-2">
        <input
          type="text"
          value={newReply}
          onChange={(e) => setNewReply(e.target.value)}
          placeholder="Add a reply..."
          className="flex-1 bg-black/10 border border-current/20 rounded-lg px-3 py-1.5 text-sm placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-primary/50"
          disabled={isSubmitting}
        />
        <button
          type="submit"
          disabled={!newReply.trim() || isSubmitting}
          className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-primary text-primary-foreground text-xs hover:bg-primary/90 transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
        >
          <Send className="w-3 h-3" />
          Send
        </button>
      </form>
    </div>
  );
}
