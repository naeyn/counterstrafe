import { describe, expect, it } from 'vitest';
import { analyzeRoles } from '../services/roles.js';
import { createParsedDemoFixture } from './fixtures.js';

describe('analyzeRoles', () => {
  it('returns role analysis for each round', () => {
    const parsed = createParsedDemoFixture();
    const roles = analyzeRoles(parsed, 'demo-4');

    expect(roles.roundRoles).toHaveLength(1);
    expect(roles.playerRoleSummary.length).toBeGreaterThan(0);
    expect(roles.teamAnalysis.ct).toBeDefined();
    expect(roles.teamAnalysis.t).toBeDefined();
  });
});
