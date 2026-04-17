import React from 'react';
import type { DisplaySettings } from '../../store/settingsStore';
import { Toggle } from '../shared/Toggle';
import styles from './Setup.module.css';

interface DisplayPanelProps {
  display: DisplaySettings;
  onUpdate: (partial: Partial<DisplaySettings>) => void;
}

export const DisplayPanel: React.FC<DisplayPanelProps> = ({ display, onUpdate }) => {
  return (
    <div className={styles.panel}>
      <h3 className={styles.panelTitle}>Display Settings</h3>

      <Toggle
        label="Dark mode"
        checked={display.darkMode}
        onChange={(v) => onUpdate({ darkMode: v })}
      />
      <Toggle
        label="High contrast"
        description="Bold colours for outdoor / bright light use"
        checked={display.highContrast}
        onChange={(v) => onUpdate({ highContrast: v })}
      />
      <Toggle
        label="Coach mode"
        description="Extra-large display for field use"
        checked={display.coachMode}
        onChange={(v) => onUpdate({ coachMode: v })}
      />
    </div>
  );
};
