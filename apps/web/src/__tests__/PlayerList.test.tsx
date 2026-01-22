import { describe, expect, it } from 'vitest';
import { render } from '@testing-library/react';
import { PlayerList } from '@/components/replay/PlayerList';
import { createTickFixture } from './fixtures';

describe('PlayerList', () => {
  it('renders team headers and players', () => {
    const { getByText } = render(<PlayerList tickData={createTickFixture()} />);

    expect(getByText('Counter-Terrorists')).toBeInTheDocument();
    expect(getByText('Terrorists')).toBeInTheDocument();
    expect(getByText('CT Player')).toBeInTheDocument();
    expect(getByText('T Player')).toBeInTheDocument();
  });

  it('shows empty state without tick data', () => {
    const { getByText } = render(<PlayerList tickData={undefined} />);
    expect(getByText('No player data')).toBeInTheDocument();
  });
});
