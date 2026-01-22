import { describe, expect, it, vi } from 'vitest';
import { render, fireEvent } from '@testing-library/react';
import { RoundSelector } from '@/components/replay/RoundSelector';
import type { ParsedRound } from '@counterstrafe/shared';

function createRound(
  roundNumber: number,
  winner: 'CT' | 'T',
  ctScore: number,
  tScore: number,
  winReason: string = 'elimination'
): ParsedRound {
  return {
    roundNumber,
    startTick: (roundNumber - 1) * 6400,
    endTick: roundNumber * 6400,
    freezeTimeEndTick: (roundNumber - 1) * 6400 + 640,
    winner,
    winReason,
    ctScore,
    tScore,
    ticks: [],
    events: [],
  };
}

describe('RoundSelector', () => {
  it('renders null when rounds array is empty', () => {
    const { container } = render(
      <RoundSelector
        rounds={[]}
        currentRound={1}
        onRoundChange={() => {}}
      />
    );
    expect(container.firstChild).toBeNull();
  });

  it('displays final score from last round', () => {
    const rounds = [
      createRound(1, 'CT', 1, 0),
      createRound(2, 'T', 1, 1),
      createRound(3, 'CT', 2, 1),
    ];

    const { container } = render(
      <RoundSelector
        rounds={rounds}
        currentRound={1}
        onRoundChange={() => {}}
      />
    );

    // Final score is in the score boxes (text-2xl elements)
    const scoreElements = container.querySelectorAll('.text-2xl');
    const scores = Array.from(scoreElements).map(el => el.textContent);
    expect(scores).toContain('2'); // CT score
    expect(scores).toContain('1'); // T score
  });

  it('displays current round number prominently', () => {
    const rounds = [
      createRound(1, 'CT', 1, 0),
      createRound(2, 'T', 1, 1),
      createRound(3, 'CT', 2, 1),
    ];

    const { container } = render(
      <RoundSelector
        rounds={rounds}
        currentRound={2}
        onRoundChange={() => {}}
      />
    );

    // The current round should be displayed in a large format
    const roundDisplay = container.querySelector('.text-3xl');
    expect(roundDisplay).toHaveTextContent('2');
  });

  it('calls onRoundChange when round pill is clicked', () => {
    const onRoundChange = vi.fn();
    const rounds = [
      createRound(1, 'CT', 1, 0),
      createRound(2, 'T', 1, 1),
    ];

    const { getAllByRole } = render(
      <RoundSelector
        rounds={rounds}
        currentRound={1}
        onRoundChange={onRoundChange}
      />
    );

    const buttons = getAllByRole('button');
    // Find the button for round 2
    const round2Button = buttons.find(btn => btn.textContent === '2');
    fireEvent.click(round2Button!);

    expect(onRoundChange).toHaveBeenCalledWith(2);
  });

  it('shows win reason for current round', () => {
    const rounds = [
      createRound(1, 'CT', 1, 0, 'bomb_defused'),
    ];

    const { getByText } = render(
      <RoundSelector
        rounds={rounds}
        currentRound={1}
        onRoundChange={() => {}}
      />
    );

    expect(getByText('defused')).toBeInTheDocument();
  });

  it('formats different win reasons correctly', () => {
    const testCases: [string, string][] = [
      ['elimination', 'eliminated'],
      ['bomb_exploded', 'exploded'],
      ['time_ran_out', 'time'],
      ['target_saved', 'saved'],
    ];

    for (const [reason, expected] of testCases) {
      const rounds = [createRound(1, 'CT', 1, 0, reason)];

      const { getByText, unmount } = render(
        <RoundSelector
          rounds={rounds}
          currentRound={1}
          onRoundChange={() => {}}
        />
      );

      expect(getByText(expected)).toBeInTheDocument();
      unmount();
    }
  });

  it('renders a button for each round', () => {
    const rounds = [
      createRound(1, 'CT', 1, 0),
      createRound(2, 'T', 1, 1),
      createRound(3, 'CT', 2, 1),
      createRound(4, 'CT', 3, 1),
      createRound(5, 'T', 3, 2),
    ];

    const { getAllByRole } = render(
      <RoundSelector
        rounds={rounds}
        currentRound={1}
        onRoundChange={() => {}}
      />
    );

    // Should have one button per round
    const roundButtons = getAllByRole('button').filter(btn =>
      ['1', '2', '3', '4', '5'].includes(btn.textContent || '')
    );
    expect(roundButtons).toHaveLength(5);
  });

  it('highlights current round button', () => {
    const rounds = [
      createRound(1, 'CT', 1, 0),
      createRound(2, 'T', 1, 1),
    ];

    const { getAllByRole } = render(
      <RoundSelector
        rounds={rounds}
        currentRound={2}
        onRoundChange={() => {}}
      />
    );

    const buttons = getAllByRole('button');
    const round2Button = buttons.find(btn => btn.textContent === '2');

    // Active button should have ring styling
    expect(round2Button?.className).toContain('ring-2');
  });

  it('shows team labels', () => {
    const rounds = [createRound(1, 'CT', 1, 0)];

    const { getAllByText, getByText } = render(
      <RoundSelector
        rounds={rounds}
        currentRound={1}
        onRoundChange={() => {}}
      />
    );

    // CT appears multiple times (in score area and win reason), so use getAllByText
    expect(getAllByText('CT').length).toBeGreaterThan(0);
    expect(getByText('T')).toBeInTheDocument();
    expect(getByText('Counter-Terrorists')).toBeInTheDocument();
    expect(getByText('Terrorists')).toBeInTheDocument();
  });
});
