import { useQuery } from '@tanstack/react-query';
import type { DemoAnalysis, ApiResponse } from '@counterstrafe/shared';

const API_BASE = 'http://localhost:3001/api';

async function fetchAnalysis(demoId: string): Promise<DemoAnalysis> {
  const response = await fetch(`${API_BASE}/demos/${demoId}/analysis`);

  if (!response.ok) {
    throw new Error('Failed to fetch analysis');
  }

  const data: ApiResponse<DemoAnalysis> = await response.json();

  if (!data.success || !data.data) {
    throw new Error(data.error || 'Failed to fetch analysis');
  }

  return data.data;
}

export function useAnalysis(demoId: string | undefined) {
  return useQuery({
    queryKey: ['analysis', demoId],
    queryFn: () => fetchAnalysis(demoId!),
    enabled: !!demoId,
    staleTime: 5 * 60 * 1000, // 5 minutes
    gcTime: 30 * 60 * 1000, // 30 minutes
  });
}
