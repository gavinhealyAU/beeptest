import React, { useEffect, useState } from 'react';
import type { VoiceSettings } from '../../audio/audioEngine';
import type { AudioEngine } from '../../audio/audioEngine';
import { Toggle } from '../shared/Toggle';
import { Slider } from '../shared/Slider';
import { Button } from '../shared/Button';
import styles from './Setup.module.css';

interface VoicePanelProps {
  voice: VoiceSettings;
  audioEngine: AudioEngine;
  onUpdate: (partial: Partial<VoiceSettings>) => void;
}

export const VoicePanel: React.FC<VoicePanelProps> = ({ voice, audioEngine, onUpdate }) => {
  const [voices, setVoices] = useState<SpeechSynthesisVoice[]>([]);

  useEffect(() => {
    const update = () => setVoices(audioEngine.getAvailableVoices());
    update();
    if (window.speechSynthesis) {
      window.speechSynthesis.onvoiceschanged = update;
    }
    return () => {
      if (window.speechSynthesis) window.speechSynthesis.onvoiceschanged = null;
    };
  }, [audioEngine]);

  const testVoice = () => {
    audioEngine.updateVoiceSettings(voice);
    audioEngine.speak('Level 4, Shuttle 7', 'normal');
  };

  return (
    <div className={styles.panel}>
      <h3 className={styles.panelTitle}>Voice Settings</h3>

      <Toggle
        label="Enable voice prompts"
        checked={voice.enabled}
        onChange={(v) => onUpdate({ enabled: v })}
      />

      <div className={[styles.voiceOptions, !voice.enabled ? styles.disabled : ''].join(' ')}>
        <Toggle
          label="Countdown each interval"
          description='"3, 2, 1" before each beep'
          checked={voice.countdownEnabled}
          onChange={(v) => onUpdate({ countdownEnabled: v })}
          disabled={!voice.enabled}
        />
        <Toggle
          label="Announce level changes"
          description='"Level 5"'
          checked={voice.announceLevelChanges}
          onChange={(v) => onUpdate({ announceLevelChanges: v })}
          disabled={!voice.enabled}
        />
        <Toggle
          label="Announce shuttle number"
          description='"Shuttle 6"'
          checked={voice.announceShuttleNumber}
          onChange={(v) => onUpdate({ announceShuttleNumber: v })}
          disabled={!voice.enabled}
        />
        <Toggle
          label="Announce warnings"
          description='"Warning"'
          checked={voice.announceWarnings}
          onChange={(v) => onUpdate({ announceWarnings: v })}
          disabled={!voice.enabled}
        />

        <div className={styles.divider} />

        {voices.length > 1 && (
          <div className={styles.field}>
            <label className={styles.fieldLabel}>Voice</label>
            <select
              className={styles.select}
              value={voice.voiceURI}
              onChange={(e) => onUpdate({ voiceURI: e.target.value })}
              disabled={!voice.enabled}
            >
              <option value="">System default</option>
              {voices.map((v) => (
                <option key={v.voiceURI} value={v.voiceURI}>
                  {v.name} ({v.lang})
                </option>
              ))}
            </select>
          </div>
        )}

        <Slider
          label="Voice Volume"
          value={voice.voiceVolume}
          min={0}
          max={1}
          step={0.05}
          onChange={(v) => onUpdate({ voiceVolume: v })}
          formatValue={(v) => `${Math.round(v * 100)}%`}
        />
        <Slider
          label="Speech Rate"
          value={voice.voiceRate}
          min={0.5}
          max={2}
          step={0.05}
          onChange={(v) => onUpdate({ voiceRate: v })}
          formatValue={(v) => `${v.toFixed(2)}x`}
        />

        <Button
          size="sm"
          variant="ghost"
          onClick={testVoice}
          disabled={!voice.enabled}
        >
          Test voice
        </Button>
      </div>
    </div>
  );
};
