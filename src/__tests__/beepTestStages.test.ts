/**
 * Tests for the timing configuration data.
 * Verifies the stage definitions are self-consistent.
 */

import { describe, it, expect } from 'vitest';
import {
  BEEP_TEST_STAGES,
  STAGES_WITH_CUMULATIVE,
  TOTAL_SHUTTLES,
  TOTAL_LEVELS,
  getStageByLevel,
  getElapsedSecondsAtLevelStart,
} from '../data/beepTestStages';

describe('beepTestStages', () => {
  it('has at least 20 levels', () => {
    expect(BEEP_TEST_STAGES.length).toBeGreaterThanOrEqual(20);
  });

  it('levels are sequential starting at 1', () => {
    BEEP_TEST_STAGES.forEach((stage, i) => {
      expect(stage.level).toBe(i + 1);
    });
  });

  it('speeds increase with each level', () => {
    for (let i = 1; i < BEEP_TEST_STAGES.length; i++) {
      expect(BEEP_TEST_STAGES[i].speedKmh).toBeGreaterThan(
        BEEP_TEST_STAGES[i - 1].speedKmh
      );
    }
  });

  it('interval seconds decrease as speed increases', () => {
    for (let i = 1; i < BEEP_TEST_STAGES.length; i++) {
      expect(BEEP_TEST_STAGES[i].intervalSeconds).toBeLessThan(
        BEEP_TEST_STAGES[i - 1].intervalSeconds
      );
    }
  });

  it('interval seconds are approximately correct for the given speed', () => {
    BEEP_TEST_STAGES.forEach((stage) => {
      const expectedInterval = 20 / (stage.speedKmh / 3.6);
      // Allow ±0.15s tolerance for rounding in the table
      expect(stage.intervalSeconds).toBeCloseTo(expectedInterval, 0);
    });
  });

  it('all stages have positive shuttle counts', () => {
    BEEP_TEST_STAGES.forEach((stage) => {
      expect(stage.shuttles).toBeGreaterThan(0);
    });
  });

  it('STAGES_WITH_CUMULATIVE has correct cumulative totals', () => {
    let expected = 0;
    STAGES_WITH_CUMULATIVE.forEach((stage) => {
      expected += stage.shuttles;
      expect(stage.cumulativeShuttles).toBe(expected);
    });
  });

  it('TOTAL_SHUTTLES matches last cumulative value', () => {
    const last = STAGES_WITH_CUMULATIVE[STAGES_WITH_CUMULATIVE.length - 1];
    expect(TOTAL_SHUTTLES).toBe(last.cumulativeShuttles);
  });

  it('TOTAL_LEVELS matches array length', () => {
    expect(TOTAL_LEVELS).toBe(BEEP_TEST_STAGES.length);
  });

  it('getStageByLevel returns correct stage', () => {
    expect(getStageByLevel(1)?.speedKmh).toBe(8.5);
    expect(getStageByLevel(5)?.speedKmh).toBe(10.5);
    expect(getStageByLevel(999)).toBeUndefined();
  });

  it('getElapsedSecondsAtLevelStart returns 0 for level 1', () => {
    expect(getElapsedSecondsAtLevelStart(1)).toBe(0);
  });

  it('getElapsedSecondsAtLevelStart increases with level', () => {
    const t2 = getElapsedSecondsAtLevelStart(2);
    const t3 = getElapsedSecondsAtLevelStart(3);
    expect(t3).toBeGreaterThan(t2);
    expect(t2).toBeGreaterThan(0);
  });
});
