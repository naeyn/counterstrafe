import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import type {
  CreateReviewFlagInput,
  UpdateReviewFlagInput,
  CreateReviewReplyInput,
} from '@counterstrafe/shared';
import {
  getReviewFlags,
  createReviewFlag,
  updateReviewFlag,
  deleteReviewFlag,
  createReviewReply,
} from '@/lib/api';

export function useReviewFlags(demoId: string | undefined) {
  return useQuery({
    queryKey: ['reviewFlags', demoId],
    queryFn: () => getReviewFlags(demoId!),
    enabled: !!demoId,
    staleTime: 30 * 1000, // 30 seconds - reviews change more frequently
    gcTime: 5 * 60 * 1000, // 5 minutes
  });
}

export function useCreateReviewFlag(demoId: string) {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (input: CreateReviewFlagInput) => createReviewFlag(demoId, input),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['reviewFlags', demoId] });
    },
  });
}

export function useUpdateReviewFlag(demoId: string) {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({ flagId, input }: { flagId: string; input: UpdateReviewFlagInput }) =>
      updateReviewFlag(flagId, input),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['reviewFlags', demoId] });
    },
  });
}

export function useDeleteReviewFlag(demoId: string) {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (flagId: string) => deleteReviewFlag(flagId),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['reviewFlags', demoId] });
    },
  });
}

export function useCreateReviewReply(demoId: string) {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({ flagId, input }: { flagId: string; input: CreateReviewReplyInput }) =>
      createReviewReply(flagId, input),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['reviewFlags', demoId] });
    },
  });
}
