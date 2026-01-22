import { describe, expect, it } from 'vitest';
import { detectPatterns } from '../services/patterns.js';
import { createParsedDemoFixture } from './fixtures.js';

describe('detectPatterns', () => {
  it('returns unclassified patterns when zone data is missing', () => {
    const parsed = createParsedDemoFixture();
    const patterns = detectPatterns(parsed, 'demo-3');

    expect(patterns.patterns).toHaveLength(1);
    expect(patterns.patterns[0].archetype).toBe('unclassified');
    expect(patterns.summary.unclassifiedRounds).toBe(1);
  });
});
