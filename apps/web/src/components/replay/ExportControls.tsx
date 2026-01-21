import { useState, useCallback, useRef, useEffect } from 'react';
import { Video, Camera, Square, Download, AlertCircle } from 'lucide-react';
import { Button } from '@/components/ui/button';
import {
  createVideoExporter,
  isVideoExportSupported,
  exportFrameAsPng,
  type ExportController,
} from '@/lib/videoExport';
import { cn } from '@/lib/utils';

interface ExportControlsProps {
  canvasRef: React.RefObject<HTMLCanvasElement>;
  demoFilename?: string;
  currentRound?: number;
  className?: string;
}

export function ExportControls({
  canvasRef,
  demoFilename = 'replay',
  currentRound,
  className,
}: ExportControlsProps) {
  const [isRecording, setIsRecording] = useState(false);
  const [recordingTime, setRecordingTime] = useState(0);
  const [error, setError] = useState<string | null>(null);
  const exporterRef = useRef<ExportController | null>(null);
  const isSupported = isVideoExportSupported();

  // Cleanup on unmount
  useEffect(() => {
    return () => {
      if (exporterRef.current?.isRecording) {
        exporterRef.current.stop();
      }
    };
  }, []);

  const handleStartRecording = useCallback(() => {
    if (!canvasRef.current) {
      setError('Canvas not available');
      return;
    }

    setError(null);
    setRecordingTime(0);

    const filename = currentRound
      ? `${demoFilename}-round${currentRound}`
      : demoFilename;

    exporterRef.current = createVideoExporter({
      canvas: canvasRef.current,
      filename,
      onProgress: (time) => setRecordingTime(time),
      onComplete: () => {
        setIsRecording(false);
        setRecordingTime(0);
      },
      onError: (err) => {
        setError(err.message);
        setIsRecording(false);
      },
    });

    exporterRef.current.start();
    setIsRecording(true);
  }, [canvasRef, demoFilename, currentRound]);

  const handleStopRecording = useCallback(() => {
    exporterRef.current?.stop();
    setIsRecording(false);
  }, []);

  const handleScreenshot = useCallback(() => {
    if (!canvasRef.current) {
      setError('Canvas not available');
      return;
    }

    const filename = currentRound
      ? `${demoFilename}-round${currentRound}-frame`
      : `${demoFilename}-frame`;

    exportFrameAsPng(canvasRef.current, filename);
  }, [canvasRef, demoFilename, currentRound]);

  const formatTime = (seconds: number): string => {
    const mins = Math.floor(seconds / 60);
    const secs = Math.floor(seconds % 60);
    return `${mins}:${secs.toString().padStart(2, '0')}`;
  };

  if (!isSupported) {
    return (
      <div className={cn('flex items-center gap-2 text-xs text-muted-foreground', className)}>
        <AlertCircle className="w-4 h-4" />
        <span>Video export not supported in this browser</span>
      </div>
    );
  }

  return (
    <div className={cn('flex items-center gap-2', className)}>
      {error && (
        <div className="flex items-center gap-1 text-xs text-red-400">
          <AlertCircle className="w-4 h-4" />
          <span>{error}</span>
        </div>
      )}

      {isRecording ? (
        <>
          <div className="flex items-center gap-2 px-3 py-1.5 bg-red-500/20 border border-red-500/30 rounded-lg">
            <div className="w-2 h-2 bg-red-500 rounded-full animate-pulse" />
            <span className="text-sm font-mono text-red-400">
              {formatTime(recordingTime)}
            </span>
          </div>
          <Button
            variant="destructive"
            size="sm"
            onClick={handleStopRecording}
            className="gap-2"
          >
            <Square className="w-4 h-4" />
            Stop
          </Button>
        </>
      ) : (
        <>
          <Button
            variant="outline"
            size="sm"
            onClick={handleStartRecording}
            className="gap-2"
            title="Start recording video"
          >
            <Video className="w-4 h-4" />
            Record
          </Button>
          <Button
            variant="ghost"
            size="sm"
            onClick={handleScreenshot}
            title="Take screenshot"
          >
            <Camera className="w-4 h-4" />
          </Button>
        </>
      )}
    </div>
  );
}

/**
 * Simplified export button for use in compact spaces
 */
interface ExportButtonProps {
  canvasRef: React.RefObject<HTMLCanvasElement>;
  filename?: string;
}

export function ExportButton({ canvasRef, filename = 'replay-frame' }: ExportButtonProps) {
  const handleExport = useCallback(() => {
    if (canvasRef.current) {
      exportFrameAsPng(canvasRef.current, filename);
    }
  }, [canvasRef, filename]);

  return (
    <Button variant="ghost" size="icon" onClick={handleExport} title="Export frame as PNG">
      <Download className="w-4 h-4" />
    </Button>
  );
}
