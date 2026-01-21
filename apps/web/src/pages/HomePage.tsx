import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { getDemos, deleteDemo, reparseDemo } from '@/lib/api';
import { UploadDropzone } from '@/components/upload/UploadDropzone';
import { DemoList } from '@/components/upload/DemoList';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';

export function HomePage() {
  const queryClient = useQueryClient();

  const { data, isLoading, error } = useQuery({
    queryKey: ['demos'],
    queryFn: getDemos,
    refetchInterval: 5000, // Poll for status updates
  });

  const deleteMutation = useMutation({
    mutationFn: deleteDemo,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['demos'] });
    },
  });

  const reparseMutation = useMutation({
    mutationFn: reparseDemo,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['demos'] });
    },
  });

  const handleUploadComplete = () => {
    queryClient.invalidateQueries({ queryKey: ['demos'] });
  };

  return (
    <div className="space-y-8">
      <div>
        <h1 className="text-3xl font-bold tracking-tight">Demo Library</h1>
        <p className="text-muted-foreground mt-1">
          Upload and analyze your CS2 demo files
        </p>
      </div>

      <Card>
        <CardHeader>
          <CardTitle className="text-lg">Upload Demo</CardTitle>
        </CardHeader>
        <CardContent>
          <UploadDropzone onUploadComplete={handleUploadComplete} />
        </CardContent>
      </Card>

      <div>
        <h2 className="text-xl font-semibold mb-4">Your Demos</h2>
        {isLoading ? (
          <div className="text-center py-12 text-muted-foreground">
            Loading demos...
          </div>
        ) : error ? (
          <div className="text-center py-12 text-destructive">
            Failed to load demos. Is the API server running?
          </div>
        ) : (
          <DemoList
            demos={data?.demos || []}
            onDelete={(id) => deleteMutation.mutate(id)}
            onReparse={(id) => reparseMutation.mutate(id)}
          />
        )}
      </div>
    </div>
  );
}
