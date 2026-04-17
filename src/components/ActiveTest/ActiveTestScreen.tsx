import React, { useCallback, useEffect, useRef, useState } from 'react';
import type { TimerState, TestResult, EngineCallbacks } from '../../engine/types';
import { useTestEngine } from '../../engine/useTestEngine';
import type { AudioEngine } from '../../audio/audioEngine';
import type { AppSettings } from '../../store/settingsStore';
import { getStageByLevel } from '../../data/beepTestStages';
import { Button } from '../shared/Button';
import styles from './ActiveTest.module.css';

// ─── Helpers ─────────────────────────────────────────────────────────────────

function formatTime(ms: number): string {
  const totalSeconds = Math.floor(ms / 1000);
  const m = Math.floor(totalSeconds / 60);
  const s = totalSeconds % 60;
  return `${m}:${String(s).padStart(2, '0')}`;
}

function formatCountdown(ms: number): string {
  const s = Math.ceil(ms / 1000);
  return String(Math.max(s, 0));
}

function getStatusText(state: TimerState): { text: string; cls: string } {
  if (state.phase === 'COUNTDOWN') return { text: 'Get ready...', cls: '' };
  if (state.warningState === 'FAILED')  return { text: 'Test over', cls: styles.fail };
  if (state.warningState === 'WARNING_1') return { text: '⚠ Warning — catch up!', cls: styles.warn };

  // Detect level-up (shuttle 1 of a new level)
  if (state.position.shuttle === 1 && state.position.totalShuttles > 0) {
    return { text: `Level ${state.position.level}`, cls: styles.levelup };
  }

  if (state.phase === 'PAUSED') return { text: 'Paused', cls: '' };
  return { text: 'Run', cls: styles.run };
}

// ─── Component ────────────────────────────────────────────────────────────────

interface ActiveTestScreenProps {
  settings: AppSettings;
  audioEngine: AudioEngine;
  onFinished: (result: TestResult) => void;
  onRestart: () => void;
}

export const ActiveTestScreen: React.FC<ActiveTestScreenProps> = ({
  settings,
  audioEngine,
  onFinished,
  onRestart,
}) => {
  const [pulseKey, setPulseKey] = useState(0);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const resultRef = useRef<TestResult | null>(null);

  const callbacks: EngineCallbacks = useCallback(
    (): EngineCallbacks => ({
      onShuttleBeep: (position, isLevelUp) => {
        if (isLevelUp) {
          audioEngine.playLevelUpBeep();
          audioEngine.speakLevel(position.level);
        } else {
          audioEngine.playShuttleBeep();
        }
        audioEngine.speakShuttle(position.shuttle);
        setPulseKey((k) => k + 1);
      },
      onCountdownTick: (n) => {
        audioEngine.speakPreCountdown(n);
      },
      onLevelUp: (_level) => {
        // handled in onShuttleBeep
      },
      onWarning: () => {
        audioEngine.playWarningBeep();
        audioEngine.speakWarning();
      },
      onCountdownBeep: (n) => {
        audioEngine.playCountdownBeep(n);
        audioEngine.speakCountdown(n);
      },
      onTestFinished: (result) => {
        audioEngine.playFinishBeep();
        resultRef.current = result;
        onFinished(result);
      },
    }),
    [audioEngine, onFinished]
  )();

  const { state, intervalProgress, dispatch } = useTestEngine(
    callbacks,
    settings.participantName
  );

  // Auto-start on mount
  useEffect(() => {
    dispatch({ type: 'START' });
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  // Sync audio settings changes
  useEffect(() => {
    audioEngine.updateAudioSettings(settings.audio);
  }, [audioEngine, settings.audio]);

  useEffect(() => {
    audioEngine.updateVoiceSettings(settings.voice);
  }, [audioEngine, settings.voice]);

  const currentStage = getStageByLevel(state.position.level);
  const { text: statusText, cls: statusCls } = getStatusText(state);

  const countdownSeconds = Math.ceil(state.msRemaining / 1000);
  const isUrgent = countdownSeconds <= 3 && countdownSeconds > 1;
  const isCritical = countdownSeconds <= 1;

  const statusBadgeClass =
    state.phase === 'COUNTDOWN' ? styles.countdown
    : state.phase === 'PAUSED'  ? styles.paused
    : state.warningState === 'WARNING_1' ? styles.warning
    : state.warningState === 'FAILED'    ? styles.failed
    : styles.running;

  const handleFullscreen = () => {
    if (!document.fullscreenElement) {
      document.documentElement.requestFullscreen().catch(() => {});
      setIsFullscreen(true);
    } else {
      document.exitFullscreen().catch(() => {});
      setIsFullscreen(false);
    }
  };

  const handleEndTest = () => {
    if (confirm('End the test now?')) {
      dispatch({ type: 'END_TEST' });
    }
  };

  const coachClass = settings.display.coachMode ? styles.coachMode : '';

  return (
    <div className={[styles.screen, coachClass].join(' ')}>
      {/* ── Pre-test countdown overlay ── */}
      {state.phase === 'COUNTDOWN' && (
        <div className={styles.countdownOverlay}>
          <div className={styles.countdownNumber} key={state.countdownSeconds}>
            {state.countdownSeconds}
          </div>
          <div className={styles.countdownLabel}>Get ready...</div>
        </div>
      )}

      {/* ── Fullscreen toggle ── */}
      <button
        className={styles.fullscreenBtn}
        onClick={handleFullscreen}
        title={isFullscreen ? 'Exit fullscreen' : 'Fullscreen'}
        aria-label="Toggle fullscreen"
      >
        {isFullscreen ? '⊡' : '⛶'}
      </button>

      {/* ── Status bar ── */}
      <div className={styles.statusBar}>
        <span className={styles.elapsed}>
          {formatTime(state.elapsedMs)}
        </span>
        <span className={[styles.statusBadge, statusBadgeClass].join(' ')}>
          {state.phase === 'PAUSED' ? 'Paused'
           : state.phase === 'COUNTDOWN' ? 'Ready'
           : state.warningState === 'WARNING_1' ? '⚠ Warning'
           : state.warningState === 'FAILED' ? 'Failed'
           : 'Running'}
        </span>
      </div>

      {/* ── Main display ── */}
      <div className={styles.mainDisplay}>
        {/* Level + shuttle */}
        <div className={styles.levelRow}>
          <div className={styles.levelBlock}>
            <span className={styles.levelLabel}>Level</span>
            <span className={styles.levelValue}>{state.position.level}</span>
          </div>
          <span className={styles.levelSep}>.</span>
          <div className={styles.levelBlock}>
            <span className={styles.levelLabel}>Shuttle</span>
            <span className={styles.shuttleValue}>{state.position.shuttle}</span>
          </div>
        </div>

        {/* Countdown to next beep */}
        <div className={styles.timerSection}>
          <span className={styles.nextLabel}>Next beep</span>
          <span
            className={[
              styles.countdown,
              isCritical ? styles.critical : isUrgent ? styles.urgent : '',
            ].join(' ')}
          >
            {state.phase === 'RUNNING' || state.phase === 'PAUSED'
              ? formatCountdown(state.msRemaining)
              : '—'}
          </span>
          {/* Visual pulse dot on each beep */}
          <div key={pulseKey} className={pulseKey > 0 ? styles.pulseRing : ''} />
        </div>

        {/* Progress bar for current interval */}
        <div className={styles.progressBar}>
          <div
            className={styles.progressFill}
            style={{ width: `${intervalProgress * 100}%` }}
          />
        </div>

        {/* Status text */}
        <div className={[styles.statusText, statusCls].join(' ')}>
          {statusText}
        </div>

        {/* Warning notice */}
        {state.warningState === 'WARNING_1' && (
          <div className={styles.warningNotice}>
            Catch up within {state.warningCatchupBeepsLeft} beep
            {state.warningCatchupBeepsLeft !== 1 ? 's' : ''} or test ends
          </div>
        )}

        {/* Totals row */}
        <div className={styles.totalsRow}>
          <div className={styles.totalItem}>
            <span className={styles.totalLabel}>Shuttles</span>
            <span className={styles.totalValue}>{state.position.totalShuttles}</span>
          </div>
          {currentStage && (
            <div className={styles.totalItem}>
              <span className={styles.totalLabel}>In level</span>
              <span className={styles.totalValue}>
                {state.position.shuttle}/{currentStage.shuttles}
              </span>
            </div>
          )}
          <div className={styles.totalItem}>
            <span className={styles.totalLabel}>Speed</span>
            <span className={styles.totalValue}>
              {currentStage ? `${currentStage.speedKmh}` : '—'}<small> km/h</small>
            </span>
          </div>
        </div>
      </div>

      {/* ── Controls ── */}
      <div className={styles.controls}>
        {/* Pause / Resume */}
        <div className={styles.primaryControls}>
          {state.phase === 'RUNNING' || state.phase === 'COUNTDOWN' ? (
            <Button
              variant="secondary"
              size="lg"
              fullWidth
              onClick={() => dispatch({ type: 'PAUSE' })}
            >
              Pause
            </Button>
          ) : (
            <Button
              variant="primary"
              size="lg"
              fullWidth
              onClick={() => dispatch({ type: 'RESUME' })}
              disabled={state.phase !== 'PAUSED'}
            >
              Resume
            </Button>
          )}
          <Button
            variant="secondary"
            size="lg"
            fullWidth
            onClick={() => { dispatch({ type: 'RESTART' }); onRestart(); }}
          >
            Restart
          </Button>
        </div>

        {/* Operator controls */}
        <div className={styles.operatorControls}>
          <button
            className={[styles.operatorBtn, styles.warnBtn].join(' ')}
            onClick={() => dispatch({ type: 'MARK_WARNING' })}
            disabled={state.phase !== 'RUNNING' || state.warningState !== 'NONE'}
            aria-label="Mark warning"
          >
            ⚠ Warning
          </button>
          <button
            className={[styles.operatorBtn, styles.missBtn].join(' ')}
            onClick={() => dispatch({ type: 'MARK_MISS' })}
            disabled={state.phase !== 'RUNNING'}
            aria-label="Mark miss/fail"
          >
            ✕ Miss
          </button>
          <button
            className={[styles.operatorBtn, styles.completeBtn].join(' ')}
            onClick={() => dispatch({ type: 'COMPLETE_SHUTTLE' })}
            disabled={state.phase !== 'RUNNING'}
            aria-label="Complete shuttle manually"
          >
            ✓ Done
          </button>
        </div>

        {/* End / scores row */}
        <div className={styles.endRow}>
          <Button variant="ghost" size="md" onClick={handleEndTest}>
            End test
          </Button>
          <Button variant="ghost" size="md" disabled>
            {state.warningCount > 0 ? `${state.warningCount} warn` : 'No warnings'}
          </Button>
        </div>
      </div>
    </div>
  );
};
