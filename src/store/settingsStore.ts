/**
 * Settings store backed by localStorage.
 * All user preferences are persisted automatically.
 */

import { useState, useCallback } from 'react';
import type { AudioSettings, VoiceSettings } from '../audio/audioEngine';
import { DEFAULT_AUDIO_SETTINGS, DEFAULT_VOICE_SETTINGS } from '../audio/audioEngine';

export interface DisplaySettings {
  darkMode: boolean;
  highContrast: boolean;
  coachMode: boolean;
}

export interface AppSettings {
  participantName: string;
  audio: AudioSettings;
  voice: VoiceSettings;
  display: DisplaySettings;
}

const STORAGE_KEY = 'beeptest_settings_v1';

const DEFAULT_DISPLAY: DisplaySettings = {
  darkMode: true,
  highContrast: false,
  coachMode: false,
};

function loadSettings(): AppSettings {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<AppSettings>;
      return {
        participantName: parsed.participantName ?? '',
        audio: { ...DEFAULT_AUDIO_SETTINGS, ...(parsed.audio ?? {}) },
        voice: { ...DEFAULT_VOICE_SETTINGS, ...(parsed.voice ?? {}) },
        display: { ...DEFAULT_DISPLAY, ...(parsed.display ?? {}) },
      };
    }
  } catch {
    // Invalid storage — use defaults
  }
  return {
    participantName: '',
    audio: DEFAULT_AUDIO_SETTINGS,
    voice: DEFAULT_VOICE_SETTINGS,
    display: DEFAULT_DISPLAY,
  };
}

function saveSettings(settings: AppSettings) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(settings));
  } catch {
    // Storage unavailable
  }
}

export function useSettings() {
  const [settings, setSettingsState] = useState<AppSettings>(loadSettings);

  const updateSettings = useCallback((updater: (prev: AppSettings) => AppSettings) => {
    setSettingsState((prev) => {
      const next = updater(prev);
      saveSettings(next);
      return next;
    });
  }, []);

  const setParticipantName = useCallback((name: string) => {
    updateSettings((s) => ({ ...s, participantName: name }));
  }, [updateSettings]);

  const setAudio = useCallback((audio: Partial<AudioSettings>) => {
    updateSettings((s) => ({ ...s, audio: { ...s.audio, ...audio } }));
  }, [updateSettings]);

  const setVoice = useCallback((voice: Partial<VoiceSettings>) => {
    updateSettings((s) => ({ ...s, voice: { ...s.voice, ...voice } }));
  }, [updateSettings]);

  const setDisplay = useCallback((display: Partial<DisplaySettings>) => {
    updateSettings((s) => ({ ...s, display: { ...s.display, ...display } }));
  }, [updateSettings]);

  return {
    settings,
    setParticipantName,
    setAudio,
    setVoice,
    setDisplay,
  };
}
