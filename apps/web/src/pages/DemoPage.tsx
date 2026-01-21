import { useParams, Link } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { ArrowLeft, Eye, EyeOff } from 'lucide-react';
import { useState } from 'react';
import { getParsedDemo } from '@/lib/api';
import { useReplayState } from '@/hooks/useReplayState';
import { getMapDisplayName } from '@/lib/utils';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { ReplayCanvas } from '@/components/replay/ReplayCanvas';
import { ReplayControls } from '@/components/replay/ReplayControls';
import { RoundSelector } from '@/components/replay/RoundSelector';
import { PlayerList } from '@/components/replay/PlayerList';
import { EventFeed } from '@/components/replay/EventFeed';

export function DemoPage() {
  const { id } = useParams<{ id: string }>();
  const [showNames, setShowNames] = useState(true);
  const [showHealth, setShowHealth] = useState(true);

  const { data, isLoading, error } = useQuery({
    queryKey: ['demo', id, 'parsed'],
    queryFn: () => getParsedDemo(id!),
    enabled: !!id,
  });

  const replay = useReplayState(data?.parsed ?? null);

  if (isLoading) {
    return (
      <div className="flex items-center justify-center min-h-[60vh]">
        <div className="text-center">
          <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-primary mx-auto" />
          <p className="mt-4 text-muted-foreground">Loading demo...</p>
        </div>
      </div>
    );
  }

  if (error || !data) {
    return (
      <div className="flex items-center justify-center min-h-[60vh]">
        <div className="text-center">
          <p className="text-destructive">Failed to load demo</p>
          <p className="text-sm text-muted-foreground mt-1">
            {error instanceof Error ? error.message : 'Unknown error'}
          </p>
          <Button asChild variant="outline" className="mt-4">
            <Link to="/">Back to demos</Link>
          </Button>
        </div>
      </div>
    );
  }

  const { demo, parsed } = data;

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-4">
          <Button asChild variant="ghost" size="icon">
            <Link to="/">
              <ArrowLeft className="h-4 w-4" />
            </Link>
          </Button>
          <div>
            <h1 className="text-xl font-semibold">{demo.filename}</h1>
            <div className="flex items-center gap-2 mt-1">
              <Badge variant="secondary">
                {getMapDisplayName(parsed.metadata.mapName)}
              </Badge>
              <span className="text-sm text-muted-foreground">
                {parsed.rounds.length} rounds
              </span>
            </div>
          </div>
        </div>

        {/* View options */}
        <div className="flex items-center gap-2">
          <Button
            variant={showNames ? 'secondary' : 'ghost'}
            size="sm"
            onClick={() => setShowNames(!showNames)}
          >
            {showNames ? <Eye className="h-4 w-4 mr-1" /> : <EyeOff className="h-4 w-4 mr-1" />}
            Names
          </Button>
          <Button
            variant={showHealth ? 'secondary' : 'ghost'}
            size="sm"
            onClick={() => setShowHealth(!showHealth)}
          >
            {showHealth ? <Eye className="h-4 w-4 mr-1" /> : <EyeOff className="h-4 w-4 mr-1" />}
            Health
          </Button>
        </div>
      </div>

      {/* Round selector */}
      <RoundSelector
        rounds={parsed.rounds}
        currentRound={replay.state.currentRound}
        onRoundChange={replay.setRound}
      />

      {/* Main content */}
      <div className="grid grid-cols-1 lg:grid-cols-[1fr,320px] gap-6">
        {/* Canvas + Controls */}
        <div className="space-y-4">
          <div className="flex justify-center bg-card rounded-lg border p-4">
            <ReplayCanvas
              mapName={parsed.metadata.mapName}
              tickData={replay.currentTick}
              width={700}
              height={700}
              showNames={showNames}
              showHealth={showHealth}
            />
          </div>

          <ReplayControls
            isPlaying={replay.state.isPlaying}
            progress={replay.progress}
            currentTime={replay.currentTime}
            totalTime={replay.totalTime}
            playbackSpeed={replay.state.playbackSpeed}
            onTogglePlay={replay.togglePlay}
            onSeek={(pct) => {
              const tickIndex = Math.floor((pct / 100) * (replay.totalTicks - 1));
              replay.setTickIndex(tickIndex);
            }}
            onSpeedChange={replay.setPlaybackSpeed}
            onSkipBackward={replay.skipBackward}
            onSkipForward={replay.skipForward}
            onSeekToStart={replay.seekToStart}
            onSeekToEnd={replay.seekToEnd}
          />
        </div>

        {/* Sidebar */}
        <div className="space-y-4">
          <PlayerList tickData={replay.currentTick} />
          <EventFeed
            round={replay.currentRoundData}
            currentTick={replay.currentTick?.tick ?? 0}
          />
        </div>
      </div>
    </div>
  );
}
