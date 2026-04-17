import React, { useEffect, useRef, useState } from 'react';
import './index.css';

import { useSettings } from './store/settingsStore';
import { AudioEngine } from './audio/audioEngine';
import type { TestResult } from './engine/types';

import { SetupScreen } from './components/Setup/SetupScreen';
import { ActiveTestScreen } from './components/ActiveTest/ActiveTestScreen';
import { ResultsScreen } from './components/Results/ResultsScreen';

type AppScreen = 'setup' | 'active' | 'results';

const App: React.FC = () => {
  const { settings, setParticipantName, setAudio, setVoice, setDisplay } = useSettings();
  const [screen, setScreen] = useState<AppScreen>('setup');
  const [lastResult, setLastResult] = useState<TestResult | null>(null);

  // Audio engine is stable for the app lifetime
  const audioEngineRef = useRef<AudioEngine>(
    new AudioEngine(settings.audio, settings.voice)
  );

  // Sync audio engine with settings changes
  useEffect(() => {
    audioEngineRef.current.updateAudioSettings(settings.audio);
  }, [settings.audio]);

  useEffect(() => {
    audioEngineRef.current.updateVoiceSettings(settings.voice);
  }, [settings.voice]);

  // Apply body classes for display settings
  useEffect(() => {
    const body = document.body;
    body.classList.toggle('light', !settings.display.darkMode);
    body.classList.toggle('high-contrast', settings.display.highContrast);
  }, [settings.display.darkMode, settings.display.highContrast]);

  const handleStart = () => {
    setScreen('active');
  };

  const handleTestFinished = (result: TestResult) => {
    setLastResult(result);
    setScreen('results');
  };

  const handleNewTest = () => {
    setLastResult(null);
    setScreen('setup');
  };

  const handleRestart = () => {
    // ActiveTestScreen internally restarts; go back to setup for a clean run
    setScreen('setup');
  };

  const audioEngine = audioEngineRef.current;

  return (
    <>
      {screen === 'setup' && (
        <SetupScreen
          settings={settings}
          audioEngine={audioEngine}
          onStart={handleStart}
          onUpdateAudio={setAudio}
          onUpdateVoice={setVoice}
          onUpdateDisplay={setDisplay}
          onUpdateName={setParticipantName}
        />
      )}

      {screen === 'active' && (
        <ActiveTestScreen
          key={`test-${Date.now()}`}
          settings={settings}
          audioEngine={audioEngine}
          onFinished={handleTestFinished}
          onRestart={handleRestart}
        />
      )}

      {screen === 'results' && lastResult && (
        <ResultsScreen
          result={lastResult}
          onNewTest={handleNewTest}
        />
      )}
    </>
  );
};

export default App;
