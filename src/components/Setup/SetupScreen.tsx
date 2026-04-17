import React, { useState } from 'react';
import type { AppSettings } from '../../store/settingsStore';
import type { AudioEngine } from '../../audio/audioEngine';
import { SoundPanel } from './SoundPanel';
import { VoicePanel } from './VoicePanel';
import { DisplayPanel } from './DisplayPanel';
import styles from './Setup.module.css';

type PanelKey = 'sound' | 'voice' | 'display' | null;

interface SetupScreenProps {
  settings: AppSettings;
  audioEngine: AudioEngine;
  onStart: () => void;
  onUpdateAudio: (partial: Partial<AppSettings['audio']>) => void;
  onUpdateVoice: (partial: Partial<AppSettings['voice']>) => void;
  onUpdateDisplay: (partial: Partial<AppSettings['display']>) => void;
  onUpdateName: (name: string) => void;
}

interface AccordionItemProps {
  title: string;
  panelKey: PanelKey;
  open: PanelKey;
  onToggle: (k: PanelKey) => void;
  children: React.ReactNode;
}

const AccordionItem: React.FC<AccordionItemProps> = ({
  title,
  panelKey,
  open,
  onToggle,
  children,
}) => {
  const isOpen = open === panelKey;
  return (
    <div className={styles.accordionItem}>
      <button
        className={styles.accordionTrigger}
        onClick={() => onToggle(isOpen ? null : panelKey)}
        aria-expanded={isOpen}
      >
        {title}
        <span className={[styles.accordionIcon, isOpen ? styles.open : ''].join(' ')}>▼</span>
      </button>
      {isOpen && <div className={styles.accordionContent}>{children}</div>}
    </div>
  );
};

export const SetupScreen: React.FC<SetupScreenProps> = ({
  settings,
  audioEngine,
  onStart,
  onUpdateAudio,
  onUpdateVoice,
  onUpdateDisplay,
  onUpdateName,
}) => {
  const [openPanel, setOpenPanel] = useState<PanelKey>('sound');

  const handleStart = () => {
    audioEngine.unlock();
    onStart();
  };

  return (
    <div className={styles.screen}>
      <div className={styles.header}>
        <div className={styles.logo}>🏃</div>
        <h1 className={styles.title}>Beep Test</h1>
        <p className={styles.subtitle}>20m Multistage Fitness Test</p>
        <div className={styles.badge}>NSW Standard Protocol</div>
      </div>

      <div className={styles.nameSection}>
        <label className={styles.nameLabel} htmlFor="participant-name">
          Participant Name (optional)
        </label>
        <input
          id="participant-name"
          type="text"
          className={styles.nameInput}
          value={settings.participantName}
          onChange={(e) => onUpdateName(e.target.value)}
          placeholder="Enter name..."
          autoComplete="off"
        />
      </div>

      <div className={styles.settingsGrid}>
        <AccordionItem
          title="🔊 Sound Settings"
          panelKey="sound"
          open={openPanel}
          onToggle={setOpenPanel}
        >
          <SoundPanel
            audio={settings.audio}
            audioEngine={audioEngine}
            onUpdate={onUpdateAudio}
          />
        </AccordionItem>

        <AccordionItem
          title="🎙 Voice Settings"
          panelKey="voice"
          open={openPanel}
          onToggle={setOpenPanel}
        >
          <VoicePanel
            voice={settings.voice}
            audioEngine={audioEngine}
            onUpdate={onUpdateVoice}
          />
        </AccordionItem>

        <AccordionItem
          title="🖥 Display Settings"
          panelKey="display"
          open={openPanel}
          onToggle={setOpenPanel}
        >
          <DisplayPanel
            display={settings.display}
            onUpdate={onUpdateDisplay}
          />
        </AccordionItem>
      </div>

      <div className={styles.startSection}>
        <button className={styles.startButton} onClick={handleStart}>
          Start Test
        </button>
        <p className={styles.startHint}>
          Set up the 20 m markers before starting
        </p>
      </div>
    </div>
  );
};
