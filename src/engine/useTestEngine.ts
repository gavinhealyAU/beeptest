/**
 * React hook wrapping BeepTestEngine.
 *
 * - Drives the engine tick via requestAnimationFrame
 * - Pauses automatically when the tab becomes hidden (Page Visibility API)
 * - Provides interval progress for animated UI
 * - Manages WakeLock to prevent screen sleep on supported browsers
 */

import { useEffect, useRef, useState, useCallback } from 'react';
import { BeepTestEngine, createInitialState } from './testEngine';
import type { TimerState, TestResult } from './types';
import type { EngineCallbacks } from './types';

export interface UseTestEngineReturn {
  state: TimerState;
  result: TestResult | null;
  intervalProgress: number;  // 0–1 progress through current interval
  dispatch: BeepTestEngine['dispatch'];
}

export function useTestEngine(
  callbacks: EngineCallbacks,
  participantName: string
): UseTestEngineReturn {
  const engineRef = useRef<BeepTestEngine | null>(null);
  const rafRef = useRef<number | null>(null);
  const wasRunningBeforePauseRef = useRef(false);

  const [state, setState] = useState<TimerState>(createInitialState);
  const [result, setResult] = useState<TestResult | null>(null);
  const [intervalProgress, setIntervalProgress] = useState(0);

  // Stable callbacks ref so engine doesn't recreate on re-render
  const callbacksRef = useRef(callbacks);
  callbacksRef.current = callbacks;

  // WakeLock ref
  const wakeLockRef = useRef<WakeLockSentinel | null>(null);

  // ─── Initialise engine ─────────────────────────────────────────────────────

  if (!engineRef.current) {
    const wrappedCallbacks: EngineCallbacks = {
      onShuttleBeep: (...args) => callbacksRef.current.onShuttleBeep(...args),
      onCountdownTick: (...args) => callbacksRef.current.onCountdownTick(...args),
      onLevelUp: (...args) => callbacksRef.current.onLevelUp(...args),
      onWarning: () => callbacksRef.current.onWarning(),
      onCountdownBeep: (...args) => callbacksRef.current.onCountdownBeep(...args),
      onTestFinished: (r) => {
        setResult(r);
        callbacksRef.current.onTestFinished(r);
      },
    };
    engineRef.current = new BeepTestEngine(wrappedCallbacks, participantName);
  }

  // Update participant name
  useEffect(() => {
    engineRef.current?.setParticipantName(participantName);
  }, [participantName]);

  // ─── RAF tick loop ─────────────────────────────────────────────────────────

  const startTicking = useCallback(() => {
    if (rafRef.current !== null) return;
    const tick = () => {
      const engine = engineRef.current;
      if (!engine) return;
      engine.dispatch({ type: 'TICK', nowMs: Date.now() });
      setState({ ...engine.getState() });
      setIntervalProgress(engine.getCurrentIntervalProgress());
      rafRef.current = requestAnimationFrame(tick);
    };
    rafRef.current = requestAnimationFrame(tick);
  }, []);

  const stopTicking = useCallback(() => {
    if (rafRef.current !== null) {
      cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
    }
  }, []);

  // ─── WakeLock ──────────────────────────────────────────────────────────────

  const acquireWakeLock = useCallback(async () => {
    if ('wakeLock' in navigator) {
      try {
        wakeLockRef.current = await navigator.wakeLock.request('screen');
      } catch {
        // WakeLock unavailable or denied — continue without
      }
    }
  }, []);

  const releaseWakeLock = useCallback(async () => {
    if (wakeLockRef.current) {
      try {
        await wakeLockRef.current.release();
      } catch { /* ignore */ }
      wakeLockRef.current = null;
    }
  }, []);

  // ─── Page visibility handling ──────────────────────────────────────────────

  useEffect(() => {
    const handleVisibilityChange = () => {
      const engine = engineRef.current;
      if (!engine) return;
      if (document.hidden) {
        if (engine.getState().phase === 'RUNNING') {
          wasRunningBeforePauseRef.current = true;
          engine.dispatch({ type: 'PAUSE' });
          setState({ ...engine.getState() });
          stopTicking();
        }
      } else {
        if (wasRunningBeforePauseRef.current) {
          wasRunningBeforePauseRef.current = false;
          engine.dispatch({ type: 'RESUME' });
          setState({ ...engine.getState() });
          startTicking();
          // Re-acquire wake lock after visibility restored
          acquireWakeLock();
        }
      }
    };

    document.addEventListener('visibilitychange', handleVisibilityChange);
    return () => document.removeEventListener('visibilitychange', handleVisibilityChange);
  }, [startTicking, stopTicking, acquireWakeLock]);

  // ─── Public dispatch ───────────────────────────────────────────────────────

  const dispatch = useCallback<BeepTestEngine['dispatch']>((event) => {
    const engine = engineRef.current;
    if (!engine) return;

    engine.dispatch(event);
    const newState = engine.getState();
    setState({ ...newState });
    setIntervalProgress(engine.getCurrentIntervalProgress());

    // Manage tick loop and wake lock based on phase transitions
    if (newState.phase === 'RUNNING' || newState.phase === 'COUNTDOWN') {
      startTicking();
      acquireWakeLock();
    } else {
      stopTicking();
      if (newState.phase === 'FINISHED' || newState.phase === 'IDLE') {
        releaseWakeLock();
      }
    }

    if (event.type === 'RESTART') {
      setResult(null);
    }
  }, [startTicking, stopTicking, acquireWakeLock, releaseWakeLock]);

  // Cleanup on unmount
  useEffect(() => {
    return () => {
      stopTicking();
      releaseWakeLock();
    };
  }, [stopTicking, releaseWakeLock]);

  return { state, result, intervalProgress, dispatch };
}
