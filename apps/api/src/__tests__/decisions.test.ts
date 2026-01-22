import { describe, expect, it } from 'vitest';
import { analyzeMidRoundDecisions } from '../services/decisions.js';
import { createParsedDemoFixture } from './fixtures.js';

describe('analyzeMidRoundDecisions', () => {
  it('builds decision analysis with summary', () => {
    const parsed = createParsedDemoFixture();
    const decisions = analyzeMidRoundDecisions(parsed, 'demo-5');

    expect(decisions.demoId).toBe('demo-5');
    expect(decisions.rounds).toHaveLength(1);
    expect(decisions.summary).toBeDefined();
    expect(decisions.summary.totalInflectionPoints).toBeGreaterThanOrEqual(0);
    expect(decisions.summary.totalDecisionCards).toBeGreaterThanOrEqual(0);
  });

  it('detects inflection points in rounds with events', () => {
    const parsed = createParsedDemoFixture();
    const decisions = analyzeMidRoundDecisions(parsed, 'demo-6');

    // With kill and hurt events in fixture, should detect first_contact and first_kill
    const roundData = decisions.rounds[0];
    expect(roundData.inflectionPoints.length).toBeGreaterThan(0);

    const types = roundData.inflectionPoints.map((p) => p.type);
    expect(types).toContain('first_contact');
  });

  it('includes team decision quality in summary', () => {
    const parsed = createParsedDemoFixture();
    const decisions = analyzeMidRoundDecisions(parsed, 'demo-7');

    expect(decisions.summary.teamDecisionQuality).toBeDefined();
    expect(decisions.summary.teamDecisionQuality.CT).toBeDefined();
    expect(decisions.summary.teamDecisionQuality.T).toBeDefined();
  });
});
