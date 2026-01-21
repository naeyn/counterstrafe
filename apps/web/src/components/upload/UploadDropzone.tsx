import { useCallback, useState } from 'react';
import { useDropzone } from 'react-dropzone';
import { Upload, File, X, Check, AlertCircle, Loader2 } from 'lucide-react';
import { cn } from '@/lib/utils';
import { uploadDemo } from '@/lib/api';
import { Button } from '@/components/ui/button';

interface UploadFile {
  id: string;
  file: File;
  progress: number;
  status: 'pending' | 'uploading' | 'done' | 'error';
  error?: string;
  demoId?: string;
}

interface UploadDropzoneProps {
  onUploadComplete?: () => void;
}

export function UploadDropzone({ onUploadComplete }: UploadDropzoneProps) {
  const [files, setFiles] = useState<UploadFile[]>([]);

  const onDrop = useCallback(async (acceptedFiles: File[]) => {
    const newFiles: UploadFile[] = acceptedFiles.map((file) => ({
      id: Math.random().toString(36).slice(2),
      file,
      progress: 0,
      status: 'pending',
    }));

    setFiles((prev) => [...prev, ...newFiles]);

    for (const uploadFile of newFiles) {
      setFiles((prev) =>
        prev.map((f) =>
          f.id === uploadFile.id ? { ...f, status: 'uploading' } : f
        )
      );

      try {
        const result = await uploadDemo(uploadFile.file, (progress) => {
          setFiles((prev) =>
            prev.map((f) =>
              f.id === uploadFile.id ? { ...f, progress } : f
            )
          );
        });

        setFiles((prev) =>
          prev.map((f) =>
            f.id === uploadFile.id
              ? { ...f, status: 'done', progress: 100, demoId: result.id }
              : f
          )
        );

        onUploadComplete?.();
      } catch (error) {
        setFiles((prev) =>
          prev.map((f) =>
            f.id === uploadFile.id
              ? {
                  ...f,
                  status: 'error',
                  error: error instanceof Error ? error.message : 'Upload failed',
                }
              : f
          )
        );
      }
    }
  }, [onUploadComplete]);

  const { getRootProps, getInputProps, isDragActive } = useDropzone({
    onDrop,
    accept: { 'application/octet-stream': ['.dem'] },
    multiple: true,
  });

  const removeFile = (id: string) => {
    setFiles((prev) => prev.filter((f) => f.id !== id));
  };

  const clearCompleted = () => {
    setFiles((prev) => prev.filter((f) => f.status !== 'done'));
  };

  return (
    <div className="space-y-6">
      {/* Dropzone */}
      <div
        {...getRootProps()}
        className={cn(
          'relative flex flex-col items-center justify-center rounded-xl border-2 border-dashed p-12 transition-all duration-300 cursor-pointer',
          isDragActive
            ? 'border-primary bg-primary/5'
            : 'border-border hover:border-primary/40 hover:bg-card-hover'
        )}
      >
        <input {...getInputProps()} />

        {/* Icon with glow effect */}
        <div
          className={cn(
            'relative w-16 h-16 rounded-2xl flex items-center justify-center mb-6 transition-all duration-300',
            isDragActive
              ? 'bg-primary/15 border border-primary/30'
              : 'bg-secondary border border-border'
          )}
        >
          <Upload
            className={cn(
              'h-7 w-7 transition-all duration-300',
              isDragActive ? 'text-primary scale-110' : 'text-muted-foreground'
            )}
          />
          {isDragActive && (
            <div className="absolute inset-0 bg-primary/20 rounded-2xl blur-xl animate-pulse-glow" />
          )}
        </div>

        <p className="text-lg font-medium mb-2 text-foreground">
          {isDragActive ? 'Drop demos here' : 'Drag & drop demo files'}
        </p>
        <p className="text-sm text-muted-foreground">
          .dem files up to 500MB
        </p>
      </div>

      {/* File list */}
      {files.length > 0 && (
        <div className="space-y-4">
          <div className="flex items-center justify-between">
            <span className="text-sm text-muted-foreground">
              {files.filter(f => f.status === 'done').length} of {files.length} uploaded
            </span>
            {files.some((f) => f.status === 'done') && (
              <Button
                variant="ghost"
                size="sm"
                onClick={clearCompleted}
                className="text-sm h-8"
              >
                Clear completed
              </Button>
            )}
          </div>

          <div className="space-y-3">
            {files.map((f) => (
              <div
                key={f.id}
                className={cn(
                  'flex items-center gap-4 rounded-xl border bg-card/50 p-4 transition-all duration-300',
                  f.status === 'done' && 'border-green-500/30 bg-green-500/5',
                  f.status === 'error' && 'border-destructive/30 bg-destructive/5'
                )}
              >
                <div className={cn(
                  'w-10 h-10 rounded-lg flex items-center justify-center',
                  f.status === 'done' ? 'bg-green-500/10' :
                  f.status === 'error' ? 'bg-destructive/10' : 'bg-secondary'
                )}>
                  <File className="h-5 w-5 text-muted-foreground" />
                </div>

                <div className="flex-1 min-w-0">
                  <p className="font-medium truncate text-foreground">{f.file.name}</p>
                  {f.status === 'uploading' && (
                    <div className="mt-2 h-1 rounded-full bg-secondary overflow-hidden">
                      <div
                        className="h-full bg-primary transition-all duration-300 ease-out"
                        style={{ width: `${f.progress}%` }}
                      />
                    </div>
                  )}
                  {f.status === 'error' && (
                    <p className="text-sm text-destructive mt-1">{f.error}</p>
                  )}
                </div>

                <div className="flex items-center gap-3">
                  {f.status === 'uploading' && (
                    <Loader2 className="h-5 w-5 text-primary animate-spin" />
                  )}
                  {f.status === 'done' && (
                    <Check className="h-5 w-5 text-green-500" />
                  )}
                  {f.status === 'error' && (
                    <AlertCircle className="h-5 w-5 text-destructive" />
                  )}
                  <button
                    onClick={() => removeFile(f.id)}
                    className="p-2 rounded-lg hover:bg-secondary transition-colors"
                  >
                    <X className="h-4 w-4 text-muted-foreground" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
