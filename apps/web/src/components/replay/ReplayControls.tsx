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
    <div className="max-w-[700px] mx-auto space-y-5">
      {/* Timeline */}
      <div className="flex items-center gap-4">
        <span className="text-sm text-muted-foreground font-mono w-14 tabular-nums">
          {formatDuration(currentTime)}
        </span>
        <div className="flex-1">
          <Slider
            value={[progress]}
            min={0}
            max={100}
            step={0.1}
            onValueChange={([value]) => onSeek(value)}
          />
        </div>
        <span className="text-sm text-muted-foreground font-mono w-14 text-right tabular-nums">
          {formatDuration(totalTime)}
        </span>
      </div>

      {/* Controls */}
      <div className="flex items-center justify-center gap-3">
        {/* Playback controls */}
        <div className="flex items-center gap-1 bg-secondary rounded-xl p-1.5">
          <Button
            variant="ghost"
            size="icon"
            onClick={onSeekToStart}
            className="h-9 w-9 text-muted-foreground hover:text-foreground"
          >
            <ChevronsLeft className="h-4 w-4" />
          </Button>
          <Button
            variant="ghost"
            size="icon"
            onClick={onSkipBackward}
            className="h-9 w-9 text-muted-foreground hover:text-foreground"
          >
            <SkipBack className="h-4 w-4" />
          </Button>
          <Button
            variant="default"
            size="icon"
            onClick={onTogglePlay}
            className="h-12 w-12 rounded-full mx-1"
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
            className="h-9 w-9 text-muted-foreground hover:text-foreground"
          >
            <SkipForward className="h-4 w-4" />
          </Button>
          <Button
            variant="ghost"
            size="icon"
            onClick={onSeekToEnd}
            className="h-9 w-9 text-muted-foreground hover:text-foreground"
          >
            <ChevronsRight className="h-4 w-4" />
          </Button>
        </div>

        {/* Speed selector */}
        <div className="flex items-center bg-secondary rounded-xl p-1.5">
          {SPEED_OPTIONS.map((speed) => (
            <button
              key={speed}
              onClick={() => onSpeedChange(speed)}
              className={cn(
                'h-9 px-3 text-sm font-medium rounded-lg transition-all duration-200',
                playbackSpeed === speed
                  ? 'bg-primary text-primary-foreground'
                  : 'text-muted-foreground hover:text-foreground hover:bg-card'
              )}
            >
              {speed}x
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}
