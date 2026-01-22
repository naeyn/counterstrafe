import { describe, expect, it, vi } from 'vitest';
import { render, fireEvent } from '@testing-library/react';
import { ReplayControls } from '@/components/replay/ReplayControls';

describe('ReplayControls', () => {
  it('invokes speed change handler', () => {
    const onSpeedChange = vi.fn();

    const { getByText } = render(
      <ReplayControls
        isPlaying={false}
        progress={0}
        currentTime={0}
        totalTime={60}
        playbackSpeed={1}
        onTogglePlay={() => {}}
        onSeek={() => {}}
        onSpeedChange={onSpeedChange}
        onSkipBackward={() => {}}
        onSkipForward={() => {}}
        onSeekToStart={() => {}}
        onSeekToEnd={() => {}}
      />
    );

    fireEvent.click(getByText('2x'));
    expect(onSpeedChange).toHaveBeenCalledWith(2);
  });
});
