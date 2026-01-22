import { describe, expect, it } from 'vitest';
import { render, fireEvent } from '@testing-library/react';
import { EventFeed } from '@/components/replay/EventFeed';
import type { ParsedRound, GameEvent, KillEvent, BombEvent } from '@counterstrafe/shared';

function createRoundWithEvents(events: GameEvent[]): ParsedRound {
  return {
    roundNumber: 1,
    startTick: 0,
    endTick: 6400,
    freezeTimeEndTick: 0,
    winner: 'CT',
    winReason: 'elimination',
    ctScore: 1,
    tScore: 0,
    ticks: [],
    events,
  };
}

function createKillEvent(
  tick: number,
  attackerName: string,
  victimName: string,
  options: Partial<KillEvent> = {}
): GameEvent {
  return {
    tick,
    type: 'kill',
    data: {
      type: 'kill',
      attacker: `steam-${attackerName.toLowerCase()}`,
      attackerName,
      victim: `steam-${victimName.toLowerCase()}`,
      victimName,
      weapon: options.weapon ?? 'ak47',
      headshot: options.headshot ?? false,
      penetrated: options.penetrated ?? false,
      attackerBlind: options.attackerBlind ?? false,
      noScope: options.noScope ?? false,
      throughSmoke: options.throughSmoke ?? false,
      position: { x: 0, y: 0, z: 0 },
    },
  };
}

function createBombPlantedEvent(tick: number, site: 'A' | 'B'): GameEvent {
  return {
    tick,
    type: 'bomb_planted',
    data: {
      type: 'bomb_planted',
      player: 'steam-t1',
      playerName: 'T Player',
      site,
    } as BombEvent,
  };
}

describe('EventFeed', () => {
  it('renders null when no round is provided', () => {
    const { container } = render(<EventFeed round={undefined} currentTick={0} />);
    expect(container.firstChild).toBeNull();
  });

  it('shows "No events yet" when no events before current tick', () => {
    const round = createRoundWithEvents([createKillEvent(1000, 'Player1', 'Player2')]);
    const { getByText } = render(<EventFeed round={round} currentTick={0} />);
    expect(getByText('No events yet')).toBeInTheDocument();
  });

  it('displays kill events that occurred before current tick', () => {
    const round = createRoundWithEvents([
      createKillEvent(100, 'Player1', 'Player2'),
    ]);

    const { getByText } = render(<EventFeed round={round} currentTick={500} />);

    expect(getByText('Player1')).toBeInTheDocument();
    expect(getByText('Player2')).toBeInTheDocument();
  });

  it('shows headshot indicator for headshot kills', () => {
    const round = createRoundWithEvents([
      createKillEvent(100, 'Sniper', 'Target', { headshot: true }),
    ]);

    const { getByText } = render(<EventFeed round={round} currentTick={500} />);

    expect(getByText('HS')).toBeInTheDocument();
  });

  it('shows wallbang indicator for penetration kills', () => {
    const round = createRoundWithEvents([
      createKillEvent(100, 'Sniper', 'Target', { penetrated: true }),
    ]);

    const { getByText } = render(<EventFeed round={round} currentTick={500} />);

    expect(getByText('WB')).toBeInTheDocument();
  });

  it('shows no-scope indicator', () => {
    const round = createRoundWithEvents([
      createKillEvent(100, 'AWPer', 'Target', { noScope: true, weapon: 'awp' }),
    ]);

    const { getByText } = render(<EventFeed round={round} currentTick={500} />);

    expect(getByText('NS')).toBeInTheDocument();
  });

  it('shows smoke kill indicator', () => {
    const round = createRoundWithEvents([
      createKillEvent(100, 'Player1', 'Target', { throughSmoke: true }),
    ]);

    const { getByText } = render(<EventFeed round={round} currentTick={500} />);

    expect(getByText('SM')).toBeInTheDocument();
  });

  it('shows blind kill indicator', () => {
    const round = createRoundWithEvents([
      createKillEvent(100, 'Player1', 'Target', { attackerBlind: true }),
    ]);

    const { getByText } = render(<EventFeed round={round} currentTick={500} />);

    expect(getByText('BL')).toBeInTheDocument();
  });

  it('marks first kill as first blood', () => {
    const round = createRoundWithEvents([
      createKillEvent(100, 'FirstKiller', 'FirstVictim'),
      createKillEvent(200, 'SecondKiller', 'SecondVictim'),
    ]);

    const { getByText } = render(<EventFeed round={round} currentTick={500} />);

    expect(getByText('FB')).toBeInTheDocument();
  });

  it('displays bomb plant events', () => {
    const round = createRoundWithEvents([createBombPlantedEvent(100, 'A')]);

    const { getByText } = render(<EventFeed round={round} currentTick={500} />);

    expect(getByText(/Bomb planted/)).toBeInTheDocument();
    expect(getByText('A')).toBeInTheDocument();
  });

  it('toggles between simple and detailed mode', () => {
    const round = createRoundWithEvents([createKillEvent(100, 'P1', 'P2')]);

    const { getByText, getByTitle } = render(
      <EventFeed round={round} currentTick={500} />
    );

    // Initially in simple mode
    expect(getByText('Simple')).toBeInTheDocument();

    // Click to toggle to detailed mode
    fireEvent.click(getByTitle('Switch to detailed view'));

    expect(getByText('Detailed')).toBeInTheDocument();

    // Click to toggle back to simple mode
    fireEvent.click(getByTitle('Switch to simple view'));

    expect(getByText('Simple')).toBeInTheDocument();
  });

  it('does not show events after current tick', () => {
    const round = createRoundWithEvents([
      createKillEvent(100, 'Past', 'Victim1'),
      createKillEvent(1000, 'Future', 'Victim2'),
    ]);

    const { getByText, queryByText } = render(
      <EventFeed round={round} currentTick={500} />
    );

    expect(getByText('Past')).toBeInTheDocument();
    expect(queryByText('Future')).not.toBeInTheDocument();
  });

  it('displays weapon name in kill events', () => {
    const round = createRoundWithEvents([
      createKillEvent(100, 'Player1', 'Player2', { weapon: 'awp' }),
    ]);

    const { getByText } = render(<EventFeed round={round} currentTick={500} />);

    expect(getByText('awp')).toBeInTheDocument();
  });
});
