import { describe, expect, it } from 'vitest';
import { renderHook, act } from '@testing-library/react';
import { useReplayState } from '@/hooks/useReplayState';
import { createParsedDemoFixture } from './fixtures';

describe('useReplayState', () => {
  it('clamps tick index to valid bounds', () => {
    const parsed = createParsedDemoFixture();
    const { result } = renderHook(() => useReplayState(parsed));

    act(() => {
      result.current.setTickIndex(999);
    });

    expect(result.current.state.currentTickIndex).toBe(0);
  });

  it('toggles follow state and zoom level', () => {
    const parsed = createParsedDemoFixture();
    const { result } = renderHook(() => useReplayState(parsed));

    act(() => {
      result.current.toggleFollowPlayer('steam-ct');
    });

    expect(result.current.state.followedPlayer).toBe('steam-ct');
    expect(result.current.state.zoomLevel).toBe(2);
  });

  it('resets tick and pauses when changing rounds', () => {
    const parsed = createParsedDemoFixture();
    const { result } = renderHook(() => useReplayState(parsed));

    act(() => {
      result.current.play();
      result.current.setRound(1);
    });

    expect(result.current.state.isPlaying).toBe(false);
    expect(result.current.state.currentTickIndex).toBe(0);
  });
});
