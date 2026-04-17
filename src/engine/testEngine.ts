/**
 * BEEP TEST ENGINE
 * ================
 * High-precision state machine for the 20m beep test.
 *
 * Timing approach:
 *   - Uses Date.now() timestamps, NOT cumulative setInterval drift.
 *   - tick() is called on a high-frequency rAF/setInterval loop
 *     (see useTestEngine hook) but the engine itself only cares
 *     about real elapsed wall-clock time.
 *   - Tab visibility changes (background tab throttling) are handled
 *     by the consumer hooking into Page Visibility API and pausing.
 *
 * How to read timing values:
 *   All stage timings live in src/data/beepTestStages.ts.
 *   The engine reads intervalSeconds from there and converts to ms.
 *
 * NSW Warning / Failure logic:
 *   - MARK_WARNING: operator taps "Warning" when runner misses line
 *   - warningCatchupBeepsLeft starts at 2 (runner has 2 beeps to catch up)
 *   - Each shuttle completion in WARNING_1 decrements the counter
 *   - MARK_MISS: operator taps "Miss" for a second consecutive failure
 *   - After FAILED, the test ends
 */

import {
  STAGES_WITH_CUMULATIVE,
  getStageByLevel,
  COUNTDOWN_START_SECONDS,
} from '../data/beepTestStages';
import type {
  TimerState,
  EngineEvent,
  EngineCallbacks,
  WarningState,
  TestPosition,
  TestResult,
} from './types';

// ─── Constants ────────────────────────────────────────────────────────────────

/** Milliseconds for the pre-test "3, 2, 1, Go" countdown */
const PRE_TEST_COUNTDOWN_MS = 5000;

/** Number of catchup beeps allowed after a warning */
const WARNING_CATCHUP_BEEPS = 2;

// ─── Initial state ────────────────────────────────────────────────────────────

export function createInitialState(): TimerState {
  const firstStage = STAGES_WITH_CUMULATIVE[0];
  return {
    phase: 'IDLE',
    position: { level: 1, shuttle: 1, totalShuttles: 0 },
    warningState: 'NONE',
    msRemaining: firstStage.intervalSeconds * 1000,
    elapsedMs: 0,
    isCountingDown: false,
    countdownSeconds: 5,
    warningCatchupBeepsLeft: WARNING_CATCHUP_BEEPS,
    warningCount: 0,
    failureCount: 0,
    shuttleManuallyCompleted: false,
  };
}

// ─── Engine class ─────────────────────────────────────────────────────────────

export class BeepTestEngine {
  private state: TimerState;
  private callbacks: EngineCallbacks;
  private participantName: string;

  /** Wall-clock ms when we last processed a tick (for delta computation) */
  private lastTickMs: number | null = null;

  /** Wall-clock ms when the pre-test countdown started */
  private countdownStartMs: number | null = null;

  constructor(callbacks: EngineCallbacks, participantName = '') {
    this.state = createInitialState();
    this.callbacks = callbacks;
    this.participantName = participantName;
  }

  // ─── Public API ─────────────────────────────────────────────────────────────

  getState(): Readonly<TimerState> {
    return this.state;
  }

  setParticipantName(name: string) {
    this.participantName = name;
  }

  dispatch(event: EngineEvent) {
    switch (event.type) {
      case 'START':
        this.handleStart();
        break;
      case 'PAUSE':
        this.handlePause();
        break;
      case 'RESUME':
        this.handleResume(event as { type: 'RESUME' });
        break;
      case 'RESTART':
        this.handleRestart();
        break;
      case 'MARK_WARNING':
        this.handleMarkWarning();
        break;
      case 'MARK_MISS':
        this.handleMarkMiss();
        break;
      case 'COMPLETE_SHUTTLE':
        this.handleCompleteShuttle();
        break;
      case 'END_TEST':
        this.handleEndTest();
        break;
      case 'TICK':
        this.handleTick(event.nowMs);
        break;
    }
  }

  // ─── Event handlers ─────────────────────────────────────────────────────────

  private handleStart() {
    if (this.state.phase !== 'IDLE') return;
    // countdownStartMs is intentionally left null here.
    // tickCountdown() will initialise it from the first TICK's nowMs,
    // so test code can control the clock via injected timestamps.
    this.countdownStartMs = null;
    this.lastTickMs = null;
    this.state = {
      ...this.state,
      phase: 'COUNTDOWN',
      isCountingDown: true,
      countdownSeconds: 5,
    };
  }

  private handlePause() {
    if (this.state.phase !== 'RUNNING') return;
    this.lastTickMs = null;
    this.state = { ...this.state, phase: 'PAUSED' };
  }

  private handleResume(_event: { type: 'RESUME' }) {
    if (this.state.phase !== 'PAUSED') return;
    this.lastTickMs = Date.now();
    this.state = { ...this.state, phase: 'RUNNING' };
  }

  private handleRestart() {
    this.lastTickMs = null;
    this.countdownStartMs = null;
    this.state = createInitialState();
  }

  private handleMarkWarning() {
    if (this.state.phase !== 'RUNNING') return;
    if (this.state.warningState !== 'NONE') return; // Already warned

    this.state = {
      ...this.state,
      warningState: 'WARNING_1',
      warningCatchupBeepsLeft: WARNING_CATCHUP_BEEPS,
      warningCount: this.state.warningCount + 1,
    };
    this.callbacks.onWarning();
  }

  private handleMarkMiss() {
    if (this.state.phase !== 'RUNNING') return;

    if (this.state.warningState === 'NONE') {
      // First miss → warning
      this.state = {
        ...this.state,
        warningState: 'WARNING_1',
        warningCatchupBeepsLeft: WARNING_CATCHUP_BEEPS,
        warningCount: this.state.warningCount + 1,
      };
      this.callbacks.onWarning();
    } else {
      // Second consecutive failure → test over
      this.state = {
        ...this.state,
        warningState: 'FAILED',
        failureCount: this.state.failureCount + 1,
      };
      this.finishTest();
    }
  }

  private handleCompleteShuttle() {
    if (this.state.phase !== 'RUNNING') return;
    // Advance to next shuttle immediately (operator-driven)
    this.advanceShuttle(false);
  }

  private handleEndTest() {
    if (this.state.phase === 'IDLE' || this.state.phase === 'FINISHED') return;
    this.finishTest();
  }

  // ─── Main tick ──────────────────────────────────────────────────────────────

  private handleTick(nowMs: number) {
    if (this.state.phase === 'COUNTDOWN') {
      this.tickCountdown(nowMs);
      return;
    }

    if (this.state.phase !== 'RUNNING') return;

    const lastMs = this.lastTickMs ?? nowMs;
    const deltaMs = nowMs - lastMs;
    this.lastTickMs = nowMs;

    const newElapsedMs = this.state.elapsedMs + deltaMs;
    let newMsRemaining = this.state.msRemaining - deltaMs;

    // Fire countdown speech beeps (e.g. "3, 2, 1")
    this.checkCountdownBeeps(this.state.msRemaining, newMsRemaining);

    if (newMsRemaining <= 0) {
      // Shuttle boundary reached — fire beep and advance
      const overflow = -newMsRemaining;
      this.state = {
        ...this.state,
        elapsedMs: newElapsedMs,
        msRemaining: 0,
      };
      this.advanceShuttle(true, overflow);
    } else {
      this.state = {
        ...this.state,
        elapsedMs: newElapsedMs,
        msRemaining: newMsRemaining,
      };
    }
  }

  // ─── Countdown before test ──────────────────────────────────────────────────

  private tickCountdown(nowMs: number) {
    if (!this.countdownStartMs) {
      this.countdownStartMs = nowMs;
    }
    const elapsed = nowMs - this.countdownStartMs;
    const secondsLeft = Math.ceil((PRE_TEST_COUNTDOWN_MS - elapsed) / 1000);

    if (elapsed >= PRE_TEST_COUNTDOWN_MS) {
      // Countdown finished — start the actual test
      this.lastTickMs = nowMs;
      const firstStage = STAGES_WITH_CUMULATIVE[0];
      this.state = {
        ...this.state,
        phase: 'RUNNING',
        isCountingDown: false,
        countdownSeconds: 0,
        msRemaining: firstStage.intervalSeconds * 1000,
      };
      // Fire the initial "go" beep
      this.callbacks.onShuttleBeep(this.state.position, false);
    } else {
      const prev = this.state.countdownSeconds;
      if (secondsLeft !== prev && secondsLeft > 0) {
        this.callbacks.onCountdownTick(secondsLeft);
      }
      this.state = { ...this.state, countdownSeconds: secondsLeft };
    }
  }

  // ─── Shuttle advancement ────────────────────────────────────────────────────

  /**
   * Advance to the next shuttle.
   * @param isTimerDriven  true if called from timer expiry; false if manual
   * @param overflowMs     time already elapsed into the new interval (timer overshoot)
   */
  private advanceShuttle(isTimerDriven: boolean, overflowMs = 0) {
    const { position, warningState, warningCatchupBeepsLeft } = this.state;
    const currentStage = getStageByLevel(position.level);

    if (!currentStage) {
      this.finishTest();
      return;
    }

    // Resolve warning state on shuttle completion.
    //
    // NSW rule: after a warning, the runner has 2 beeps to "catch up"
    // (i.e. reach the line before the beep). If they complete 2 shuttles
    // without another explicit miss → warning CLEARED. The test ends only
    // if the operator taps MARK_MISS while in WARNING_1 (handled in
    // handleMarkMiss). Simply completing a shuttle in the catchup window
    // counts as a successful rep, decrementing the grace counter.
    let newWarningState: WarningState = warningState;
    let newCatchupBeeps = warningCatchupBeepsLeft;

    if (warningState === 'WARNING_1') {
      newCatchupBeeps -= 1;
      if (newCatchupBeeps <= 0) {
        // Runner survived the 2-beep grace window without another miss
        // → warning cleared, continue normally
        newWarningState = 'NONE';
        newCatchupBeeps = WARNING_CATCHUP_BEEPS;
      }
    }

    // Check if this was the last shuttle in the current level
    const isLastShuttleInLevel = position.shuttle >= currentStage.shuttles;

    let newLevel = position.level;
    let newShuttle = position.shuttle;
    let nextIntervalMs: number;
    let isLevelUp = false;

    if (isLastShuttleInLevel) {
      // Advance to next level
      newLevel = position.level + 1;
      newShuttle = 1;
      isLevelUp = true;

      const nextStage = getStageByLevel(newLevel);
      if (!nextStage) {
        // Test complete — all levels done
        this.state = { ...this.state, position: { ...position, totalShuttles: position.totalShuttles + 1 } };
        this.finishTest();
        return;
      }
      nextIntervalMs = nextStage.intervalSeconds * 1000;

      // Fire level-up callback
      this.callbacks.onLevelUp(newLevel);

      // Clear warning on level up (fresh start)
      newWarningState = 'NONE';
      newCatchupBeeps = WARNING_CATCHUP_BEEPS;
    } else {
      newShuttle = position.shuttle + 1;
      nextIntervalMs = currentStage.intervalSeconds * 1000;
    }

    const newTotalShuttles = position.totalShuttles + 1;
    const newPosition: TestPosition = {
      level: newLevel,
      shuttle: newShuttle,
      totalShuttles: newTotalShuttles,
    };

    this.state = {
      ...this.state,
      position: newPosition,
      warningState: newWarningState,
      warningCatchupBeepsLeft: newCatchupBeeps,
      msRemaining: Math.max(nextIntervalMs - overflowMs, 100),
      shuttleManuallyCompleted: !isTimerDriven,
    };

    // Fire the shuttle beep
    this.callbacks.onShuttleBeep(newPosition, isLevelUp);
  }

  // ─── Pre-shuttle countdown speech ──────────────────────────────────────────

  /**
   * Check if we should fire countdown speech beeps ("3, 2, 1").
   * Fires when msRemaining crosses a whole-second threshold.
   */
  private checkCountdownBeeps(prevMs: number, newMs: number) {
    const stage = getStageByLevel(this.state.position.level);
    if (!stage) return;

    const countdownThresholdMs = COUNTDOWN_START_SECONDS * 1000;

    for (let n = 3; n >= 1; n--) {
      const thresholdMs = n * 1000;
      if (
        thresholdMs <= countdownThresholdMs &&
        prevMs > thresholdMs &&
        newMs <= thresholdMs
      ) {
        this.callbacks.onCountdownBeep(n);
      }
    }
  }

  // ─── Finish ─────────────────────────────────────────────────────────────────

  private finishTest() {
    const result: TestResult = {
      participantName: this.participantName,
      finalLevel: this.state.position.level,
      finalShuttle: Math.max(this.state.position.shuttle - 1, 1),
      totalShuttlesCompleted: this.state.position.totalShuttles,
      elapsedSeconds: this.state.elapsedMs / 1000,
      warnings: this.state.warningCount,
      failures: this.state.failureCount,
      completedAt: new Date(),
    };

    this.state = {
      ...this.state,
      phase: 'FINISHED',
    };

    this.callbacks.onTestFinished(result);
  }

  // ─── Helper ─────────────────────────────────────────────────────────────────

  /** Get progress within current interval (0–1) */
  getCurrentIntervalProgress(): number {
    const stage = getStageByLevel(this.state.position.level);
    if (!stage) return 0;
    const totalMs = stage.intervalSeconds * 1000;
    return Math.max(0, Math.min(1, 1 - this.state.msRemaining / totalMs));
  }
}
