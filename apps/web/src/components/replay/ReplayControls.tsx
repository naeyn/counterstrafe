import {
  Play,
  Pause,
  SkipBack,
  SkipForward,
  ChevronsLeft,
  ChevronsRight,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Slider } from '@/components/ui/slider';
import { cn, formatDuration } from '@/lib/utils';

interface ReplayControlsProps {
  isPlaying: boolean;
  progress: number;
  currentTime: number;
  totalTime: number;
  playbackSpeed: number;
  onTogglePlay: () => void;
  onSeek: (progress: number) => void;
  onSpeedChange: (speed: number) => void;
  onSkipBackward: () => void;
  onSkipForward: () => void;
  onSeekToStart: () => void;
  onSeekToEnd: () => void;
}

const SPEED_OPTIONS = [0.25, 0.5, 1, 2, 4];

export function ReplayControls({
  isPlaying,
  progress,
  currentTime,
  totalTime,
  playbackSpeed,
  onTogglePlay,
  onSeek,
  onSpeedChange,
  onSkipBackward,
  onSkipForward,
  onSeekToStart,
  onSeekToEnd,
}: ReplayControlsProps) {
  return (
    <div className="space-y-3 p-4 bg-card rounded-lg border">
      {/* Timeline */}
      <div className="flex items-center gap-3">
        <span className="text-xs text-muted-foreground font-mono w-12">
          {formatDuration(currentTime)}
        </span>
        <Slider
          value={[progress]}
          min={0}
          max={100}
          step={0.1}
          onValueChange={([value]) => onSeek(value)}
          className="flex-1"
        />
        <span className="text-xs text-muted-foreground font-mono w-12 text-right">
          {formatDuration(totalTime)}
        </span>
      </div>

      {/* Controls */}
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-1">
          <Button
            variant="ghost"
            size="icon"
            onClick={onSeekToStart}
            className="h-8 w-8"
          >
            <ChevronsLeft className="h-4 w-4" />
          </Button>
          <Button
            variant="ghost"
            size="icon"
            onClick={onSkipBackward}
            className="h-8 w-8"
          >
            <SkipBack className="h-4 w-4" />
          </Button>
          <Button
            variant="default"
            size="icon"
            onClick={onTogglePlay}
            className="h-10 w-10"
          >
            {isPlaying ? (
              <Pause className="h-5 w-5" />
            ) : (
              <Play className="h-5 w-5 ml-0.5" />
            )}
          </Button>
          <Button
            variant="ghost"
            size="icon"
            onClick={onSkipForward}
            className="h-8 w-8"
          >
            <SkipForward className="h-4 w-4" />
          </Button>
          <Button
            variant="ghost"
            size="icon"
            onClick={onSeekToEnd}
            className="h-8 w-8"
          >
            <ChevronsRight className="h-4 w-4" />
          </Button>
        </div>

        {/* Speed selector */}
        <div className="flex items-center gap-1">
          {SPEED_OPTIONS.map((speed) => (
            <Button
              key={speed}
              variant={playbackSpeed === speed ? 'secondary' : 'ghost'}
              size="sm"
              onClick={() => onSpeedChange(speed)}
              className={cn(
                'h-7 px-2 text-xs',
                playbackSpeed === speed && 'bg-primary text-primary-foreground'
              )}
            >
              {speed}x
            </Button>
          ))}
        </div>
      </div>
    </div>
  );
}
