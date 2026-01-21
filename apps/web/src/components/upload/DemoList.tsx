import { Link } from 'react-router-dom';
import { Play, Trash2, RefreshCw, Clock, MapPin, Upload, Loader2 } from 'lucide-react';
import { useState, useEffect } from 'react';
import type { Demo } from '@counterstrafe/shared';
import { cn, formatDuration, formatDate, getMapDisplayName } from '@/lib/utils';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';

interface DemoListProps {
  demos: Demo[];
  onDelete?: (id: string) => void;
  onReparse?: (id: string) => void;
  reparsingId?: string | null;
}

export function DemoList({ demos, onDelete, onReparse, reparsingId }: DemoListProps) {
  if (demos.length === 0) {
    return (
      <div className="flex flex-col items-center justify-center py-32 text-center">
        <div className="w-20 h-20 rounded-2xl bg-secondary border border-border flex items-center justify-center mb-6">
          <Upload className="h-8 w-8 text-muted-foreground" />
        </div>
        <h3 className="text-xl font-semibold mb-2 text-foreground">No demos yet</h3>
        <p className="text-muted-foreground max-w-xs">
          Upload a CS2 demo file to get started with your analysis
        </p>
      </div>
    );
  }

  return (
    <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
      {demos.map((demo) => (
        <DemoCard
          key={demo.id}
          demo={demo}
          onDelete={onDelete}
          onReparse={onReparse}
          isReparsing={reparsingId === demo.id}
        />
      ))}
    </div>
  );
}

interface DemoCardProps {
  demo: Demo;
  onDelete?: (id: string) => void;
  onReparse?: (id: string) => void;
  isReparsing?: boolean;
}

function DemoCard({ demo, onDelete, onReparse, isReparsing }: DemoCardProps) {
  const statusConfig = {
    uploaded: { variant: 'secondary' as const, label: 'Uploaded' },
    parsing: { variant: 'warning' as const, label: 'Parsing' },
    ready: { variant: 'success' as const, label: 'Ready' },
    error: { variant: 'destructive' as const, label: 'Error' },
  };

  // Show parsing state immediately when reparse is triggered
  const effectiveStatus = isReparsing ? 'parsing' : demo.status;
  const status = statusConfig[effectiveStatus];
  const isReady = effectiveStatus === 'ready';
  const isParsing = effectiveStatus === 'parsing';

  return (
    <div className="group card-premium">
      <div className="p-5">
        {/* Header */}
        <div className="flex items-start justify-between gap-3 mb-4">
          <div className="min-w-0 flex-1">
            <h3 className="font-semibold truncate mb-2 text-foreground" title={demo.filename}>
              {demo.filename}
            </h3>
            <Badge variant={status.variant}>
              {isParsing && <RefreshCw className="h-3 w-3 mr-1.5 animate-spin" />}
              {status.label}
            </Badge>
          </div>
        </div>

        {/* Meta info */}
        <div className="space-y-2 text-sm text-muted-foreground mb-5">
          {demo.mapName && (
            <div className="flex items-center gap-2">
              <MapPin className="h-3.5 w-3.5" />
              <span>{getMapDisplayName(demo.mapName)}</span>
            </div>
          )}
          <div className="flex items-center gap-4">
            {demo.durationSeconds && (
              <div className="flex items-center gap-2">
                <Clock className="h-3.5 w-3.5" />
                <span className="font-mono text-xs">{formatDuration(demo.durationSeconds)}</span>
              </div>
            )}
            <span className="text-border">|</span>
            <span className="text-xs">{formatDate(demo.uploadedAt)}</span>
          </div>
        </div>

        {/* Parsing progress indicator */}
        {isParsing && (
          <ParsingProgress />
        )}

        {/* Error message */}
        {demo.status === 'error' && demo.errorMessage && (
          <p className="text-sm text-destructive mb-4 line-clamp-2">
            {demo.errorMessage}
          </p>
        )}

        {/* Actions */}
        <div className="flex items-center gap-3">
          {isReady ? (
            <Button asChild size="sm" className="flex-1 h-10">
              <Link to={`/demo/${demo.id}`}>
                <Play className="h-4 w-4" />
                View Replay
              </Link>
            </Button>
          ) : isParsing ? (
            <Button size="sm" className="flex-1 h-10" disabled>
              <RefreshCw className="h-4 w-4 animate-spin" />
              Processing
            </Button>
          ) : (
            <Button
              size="sm"
              className="flex-1 h-10"
              variant="secondary"
              onClick={() => onReparse?.(demo.id)}
            >
              <RefreshCw className="h-4 w-4" />
              Retry
            </Button>
          )}

          {/* Reparse button - visible on hover for ready demos */}
          {isReady && (
            <Button
              size="icon"
              variant="ghost"
              className={cn(
                'h-10 w-10 text-muted-foreground',
                'opacity-0 group-hover:opacity-100 transition-all duration-200',
                'hover:text-primary hover:bg-primary/10'
              )}
              onClick={() => onReparse?.(demo.id)}
              title="Reparse demo"
            >
              <RefreshCw className="h-4 w-4" />
            </Button>
          )}

          <Button
            size="icon"
            variant="ghost"
            className={cn(
              'h-10 w-10 text-muted-foreground',
              'opacity-0 group-hover:opacity-100 transition-all duration-200',
              'hover:text-destructive hover:bg-destructive/10'
            )}
            onClick={() => onDelete?.(demo.id)}
            title="Delete demo"
          >
            <Trash2 className="h-4 w-4" />
          </Button>
        </div>
      </div>
    </div>
  );
}

const PARSING_MESSAGES = [
  'Reading demo file...',
  'Extracting player data...',
  'Processing round events...',
  'Analyzing tick data...',
  'Building replay data...',
  'Almost done...',
];

function ParsingProgress() {
  const [messageIndex, setMessageIndex] = useState(0);
  const [dots, setDots] = useState('');

  useEffect(() => {
    const messageInterval = setInterval(() => {
      setMessageIndex((prev) => (prev + 1) % PARSING_MESSAGES.length);
    }, 3000);

    const dotsInterval = setInterval(() => {
      setDots((prev) => (prev.length >= 3 ? '' : prev + '.'));
    }, 500);

    return () => {
      clearInterval(messageInterval);
      clearInterval(dotsInterval);
    };
  }, []);

  return (
    <div className="mb-4 p-3 rounded-lg bg-primary/5 border border-primary/20">
      <div className="flex items-center gap-3 mb-2">
        <Loader2 className="h-4 w-4 text-primary animate-spin" />
        <span className="text-sm font-medium text-primary">
          {PARSING_MESSAGES[messageIndex]}{dots}
        </span>
      </div>
      {/* Animated progress bar */}
      <div className="h-1.5 bg-primary/10 rounded-full overflow-hidden">
        <div className="h-full bg-primary rounded-full w-full animate-[parsing-shimmer_1.5s_ease-in-out_infinite]" />
      </div>
    </div>
  );
}
