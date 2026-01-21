import { Link } from 'react-router-dom';
import { Play, Trash2, RefreshCw, Clock, MapPin, Users } from 'lucide-react';
import type { Demo } from '@cs2-analyzer/shared';
import { cn, formatDuration, formatDate, getMapDisplayName } from '@/lib/utils';
import { Card, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';

interface DemoListProps {
  demos: Demo[];
  onDelete?: (id: string) => void;
  onReparse?: (id: string) => void;
}

export function DemoList({ demos, onDelete, onReparse }: DemoListProps) {
  if (demos.length === 0) {
    return (
      <div className="text-center py-12 text-muted-foreground">
        <p>No demos uploaded yet.</p>
        <p className="text-sm mt-1">Upload a CS2 demo file to get started.</p>
      </div>
    );
  }

  return (
    <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
      {demos.map((demo) => (
        <DemoCard
          key={demo.id}
          demo={demo}
          onDelete={onDelete}
          onReparse={onReparse}
        />
      ))}
    </div>
  );
}

interface DemoCardProps {
  demo: Demo;
  onDelete?: (id: string) => void;
  onReparse?: (id: string) => void;
}

function DemoCard({ demo, onDelete, onReparse }: DemoCardProps) {
  const statusVariant = {
    uploaded: 'secondary',
    parsing: 'warning',
    ready: 'success',
    error: 'destructive',
  } as const;

  const isReady = demo.status === 'ready';

  return (
    <Card className="group relative overflow-hidden">
      {/* Map gradient background */}
      <div
        className={cn(
          'absolute inset-0 opacity-10 bg-gradient-to-br',
          demo.mapName?.includes('dust') && 'from-yellow-500 to-orange-600',
          demo.mapName?.includes('mirage') && 'from-amber-500 to-yellow-600',
          demo.mapName?.includes('inferno') && 'from-red-500 to-orange-600',
          demo.mapName?.includes('nuke') && 'from-green-500 to-teal-600',
          demo.mapName?.includes('ancient') && 'from-emerald-500 to-green-600',
          demo.mapName?.includes('anubis') && 'from-yellow-600 to-amber-700',
          demo.mapName?.includes('vertigo') && 'from-blue-500 to-cyan-600',
          !demo.mapName && 'from-gray-500 to-gray-600'
        )}
      />

      <CardContent className="relative p-4">
        <div className="flex items-start justify-between gap-2 mb-3">
          <div className="min-w-0">
            <h3 className="font-medium truncate text-sm">{demo.filename}</h3>
            <div className="flex items-center gap-2 mt-1">
              <Badge variant={statusVariant[demo.status]} className="text-xs">
                {demo.status}
              </Badge>
            </div>
          </div>
        </div>

        <div className="space-y-1.5 text-xs text-muted-foreground">
          {demo.mapName && (
            <div className="flex items-center gap-1.5">
              <MapPin className="h-3 w-3" />
              <span>{getMapDisplayName(demo.mapName)}</span>
            </div>
          )}
          {demo.durationSeconds && (
            <div className="flex items-center gap-1.5">
              <Clock className="h-3 w-3" />
              <span>{formatDuration(demo.durationSeconds)}</span>
            </div>
          )}
          <div className="flex items-center gap-1.5">
            <Users className="h-3 w-3" />
            <span>{formatDate(demo.uploadedAt)}</span>
          </div>
        </div>

        {demo.status === 'error' && demo.errorMessage && (
          <p className="mt-2 text-xs text-destructive truncate">
            {demo.errorMessage}
          </p>
        )}

        <div className="flex items-center gap-2 mt-4">
          {isReady ? (
            <Button asChild size="sm" className="flex-1">
              <Link to={`/demo/${demo.id}`}>
                <Play className="h-3 w-3 mr-1" />
                View Replay
              </Link>
            </Button>
          ) : demo.status === 'parsing' ? (
            <Button size="sm" className="flex-1" disabled>
              <RefreshCw className="h-3 w-3 mr-1 animate-spin" />
              Parsing...
            </Button>
          ) : (
            <Button
              size="sm"
              className="flex-1"
              variant="secondary"
              onClick={() => onReparse?.(demo.id)}
            >
              <RefreshCw className="h-3 w-3 mr-1" />
              Reparse
            </Button>
          )}
          <Button
            size="sm"
            variant="ghost"
            className="text-destructive hover:text-destructive"
            onClick={() => onDelete?.(demo.id)}
          >
            <Trash2 className="h-3 w-3" />
          </Button>
        </div>
      </CardContent>
    </Card>
  );
}
