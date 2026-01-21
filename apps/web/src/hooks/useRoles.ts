import { useQuery } from '@tanstack/react-query';
import type { RoleAnalysis, ApiResponse } from '@counterstrafe/shared';

const API_BASE = '/api';

async function fetchRoles(demoId: string): Promise<RoleAnalysis> {
  const response = await fetch(`${API_BASE}/demos/${demoId}/roles`);

  if (!response.ok) {
    throw new Error('Failed to fetch roles');
  }

  const data: ApiResponse<RoleAnalysis> = await response.json();

  if (!data.success || !data.data) {
    throw new Error(data.error || 'Failed to fetch roles');
  }

  return data.data;
}

export function useRoles(demoId: string | undefined) {
  return useQuery({
    queryKey: ['roles', demoId],
    queryFn: () => fetchRoles(demoId!),
    enabled: !!demoId,
    staleTime: 5 * 60 * 1000, // 5 minutes
    gcTime: 30 * 60 * 1000, // 30 minutes
  });
}
