import { useQuery } from '@tanstack/react-query';
import type { MidRoundAnalysis, ApiResponse } from '@counterstrafe/shared';

const API_BASE = '/api';

async function fetchDecisions(demoId: string): Promise<MidRoundAnalysis> {
  const response = await fetch(`${API_BASE}/demos/${demoId}/decisions`);

  if (!response.ok) {
    throw new Error('Failed to fetch decisions');
  }

  const data: ApiResponse<MidRoundAnalysis> = await response.json();

  if (!data.success || !data.data) {
    throw new Error(data.error || 'Failed to fetch decisions');
  }

  return data.data;
}

export function useDecisions(demoId: string | undefined) {
  return useQuery({
    queryKey: ['decisions', demoId],
    queryFn: () => fetchDecisions(demoId!),
    enabled: !!demoId,
    staleTime: 5 * 60 * 1000, // 5 minutes
    gcTime: 30 * 60 * 1000, // 30 minutes
  });
}
