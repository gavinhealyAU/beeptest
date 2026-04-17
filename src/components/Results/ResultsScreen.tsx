import React, { useState } from 'react';
import type { TestResult } from '../../engine/types';
import { Button } from '../shared/Button';
import styles from './Results.module.css';

// ─── Helpers ─────────────────────────────────────────────────────────────────

function formatElapsed(seconds: number): string {
  const m = Math.floor(seconds / 60);
  const s = Math.round(seconds % 60);
  return `${m}m ${String(s).padStart(2, '0')}s`;
}

function buildTextSummary(result: TestResult): string {
  const lines = [
    '─────────────────────────────',
    '  BEEP TEST RESULT',
    '─────────────────────────────',
    `  Participant : ${result.participantName || 'Unknown'}`,
    `  Date        : ${result.completedAt.toLocaleDateString()}`,
    `  Time        : ${result.completedAt.toLocaleTimeString()}`,
    '─────────────────────────────',
    `  Final Level : ${result.finalLevel}.${result.finalShuttle}`,
    `  Shuttles    : ${result.totalShuttlesCompleted}`,
    `  Elapsed     : ${formatElapsed(result.elapsedSeconds)}`,
    `  Warnings    : ${result.warnings}`,
    `  Failures    : ${result.failures}`,
    '─────────────────────────────',
  ];
  return lines.join('\n');
}

function buildCsvRow(result: TestResult): string {
  const headers = 'Participant,Date,FinalLevel,FinalShuttle,Shuttles,ElapsedSeconds,Warnings,Failures\n';
  const row = [
    result.participantName || 'Unknown',
    result.completedAt.toISOString(),
    result.finalLevel,
    result.finalShuttle,
    result.totalShuttlesCompleted,
    Math.round(result.elapsedSeconds),
    result.warnings,
    result.failures,
  ].join(',');
  return headers + row;
}

function downloadText(content: string, filename: string, mimeType: string) {
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}

// ─── Component ────────────────────────────────────────────────────────────────

interface ResultsScreenProps {
  result: TestResult;
  onNewTest: () => void;
}

export const ResultsScreen: React.FC<ResultsScreenProps> = ({ result, onNewTest }) => {
  const [copied, setCopied] = useState(false);

  const textSummary = buildTextSummary(result);

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(textSummary);
      setCopied(true);
      setTimeout(() => setCopied(false), 2500);
    } catch {
      // Fallback: select the pre element
    }
  };

  const handleDownloadTxt = () => {
    const name = result.participantName || 'participant';
    downloadText(textSummary, `beeptest_${name}.txt`, 'text/plain');
  };

  const handleDownloadCsv = () => {
    const name = result.participantName || 'participant';
    downloadText(buildCsvRow(result), `beeptest_${name}.csv`, 'text/csv');
  };

  return (
    <div className={styles.screen}>
      <div className={styles.header}>
        <div className={styles.icon}>🏁</div>
        <h1 className={styles.title}>Test Complete</h1>
        {result.participantName && (
          <p className={styles.subtitle}>{result.participantName}</p>
        )}
      </div>

      {/* ── Main score card ── */}
      <div className={styles.scoreCard}>
        <div className={styles.scoreLine}>
          <span className={styles.scoreLabel}>Final Score</span>
          <span className={styles.scoreMain}>
            {result.finalLevel}<span className={styles.scoreUnit}>.{result.finalShuttle}</span>
          </span>
          <span className={styles.scoreLabel}>Level . Shuttle</span>
        </div>

        <div className={styles.statsGrid}>
          <div className={styles.statItem}>
            <span className={styles.statValue}>{result.totalShuttlesCompleted}</span>
            <span className={styles.statLabel}>Shuttles</span>
          </div>
          <div className={styles.statItem}>
            <span className={styles.statValue}>{formatElapsed(result.elapsedSeconds)}</span>
            <span className={styles.statLabel}>Elapsed</span>
          </div>
          <div className={styles.statItem}>
            <span className={styles.statValue}>{result.warnings}</span>
            <span className={styles.statLabel}>Warnings</span>
          </div>
          <div className={styles.statItem}>
            <span className={styles.statValue}>{result.failures}</span>
            <span className={styles.statLabel}>Failures</span>
          </div>
        </div>
      </div>

      {/* ── Export ── */}
      <div className={styles.exportSection}>
        <p className={styles.exportTitle}>Export Summary</p>
        <pre className={styles.exportText}>{textSummary}</pre>
        <div className={styles.exportButtons}>
          <Button variant="secondary" size="md" onClick={handleCopy}>
            Copy text
          </Button>
          <Button variant="secondary" size="md" onClick={handleDownloadTxt}>
            Download .txt
          </Button>
          <Button variant="secondary" size="md" onClick={handleDownloadCsv}>
            Download .csv
          </Button>
        </div>
        <div className={styles.copyNotice}>
          {copied ? '✓ Copied to clipboard!' : ''}
        </div>
      </div>

      {/* ── Actions ── */}
      <div className={styles.actions}>
        <Button variant="primary" size="lg" fullWidth onClick={onNewTest}>
          New Test
        </Button>
      </div>
    </div>
  );
};
