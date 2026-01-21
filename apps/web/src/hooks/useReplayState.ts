import { useState, useCallback, useRef, useEffect } from 'react';
import type { ParsedDemo, ParsedRound, TickData } from '@counterstrafe/shared';

export interface ReplayState {
  isPlaying: boolean;
  currentRound: number;
  currentTickIndex: number;
  playbackSpeed: number;
  followedPlayer: string | null; // steamId of followed player
  zoomLevel: number; // 1.0 = normal, 2.0+ = zoomed in
}

export function useReplayState(parsedDemo: ParsedDemo | null) {
  const [state, setState] = useState<ReplayState>({
    isPlaying: false,
    currentRound: 1,
    currentTickIndex: 0,
    playbackSpeed: 1,
    followedPlayer: null,
    zoomLevel: 1.0,
  });

  const animationFrameRef = useRef<number>();
  const lastTimeRef = useRef<number | null>(null);

  const currentRoundData: ParsedRound | undefined =
    parsedDemo?.rounds[state.currentRound - 1];

  const currentTick: TickData | undefined =
    currentRoundData?.ticks[state.currentTickIndex];

  const nextTick: TickData | undefined =
    currentRoundData?.ticks[state.currentTickIndex + 1];

  const totalTicks = currentRoundData?.ticks.length ?? 0;

  // Playback loop
  useEffect(() => {
    if (!state.isPlaying || !currentRoundData) {
      return;
    }

    const targetInterval = 1000 / 8 / state.playbackSpeed; // 8 ticks per second base
    lastTimeRef.current = null;

    const animate = (time: number) => {
      if (lastTimeRef.current === null) {
        lastTimeRef.current = time;
      }

      const elapsed = time - lastTimeRef.current;
      const ticksToAdvance = Math.floor(elapsed / targetInterval);

      if (ticksToAdvance > 0) {
        lastTimeRef.current = time - (elapsed % targetInterval);

        setState((prev) => {
          const nextTickIndex = prev.currentTickIndex + ticksToAdvance;

          if (nextTickIndex >= totalTicks) {
            // Round ended
            return { ...prev, currentTickIndex: Math.max(0, totalTicks - 1), isPlaying: false };
          }

          return { ...prev, currentTickIndex: nextTickIndex };
        });
      }

      animationFrameRef.current = requestAnimationFrame(animate);
    };

    animationFrameRef.current = requestAnimationFrame(animate);

    return () => {
      if (animationFrameRef.current) {
        cancelAnimationFrame(animationFrameRef.current);
      }
    };
  }, [state.isPlaying, state.playbackSpeed, currentRoundData, totalTicks]);

  const play = useCallback(() => {
    setState((prev) => ({ ...prev, isPlaying: true }));
  }, []);

  const pause = useCallback(() => {
    setState((prev) => ({ ...prev, isPlaying: false }));
  }, []);

  const togglePlay = useCallback(() => {
    setState((prev) => ({ ...prev, isPlaying: !prev.isPlaying }));
  }, []);

  const setRound = useCallback((round: number) => {
    setState((prev) => ({
      ...prev,
      currentRound: round,
      currentTickIndex: 0,
      isPlaying: false,
    }));
  }, []);

  const setTickIndex = useCallback((index: number) => {
    setState((prev) => ({
      ...prev,
      currentTickIndex: Math.max(0, Math.min(index, totalTicks - 1)),
    }));
  }, [totalTicks]);

  const setPlaybackSpeed = useCallback((speed: number) => {
    setState((prev) => ({ ...prev, playbackSpeed: speed }));
  }, []);

  const seekToStart = useCallback(() => {
    setState((prev) => ({ ...prev, currentTickIndex: 0 }));
  }, []);

  const seekToEnd = useCallback(() => {
    setState((prev) => ({ ...prev, currentTickIndex: totalTicks - 1 }));
  }, [totalTicks]);

  const skipForward = useCallback(() => {
    setState((prev) => ({
      ...prev,
      currentTickIndex: Math.min(prev.currentTickIndex + 16, totalTicks - 1),
    }));
  }, [totalTicks]);

  const skipBackward = useCallback(() => {
    setState((prev) => ({
      ...prev,
      currentTickIndex: Math.max(prev.currentTickIndex - 16, 0),
    }));
  }, []);

  const setFollowedPlayer = useCallback((steamId: string | null) => {
    setState((prev) => ({
      ...prev,
      followedPlayer: steamId,
      // Auto-zoom when following a player
      zoomLevel: steamId ? 2.0 : 1.0,
    }));
  }, []);

  const toggleFollowPlayer = useCallback((steamId: string) => {
    setState((prev) => ({
      ...prev,
      followedPlayer: prev.followedPlayer === steamId ? null : steamId,
      zoomLevel: prev.followedPlayer === steamId ? 1.0 : 2.0,
    }));
  }, []);

  const setZoomLevel = useCallback((zoom: number) => {
    setState((prev) => ({
      ...prev,
      zoomLevel: Math.max(1.0, Math.min(4.0, zoom)),
    }));
  }, []);

  // Get progress as percentage
  const progress = totalTicks > 0 ? (state.currentTickIndex / (totalTicks - 1)) * 100 : 0;

  // Get current time in round (seconds)
  const currentTime = currentTick
    ? (currentTick.tick - (currentRoundData?.startTick ?? 0)) / 64
    : 0;

  const totalTime = currentRoundData
    ? (currentRoundData.endTick - currentRoundData.startTick) / 64
    : 0;

  return {
    state,
    currentRoundData,
    currentTick,
    nextTick,
    totalTicks,
    progress,
    currentTime,
    totalTime,
    play,
    pause,
    togglePlay,
    setRound,
    setTickIndex,
    setPlaybackSpeed,
    seekToStart,
    seekToEnd,
    skipForward,
    skipBackward,
    setFollowedPlayer,
    toggleFollowPlayer,
    setZoomLevel,
  };
}
