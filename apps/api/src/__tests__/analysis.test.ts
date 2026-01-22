import { describe, expect, it } from 'vitest';
import { analyzeDemo } from '../services/analysis.js';
import { createParsedDemoFixture } from './fixtures.js';

describe('analyzeDemo', () => {
  it('computes basic player stats from events', () => {
    const parsed = createParsedDemoFixture();
    const analysis = analyzeDemo(parsed, 'demo-1');

    const ctStats = analysis.playerStats.find((p) => p.steamId === 'steam-ct');
    const tStats = analysis.playerStats.find((p) => p.steamId === 'steam-t');

    expect(analysis.demoId).toBe('demo-1');
    expect(ctStats?.kills).toBe(1);
    expect(ctStats?.headshots).toBe(1);
    expect(tStats?.deaths).toBe(1);
    expect(ctStats?.damageDealt).toBe(45);
  });

  it('summarizes match data with round counts', () => {
    const parsed = createParsedDemoFixture();
    const analysis = analyzeDemo(parsed, 'demo-2');

    expect(analysis.matchSummary.totalRounds).toBe(1);
    expect(analysis.teamStats.ct.roundsWon).toBe(1);
    expect(analysis.teamStats.t.roundsWon).toBe(0);
  });
});
