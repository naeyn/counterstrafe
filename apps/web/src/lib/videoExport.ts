/**
 * Video Export Utility
 *
 * Uses the MediaRecorder API to capture canvas playback and export to video.
 * Note: Browser-based export has quality limitations. For production quality,
 * server-side FFmpeg processing would be better.
 */

export interface ExportOptions {
  canvas: HTMLCanvasElement;
  filename?: string;
  mimeType?: string;
  videoBitsPerSecond?: number;
  onProgress?: (progress: number) => void;
  onComplete?: (blob: Blob) => void;
  onError?: (error: Error) => void;
}

export interface ExportController {
  start: () => void;
  stop: () => void;
  pause: () => void;
  resume: () => void;
  isRecording: boolean;
}

export function createVideoExporter(options: ExportOptions): ExportController {
  const {
    canvas,
    filename = 'replay-export',
    mimeType = getSupportedMimeType(),
    videoBitsPerSecond = 5000000, // 5 Mbps
    onProgress,
    onComplete,
    onError,
  } = options;

  let mediaRecorder: MediaRecorder | null = null;
  let recordedChunks: Blob[] = [];
  let isRecording = false;
  let startTime = 0;

  function start() {
    try {
      // Get stream from canvas
      const stream = canvas.captureStream(30); // 30 FPS

      // Create MediaRecorder
      mediaRecorder = new MediaRecorder(stream, {
        mimeType,
        videoBitsPerSecond,
      });

      recordedChunks = [];
      startTime = Date.now();
      isRecording = true;

      mediaRecorder.ondataavailable = (event) => {
        if (event.data.size > 0) {
          recordedChunks.push(event.data);
        }
      };

      mediaRecorder.onstop = () => {
        isRecording = false;
        const blob = new Blob(recordedChunks, { type: mimeType });
        onComplete?.(blob);

        // Auto-download
        downloadBlob(blob, `${filename}.${getExtension(mimeType)}`);
      };

      mediaRecorder.onerror = (event) => {
        isRecording = false;
        onError?.(new Error(`Recording error: ${event}`));
      };

      // Start recording with 1 second chunks
      mediaRecorder.start(1000);

      // Update progress periodically
      const progressInterval = setInterval(() => {
        if (!isRecording) {
          clearInterval(progressInterval);
          return;
        }
        const elapsed = (Date.now() - startTime) / 1000;
        onProgress?.(elapsed);
      }, 100);
    } catch (error) {
      onError?.(error instanceof Error ? error : new Error(String(error)));
    }
  }

  function stop() {
    if (mediaRecorder && mediaRecorder.state !== 'inactive') {
      mediaRecorder.stop();
    }
    isRecording = false;
  }

  function pause() {
    if (mediaRecorder && mediaRecorder.state === 'recording') {
      mediaRecorder.pause();
    }
  }

  function resume() {
    if (mediaRecorder && mediaRecorder.state === 'paused') {
      mediaRecorder.resume();
    }
  }

  return {
    start,
    stop,
    pause,
    resume,
    get isRecording() {
      return isRecording;
    },
  };
}

/**
 * Get the best supported video mime type
 */
function getSupportedMimeType(): string {
  const types = [
    'video/webm;codecs=vp9',
    'video/webm;codecs=vp8',
    'video/webm',
    'video/mp4',
  ];

  for (const type of types) {
    if (MediaRecorder.isTypeSupported(type)) {
      return type;
    }
  }

  return 'video/webm';
}

/**
 * Get file extension from mime type
 */
function getExtension(mimeType: string): string {
  if (mimeType.includes('mp4')) return 'mp4';
  return 'webm';
}

/**
 * Download a blob as a file
 */
function downloadBlob(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

/**
 * Check if video recording is supported
 */
export function isVideoExportSupported(): boolean {
  return typeof MediaRecorder !== 'undefined' && typeof HTMLCanvasElement.prototype.captureStream !== 'undefined';
}

/**
 * Export a single frame as PNG
 */
export function exportFrameAsPng(canvas: HTMLCanvasElement, filename = 'frame'): void {
  const dataUrl = canvas.toDataURL('image/png');
  const a = document.createElement('a');
  a.href = dataUrl;
  a.download = `${filename}.png`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
}
