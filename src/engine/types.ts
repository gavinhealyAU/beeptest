/**
 * Core types for the Beep Test state machine.
 *
 * State machine states:
 *   IDLE → RUNNING → PAUSED → RUNNING → FINISHED
 *                          ↘ FINISHED (end test)
 *
 * Warning / failure tracking per NSW rules:
 *   - First miss at shuttle boundary → WARNING state
 *   - Runner must catch up within next 2 beeps (intervals)
 *   - A second consecutive failure after warning → test OVER
 *   - Completing a shuttle successfully clears the warning
 */

export type TestPhase =
  | 'IDLE'       // Not started
  | 'COUNTDOWN'  // 5-second countdown before test
  | 'RUNNING'    // Active test
  | 'PAUSED'     // Paused mid-test
  | 'FINISHED';  // Test ended

export type WarningState =
  | 'NONE'         // No active warning
  | 'WARNING_1'    // First miss — runner has 2 beeps to catch up
  | 'FAILED';      // Second consecutive miss — test over

export interface TestPosition {
  level: number;       // Current level (1-indexed)
  shuttle: number;     // Current shuttle within level (1-indexed)
  totalShuttles: number; // Total shuttles completed so far
}

export interface TestResult {
  participantName: string;
  finalLevel: number;
  finalShuttle: number;
  totalShuttlesCompleted: number;
  elapsedSeconds: number;
  warnings: number;
  failures: number;
  completedAt: Date;
}

export interface TimerState {
  phase: TestPhase;
  position: TestPosition;
  warningState: WarningState;
  /** Milliseconds remaining until next beep */
  msRemaining: number;
  /** Total elapsed milliseconds since test start (excluding pauses) */
  elapsedMs: number;
  /** True if we are in the 5-second pre-test countdown */
  isCountingDown: boolean;
  /** Countdown seconds remaining (0–5) */
  countdownSeconds: number;
  /** How many intervals remain in the warning catchup window */
  warningCatchupBeepsLeft: number;
  /** Accumulated warnings and failures for results */
  warningCount: number;
  failureCount: number;
  /** Whether the current shuttle interval has been manually completed */
  shuttleManuallyCompleted: boolean;
}

/** Events that the engine can handle */
export type EngineEvent =
  | { type: 'START' }
  | { type: 'PAUSE' }
  | { type: 'RESUME' }
  | { type: 'RESTART' }
  | { type: 'MARK_WARNING' }
  | { type: 'MARK_MISS' }
  | { type: 'COMPLETE_SHUTTLE' }
  | { type: 'END_TEST' }
  | { type: 'TICK'; nowMs: number };

/** Callbacks fired by the engine for sound/voice triggers */
export interface EngineCallbacks {
  onShuttleBeep: (position: TestPosition, isLevelUp: boolean) => void;
  onCountdownTick: (secondsLeft: number) => void;
  onLevelUp: (level: number) => void;
  onWarning: () => void;
  onTestFinished: (result: TestResult) => void;
  onCountdownBeep: (n: number) => void; // "3, 2, 1" pre-shuttle
}
