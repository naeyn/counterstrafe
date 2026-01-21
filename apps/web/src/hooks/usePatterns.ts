import { useQuery } from '@tanstack/react-query';
import type { PatternLibrary, ApiResponse } from '@counterstrafe/shared';

const API_BASE = '/api';

async function fetchPatterns(demoId: string): Promise<PatternLibrary> {
  const response = await fetch(`${API_BASE}/demos/${demoId}/patterns`);

  if (!response.ok) {
    throw new Error('Failed to fetch patterns');
  }

  const data: ApiResponse<PatternLibrary> = await response.json();

  if (!data.success || !data.data) {
    throw new Error(data.error || 'Failed to fetch patterns');
  }

  return data.data;
}

export function usePatterns(demoId: string | undefined) {
  return useQuery({
    queryKey: ['patterns', demoId],
    queryFn: () => fetchPatterns(demoId!),
    enabled: !!demoId,
    staleTime: 5 * 60 * 1000, // 5 minutes
    gcTime: 30 * 60 * 1000, // 30 minutes
  });
}
