/**
 * Unit tests for the BeepTestEngine state machine.
 *
 * Tests:
 *   - Stage progression
 *   - Countdown timing calculations
 *   - Warning / failure state logic
 *   - Pause / resume behaviour
 */

import { describe, it, expect, vi, beforeEach } from 'vitest';
import { BeepTestEngine } from '../engine/testEngine';
import type { EngineCallbacks, TestResult } from '../engine/types';
import { getStageByLevel } from '../data/beepTestStages';

// ─── Test helpers ─────────────────────────────────────────────────────────────

function makeCallbacks(overrides: Partial<EngineCallbacks> = {}): EngineCallbacks {
  return {
    onShuttleBeep: vi.fn(),
    onCountdownTick: vi.fn(),
    onLevelUp: vi.fn(),
    onWarning: vi.fn(),
    onTestFinished: vi.fn(),
    onCountdownBeep: vi.fn(),
    ...overrides,
  };
}

/** Fast-forward engine past the pre-test countdown */
function skipCountdown(engine: BeepTestEngine): number {
  const startMs = 1000;
  engine.dispatch({ type: 'START' });
  // Tick past the 5-second pre-test countdown
  engine.dispatch({ type: 'TICK', nowMs: startMs });
  engine.dispatch({ type: 'TICK', nowMs: startMs + 5001 });
  return startMs + 5001;
}

/** Tick engine through N complete shuttle intervals from a given time */
function completeShuttles(
  engine: BeepTestEngine,
  count: number,
  currentMs: number
): number {
  const level = engine.getState().position.level;
  const stage = getStageByLevel(level)!;
  const intervalMs = stage.intervalSeconds * 1000;

  for (let i = 0; i < count; i++) {
    currentMs += intervalMs + 10;
    engine.dispatch({ type: 'TICK', nowMs: currentMs });
  }
  return currentMs;
}

// ─── Tests ────────────────────────────────────────────────────────────────────

describe('BeepTestEngine', () => {
  let callbacks: EngineCallbacks;
  let engine: BeepTestEngine;

  beforeEach(() => {
    callbacks = makeCallbacks();
    engine = new BeepTestEngine(callbacks, 'Test Runner');
  });

  // ── Initial state ──────────────────────────────────────────────────────────

  describe('initial state', () => {
    it('starts in IDLE phase', () => {
      expect(engine.getState().phase).toBe('IDLE');
    });

    it('starts at level 1 shuttle 1', () => {
      const { position } = engine.getState();
      expect(position.level).toBe(1);
      expect(position.shuttle).toBe(1);
      expect(position.totalShuttles).toBe(0);
    });

    it('starts with no warnings', () => {
      expect(engine.getState().warningState).toBe('NONE');
    });
  });

  // ── START / countdown ──────────────────────────────────────────────────────

  describe('START event', () => {
    it('transitions to COUNTDOWN phase', () => {
      engine.dispatch({ type: 'START' });
      expect(engine.getState().phase).toBe('COUNTDOWN');
    });

    it('does nothing if already running', () => {
      skipCountdown(engine);
      engine.dispatch({ type: 'START' }); // should be ignored
      expect(engine.getState().phase).toBe('RUNNING');
    });

    it('transitions to RUNNING after 5-second countdown', () => {
      skipCountdown(engine);
      expect(engine.getState().phase).toBe('RUNNING');
      expect(engine.getState().position.level).toBe(1);
    });

    it('fires onCountdownTick during pre-test countdown', () => {
      const startMs = 1000;
      engine.dispatch({ type: 'START' });
      engine.dispatch({ type: 'TICK', nowMs: startMs });
      engine.dispatch({ type: 'TICK', nowMs: startMs + 1100 });
      engine.dispatch({ type: 'TICK', nowMs: startMs + 2100 });
      // Should have called onCountdownTick at least twice
      expect((callbacks.onCountdownTick as ReturnType<typeof vi.fn>).mock.calls.length).toBeGreaterThan(0);
    });
  });

  // ── Stage progression ──────────────────────────────────────────────────────

  describe('stage progression', () => {
    it('increments shuttle number after each interval', () => {
      let t = skipCountdown(engine);
      const stage1 = getStageByLevel(1)!;
      t += stage1.intervalSeconds * 1000 + 10;
      engine.dispatch({ type: 'TICK', nowMs: t });

      expect(engine.getState().position.shuttle).toBe(2);
      expect(engine.getState().position.totalShuttles).toBe(1);
    });

    it('advances to level 2 after all level-1 shuttles', () => {
      const stage1 = getStageByLevel(1)!;
      let t = skipCountdown(engine);

      // Complete all shuttles in level 1
      t = completeShuttles(engine, stage1.shuttles, t);

      expect(engine.getState().position.level).toBe(2);
      expect(engine.getState().position.shuttle).toBe(1);
    });

    it('fires onLevelUp callback when advancing to next level', () => {
      let t = skipCountdown(engine);
      completeShuttles(engine, getStageByLevel(1)!.shuttles, t);

      expect((callbacks.onLevelUp as ReturnType<typeof vi.fn>).mock.calls.length).toBeGreaterThan(0);
    });

    it('fires onShuttleBeep on each shuttle boundary', () => {
      const t = skipCountdown(engine);
      completeShuttles(engine, 3, t);

      // Should have fired for each shuttle advanced
      expect((callbacks.onShuttleBeep as ReturnType<typeof vi.fn>).mock.calls.length).toBeGreaterThanOrEqual(3);
    });

    it('uses level 2 interval seconds after advancing', () => {
      const stage1 = getStageByLevel(1)!;
      const stage2 = getStageByLevel(2)!;
      let t = skipCountdown(engine);
      completeShuttles(engine, stage1.shuttles, t);

      // msRemaining should be close to stage2 interval (allow 200ms for accumulated overshoot)
      const ms = engine.getState().msRemaining;
      const expected = stage2.intervalSeconds * 1000;
      expect(ms).toBeGreaterThan(expected - 200);
      expect(ms).toBeLessThanOrEqual(expected);
    });
  });

  // ── Pause / resume ─────────────────────────────────────────────────────────

  describe('pause / resume', () => {
    it('transitions to PAUSED', () => {
      skipCountdown(engine);
      engine.dispatch({ type: 'PAUSE' });
      expect(engine.getState().phase).toBe('PAUSED');
    });

    it('does not advance time while paused', () => {
      const t = skipCountdown(engine);
      const msBefore = engine.getState().msRemaining;

      engine.dispatch({ type: 'PAUSE' });
      // Tick a lot — should not change msRemaining
      engine.dispatch({ type: 'TICK', nowMs: t + 5000 });
      engine.dispatch({ type: 'TICK', nowMs: t + 10000 });

      // msRemaining should be unchanged
      expect(engine.getState().msRemaining).toBe(msBefore);
    });

    it('resumes from PAUSED state', () => {
      skipCountdown(engine);
      engine.dispatch({ type: 'PAUSE' });
      engine.dispatch({ type: 'RESUME' });
      expect(engine.getState().phase).toBe('RUNNING');
    });

    it('ignores PAUSE when not RUNNING', () => {
      expect(engine.getState().phase).toBe('IDLE');
      engine.dispatch({ type: 'PAUSE' });
      expect(engine.getState().phase).toBe('IDLE');
    });

    it('ignores RESUME when not PAUSED', () => {
      skipCountdown(engine);
      engine.dispatch({ type: 'RESUME' }); // should be no-op
      expect(engine.getState().phase).toBe('RUNNING');
    });
  });

  // ── Warning / failure logic ────────────────────────────────────────────────

  describe('warning / failure state', () => {
    it('transitions to WARNING_1 on MARK_WARNING', () => {
      skipCountdown(engine);
      engine.dispatch({ type: 'MARK_WARNING' });
      expect(engine.getState().warningState).toBe('WARNING_1');
    });

    it('increments warningCount on MARK_WARNING', () => {
      skipCountdown(engine);
      engine.dispatch({ type: 'MARK_WARNING' });
      expect(engine.getState().warningCount).toBe(1);
    });

    it('fires onWarning callback on MARK_WARNING', () => {
      skipCountdown(engine);
      engine.dispatch({ type: 'MARK_WARNING' });
      expect(callbacks.onWarning).toHaveBeenCalledTimes(1);
    });

    it('MARK_WARNING ignored if already warned', () => {
      skipCountdown(engine);
      engine.dispatch({ type: 'MARK_WARNING' });
      engine.dispatch({ type: 'MARK_WARNING' }); // should be no-op
      expect(engine.getState().warningCount).toBe(1); // not 2
    });

    it('MARK_MISS on clean run triggers WARNING_1', () => {
      skipCountdown(engine);
      engine.dispatch({ type: 'MARK_MISS' });
      expect(engine.getState().warningState).toBe('WARNING_1');
    });

    it('MARK_MISS after warning triggers FAILED and ends test', () => {
      skipCountdown(engine);
      engine.dispatch({ type: 'MARK_WARNING' });
      engine.dispatch({ type: 'MARK_MISS' });
      expect(engine.getState().warningState).toBe('FAILED');
      expect(engine.getState().phase).toBe('FINISHED');
    });

    it('fires onTestFinished with correct failure count on double miss', () => {
      skipCountdown(engine);
      engine.dispatch({ type: 'MARK_MISS' }); // first miss → warning
      engine.dispatch({ type: 'MARK_MISS' }); // second miss → fail
      const finishedCalls = (callbacks.onTestFinished as ReturnType<typeof vi.fn>).mock.calls;
      expect(finishedCalls.length).toBe(1);
      const result: TestResult = finishedCalls[0][0];
      expect(result.failures).toBe(1);
      expect(result.warnings).toBe(1);
    });

    it('warning catchup counter decrements each shuttle', () => {
      let t = skipCountdown(engine);
      const stage1 = getStageByLevel(1)!;
      engine.dispatch({ type: 'MARK_WARNING' });
      const initialCatchup = engine.getState().warningCatchupBeepsLeft;

      // Complete one shuttle via timer
      t += stage1.intervalSeconds * 1000 + 10;
      engine.dispatch({ type: 'TICK', nowMs: t });

      expect(engine.getState().warningCatchupBeepsLeft).toBe(initialCatchup - 1);
    });

    it('warning clears after catchup grace period (no miss)', () => {
      // NSW rule: completing the catchup shuttles without another miss clears the warning
      let t = skipCountdown(engine);
      const stage1 = getStageByLevel(1)!;
      engine.dispatch({ type: 'MARK_WARNING' });
      const catchupBeeps = engine.getState().warningCatchupBeepsLeft;

      // Complete the grace window shuttles without calling MARK_MISS
      for (let i = 0; i < catchupBeeps; i++) {
        t += stage1.intervalSeconds * 1000 + 1;
        engine.dispatch({ type: 'TICK', nowMs: t });
      }

      // Warning should be cleared — test still running
      expect(engine.getState().warningState).toBe('NONE');
      expect(engine.getState().phase).toBe('RUNNING');
    });

    it('warning also clears on level-up', () => {
      // If the warning hasn't cleared via normal catchup, level-up also resets it
      const stage1 = getStageByLevel(1)!;
      let t = skipCountdown(engine);

      // Complete a few shuttles first so we have room before end of level
      // Then mark warning with only 1 shuttle left in level
      t = completeShuttles(engine, stage1.shuttles - 1, t);
      engine.dispatch({ type: 'MARK_WARNING' });
      expect(engine.getState().warningState).toBe('WARNING_1');

      // Completing the final shuttle triggers level-up → warning clears
      t += getStageByLevel(1)!.intervalSeconds * 1000 + 1;
      engine.dispatch({ type: 'TICK', nowMs: t });

      expect(engine.getState().warningState).toBe('NONE');
      expect(engine.getState().position.level).toBe(2);
    });
  });

  // ── RESTART ────────────────────────────────────────────────────────────────

  describe('RESTART', () => {
    it('resets to initial state', () => {
      skipCountdown(engine);
      engine.dispatch({ type: 'MARK_WARNING' });
      engine.dispatch({ type: 'RESTART' });

      const state = engine.getState();
      expect(state.phase).toBe('IDLE');
      expect(state.position.level).toBe(1);
      expect(state.position.shuttle).toBe(1);
      expect(state.warningState).toBe('NONE');
      expect(state.warningCount).toBe(0);
    });
  });

  // ── END_TEST ───────────────────────────────────────────────────────────────

  describe('END_TEST', () => {
    it('transitions to FINISHED and calls onTestFinished', () => {
      skipCountdown(engine);
      engine.dispatch({ type: 'END_TEST' });
      expect(engine.getState().phase).toBe('FINISHED');
      expect(callbacks.onTestFinished).toHaveBeenCalledTimes(1);
    });

    it('includes participant name in result', () => {
      skipCountdown(engine);
      engine.dispatch({ type: 'END_TEST' });
      const result: TestResult = (callbacks.onTestFinished as ReturnType<typeof vi.fn>).mock.calls[0][0];
      expect(result.participantName).toBe('Test Runner');
    });
  });

  // ── Interval progress ──────────────────────────────────────────────────────

  describe('getCurrentIntervalProgress', () => {
    it('returns 0 at start of interval', () => {
      skipCountdown(engine);
      // Right after countdown ends, progress should be near 0
      expect(engine.getCurrentIntervalProgress()).toBeCloseTo(0, 1);
    });

    it('returns value between 0 and 1', () => {
      const stage1 = getStageByLevel(1)!;
      let t = skipCountdown(engine);
      t += stage1.intervalSeconds * 500; // halfway
      engine.dispatch({ type: 'TICK', nowMs: t });
      const p = engine.getCurrentIntervalProgress();
      expect(p).toBeGreaterThanOrEqual(0);
      expect(p).toBeLessThanOrEqual(1);
    });
  });
});
