import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { FolderOpen, Plus } from 'lucide-react';
import { getDemos, deleteDemo, reparseDemo } from '@/lib/api';
import { UploadDropzone } from '@/components/upload/UploadDropzone';
import { DemoList } from '@/components/upload/DemoList';
import { Button } from '@/components/ui/button';
import { useState } from 'react';
import { cn } from '@/lib/utils';

export function DemoLibrary() {
  const [showUpload, setShowUpload] = useState(false);
  const queryClient = useQueryClient();

  const { data, isLoading, error } = useQuery({
    queryKey: ['demos'],
    queryFn: getDemos,
    refetchInterval: 5000,
  });

  const deleteMutation = useMutation({
    mutationFn: deleteDemo,
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['demos'] }),
  });

  const [reparsingId, setReparsingId] = useState<string | null>(null);

  const reparseMutation = useMutation({
    mutationFn: reparseDemo,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['demos'] });
      // Clear after a short delay to let the query update
      setTimeout(() => setReparsingId(null), 500);
    },
    onError: () => setReparsingId(null),
  });

  const handleReparse = (id: string) => {
    setReparsingId(id);
    reparseMutation.mutate(id);
  };

  const handleUploadComplete = () => {
    queryClient.invalidateQueries({ queryKey: ['demos'] });
  };

  const demos = data?.demos || [];
  const hasNoDemos = !isLoading && !error && demos.length === 0;

  return (
    <div className="min-h-[80vh]">
      <div className="container py-20">
        {/* Page Header - Editorial style */}
        <div className="flex flex-col sm:flex-row sm:items-end sm:justify-between gap-6 mb-16">
          <div>
            <p className="text-micro uppercase tracking-widest text-primary font-medium mb-3">
              Library
            </p>
            <h1 className="text-5xl font-bold tracking-tight text-foreground">Your Demos</h1>
            <p className="text-muted-foreground mt-3 text-lg">
              {demos.length > 0
                ? `${demos.length} demo${demos.length === 1 ? '' : 's'} in your library`
                : 'Upload CS2 demo files to get started'}
            </p>
          </div>

          <Button
            onClick={() => setShowUpload(!showUpload)}
            variant={showUpload ? 'secondary' : 'default'}
            size="lg"
            className="h-12 px-6"
          >
            {showUpload ? (
              <>Hide Upload</>
            ) : (
              <>
                <Plus className="h-5 w-5" />
                Upload Demo
              </>
            )}
          </Button>
        </div>

        {/* Upload Zone - Collapsible with smooth animation */}
        <div
          className={cn(
            'overflow-hidden transition-all duration-500 ease-out',
            showUpload || hasNoDemos
              ? 'max-h-[500px] opacity-100 mb-16'
              : 'max-h-0 opacity-0'
          )}
        >
          <div className="card-premium p-8">
            <UploadDropzone onUploadComplete={handleUploadComplete} />
          </div>
        </div>

        {/* Content States */}
        {isLoading ? (
          <LoadingState />
        ) : error ? (
          <ErrorState />
        ) : (
          <DemoList
            demos={demos}
            onDelete={(id) => deleteMutation.mutate(id)}
            onReparse={handleReparse}
            reparsingId={reparsingId}
          />
        )}
      </div>
    </div>
  );
}

function LoadingState() {
  return (
    <div className="flex flex-col items-center justify-center py-32 text-muted-foreground">
      <div className="relative w-10 h-10 mb-6">
        <div className="absolute inset-0 border-2 border-primary/30 rounded-full" />
        <div className="absolute inset-0 border-2 border-primary border-t-transparent rounded-full animate-spin" />
      </div>
      <p className="font-medium">Loading demos...</p>
    </div>
  );
}

function ErrorState() {
  return (
    <div className="flex flex-col items-center justify-center py-32 text-center">
      <div className="w-16 h-16 rounded-2xl bg-destructive/10 border border-destructive/20 flex items-center justify-center mb-6">
        <FolderOpen className="h-7 w-7 text-destructive" />
      </div>
      <h3 className="text-xl font-semibold mb-2 text-foreground">Failed to load demos</h3>
      <p className="text-muted-foreground max-w-sm">
        Make sure the API server is running on port 3001
      </p>
    </div>
  );
}
