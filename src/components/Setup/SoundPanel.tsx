import React from 'react';
import type { AudioSettings, TonePreset } from '../../audio/audioEngine';
import type { AudioEngine } from '../../audio/audioEngine';
import { Slider } from '../shared/Slider';
import { Toggle } from '../shared/Toggle';
import { Button } from '../shared/Button';
import styles from './Setup.module.css';

const TONE_OPTIONS: { value: TonePreset; label: string }[] = [
  { value: 'classic',  label: 'Classic beep' },
  { value: 'sharp',    label: 'Sharp tone' },
  { value: 'soft',     label: 'Soft digital' },
  { value: 'whistle',  label: 'Whistle-like' },
];

interface BeepRowProps {
  label: string;
  value: TonePreset;
  onChange: (v: TonePreset) => void;
  onTest: () => void;
}

const BeepRow: React.FC<BeepRowProps> = ({ label, value, onChange, onTest }) => (
  <div className={styles.beepRow}>
    <span className={styles.beepLabel}>{label}</span>
    <select
      className={styles.select}
      value={value}
      onChange={(e) => onChange(e.target.value as TonePreset)}
    >
      {TONE_OPTIONS.map((o) => (
        <option key={o.value} value={o.value}>{o.label}</option>
      ))}
    </select>
    <Button size="sm" variant="ghost" onClick={onTest} aria-label={`Test ${label}`}>
      Test
    </Button>
  </div>
);

interface SoundPanelProps {
  audio: AudioSettings;
  audioEngine: AudioEngine;
  onUpdate: (partial: Partial<AudioSettings>) => void;
}

export const SoundPanel: React.FC<SoundPanelProps> = ({ audio, audioEngine, onUpdate }) => {
  return (
    <div className={styles.panel}>
      <h3 className={styles.panelTitle}>Sound Settings</h3>

      <Slider
        label="Master Volume"
        value={audio.masterVolume}
        min={0}
        max={1}
        step={0.05}
        onChange={(v) => onUpdate({ masterVolume: v })}
        formatValue={(v) => `${Math.round(v * 100)}%`}
      />

      <div className={styles.divider} />

      <BeepRow
        label="Shuttle beep"
        value={audio.shuttleBeepPreset}
        onChange={(v) => onUpdate({ shuttleBeepPreset: v })}
        onTest={() => { audioEngine.unlock(); audioEngine.playShuttleBeep(); }}
      />
      <BeepRow
        label="Level-up beep"
        value={audio.levelUpBeepPreset}
        onChange={(v) => onUpdate({ levelUpBeepPreset: v })}
        onTest={() => { audioEngine.unlock(); audioEngine.playLevelUpBeep(); }}
      />
      <BeepRow
        label="Warning beep"
        value={audio.warningBeepPreset}
        onChange={(v) => onUpdate({ warningBeepPreset: v })}
        onTest={() => { audioEngine.unlock(); audioEngine.playWarningBeep(); }}
      />
      <BeepRow
        label="Finish beep"
        value={audio.finishBeepPreset}
        onChange={(v) => onUpdate({ finishBeepPreset: v })}
        onTest={() => { audioEngine.unlock(); audioEngine.playFinishBeep(); }}
      />

      <div className={styles.divider} />

      <Toggle
        label="Mute non-essential sounds"
        description="Only play shuttle and level-up beeps"
        checked={audio.muteNonEssential}
        onChange={(v) => onUpdate({ muteNonEssential: v })}
      />
    </div>
  );
};
