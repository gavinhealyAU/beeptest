/**
 * AUDIO ENGINE
 * ============
 * Generates all sounds via Web Audio API (no external audio files needed).
 * Speech prompts use the browser's SpeechSynthesis API.
 *
 * Tone presets map to specific oscillator configurations.
 * Each beep type (shuttle, level-up, warning, finish) can use its own preset.
 */

// ─── Types ────────────────────────────────────────────────────────────────────

export type TonePreset = 'classic' | 'sharp' | 'soft' | 'whistle';

export interface ToneConfig {
  frequency: number;         // Hz
  type: OscillatorType;      // 'sine' | 'square' | 'sawtooth' | 'triangle'
  duration: number;          // seconds
  attack: number;            // seconds
  release: number;           // seconds
  volume: number;            // 0–1 relative to master
}

export interface AudioSettings {
  masterVolume: number;          // 0–1
  shuttleBeepPreset: TonePreset;
  levelUpBeepPreset: TonePreset;
  warningBeepPreset: TonePreset;
  finishBeepPreset: TonePreset;
  muteNonEssential: boolean;
}

export interface VoiceSettings {
  enabled: boolean;
  countdownEnabled: boolean;
  announceLevelChanges: boolean;
  announceShuttleNumber: boolean;
  announceWarnings: boolean;
  voiceURI: string;            // '' = default
  voiceVolume: number;         // 0–1
  voiceRate: number;           // 0.5–2
}

// ─── Tone presets ─────────────────────────────────────────────────────────────

const TONE_PRESETS: Record<TonePreset, Omit<ToneConfig, 'volume'>> = {
  classic: {
    frequency: 880,
    type: 'sine',
    duration: 0.15,
    attack: 0.005,
    release: 0.05,
  },
  sharp: {
    frequency: 1200,
    type: 'square',
    duration: 0.08,
    attack: 0.002,
    release: 0.02,
  },
  soft: {
    frequency: 660,
    type: 'triangle',
    duration: 0.2,
    attack: 0.02,
    release: 0.1,
  },
  whistle: {
    frequency: 1760,
    type: 'sine',
    duration: 0.3,
    attack: 0.01,
    release: 0.15,
  },
};

// ─── Default settings ─────────────────────────────────────────────────────────

export const DEFAULT_AUDIO_SETTINGS: AudioSettings = {
  masterVolume: 0.8,
  shuttleBeepPreset: 'classic',
  levelUpBeepPreset: 'whistle',
  warningBeepPreset: 'sharp',
  finishBeepPreset: 'soft',
  muteNonEssential: false,
};

export const DEFAULT_VOICE_SETTINGS: VoiceSettings = {
  enabled: true,
  countdownEnabled: true,
  announceLevelChanges: true,
  announceShuttleNumber: false,
  announceWarnings: true,
  voiceURI: '',
  voiceVolume: 0.9,
  voiceRate: 1.1,
};

// ─── Audio Engine class ───────────────────────────────────────────────────────

export class AudioEngine {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private audioSettings: AudioSettings;
  private voiceSettings: VoiceSettings;
  private availableVoices: SpeechSynthesisVoice[] = [];

  constructor(audio: AudioSettings, voice: VoiceSettings) {
    this.audioSettings = audio;
    this.voiceSettings = voice;
    this.loadVoices();
  }

  updateAudioSettings(s: AudioSettings) {
    this.audioSettings = s;
    if (this.masterGain) {
      this.masterGain.gain.setTargetAtTime(s.masterVolume, this.getCtx().currentTime, 0.01);
    }
  }

  updateVoiceSettings(s: VoiceSettings) {
    this.voiceSettings = s;
    this.loadVoices();
  }

  // ─── Context lifecycle ──────────────────────────────────────────────────────

  /**
   * Must be called from a user gesture (e.g. button click) to unlock audio.
   */
  async unlock() {
    const ctx = this.getCtx();
    if (ctx.state === 'suspended') {
      await ctx.resume();
    }
  }

  private getCtx(): AudioContext {
    if (!this.ctx) {
      this.ctx = new AudioContext();
      this.masterGain = this.ctx.createGain();
      this.masterGain.gain.value = this.audioSettings.masterVolume;
      this.masterGain.connect(this.ctx.destination);
    }
    return this.ctx;
  }

  // ─── Beep playback ──────────────────────────────────────────────────────────

  playShuttleBeep() {
    this.playPreset(this.audioSettings.shuttleBeepPreset, 0.9);
  }

  playLevelUpBeep() {
    // Level-up: play two tones
    this.playPreset(this.audioSettings.levelUpBeepPreset, 0.9, 0);
    this.playPreset(this.audioSettings.levelUpBeepPreset, 0.9, 0.25);
  }

  playWarningBeep() {
    if (this.audioSettings.muteNonEssential) return;
    this.playPreset(this.audioSettings.warningBeepPreset, 1.0);
  }

  playFinishBeep() {
    // Three descending beeps
    const preset = this.audioSettings.finishBeepPreset;
    this.playPreset(preset, 1.0, 0);
    this.playPreset(preset, 0.8, 0.3, 0.8);
    this.playPreset(preset, 0.6, 0.6, 0.7);
  }

  playCountdownBeep(n: number) {
    if (this.audioSettings.muteNonEssential) return;
    // Countdown uses soft short clicks
    this.playTone({
      frequency: n === 1 ? 1000 : 700,
      type: 'sine',
      duration: 0.06,
      attack: 0.002,
      release: 0.02,
      volume: 0.5,
    }, 0);
  }

  /** Preview a preset tone (for settings panel) */
  previewPreset(preset: TonePreset) {
    this.playPreset(preset, 0.8);
  }

  // ─── Private tone helpers ───────────────────────────────────────────────────

  private playPreset(
    preset: TonePreset,
    relVolume = 1.0,
    delaySeconds = 0,
    freqMultiplier = 1.0
  ) {
    const base = TONE_PRESETS[preset];
    this.playTone({
      ...base,
      frequency: base.frequency * freqMultiplier,
      volume: relVolume,
    }, delaySeconds);
  }

  private playTone(config: ToneConfig, delaySeconds: number) {
    try {
      const ctx = this.getCtx();
      if (ctx.state === 'suspended') return;

      const startTime = ctx.currentTime + delaySeconds;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();

      osc.type = config.type;
      osc.frequency.value = config.frequency;

      // Envelope
      gain.gain.setValueAtTime(0, startTime);
      gain.gain.linearRampToValueAtTime(config.volume, startTime + config.attack);
      gain.gain.setValueAtTime(config.volume, startTime + config.duration - config.release);
      gain.gain.linearRampToValueAtTime(0, startTime + config.duration);

      osc.connect(gain);
      gain.connect(this.masterGain!);

      osc.start(startTime);
      osc.stop(startTime + config.duration + 0.05);
    } catch {
      // Audio context may be suspended or unavailable
    }
  }

  // ─── Speech synthesis ───────────────────────────────────────────────────────

  private loadVoices() {
    if (!window.speechSynthesis) return;
    const updateVoices = () => {
      this.availableVoices = window.speechSynthesis.getVoices();
    };
    updateVoices();
    window.speechSynthesis.onvoiceschanged = updateVoices;
  }

  getAvailableVoices(): SpeechSynthesisVoice[] {
    return this.availableVoices;
  }

  speak(text: string, priority: 'high' | 'normal' = 'normal') {
    if (!this.voiceSettings.enabled) return;
    if (!window.speechSynthesis) return;

    // Cancel lower-priority queued speech to avoid clashing
    if (priority === 'high') {
      window.speechSynthesis.cancel();
    }

    const utterance = new SpeechSynthesisUtterance(text);
    utterance.volume = this.voiceSettings.voiceVolume;
    utterance.rate = this.voiceSettings.voiceRate;

    if (this.voiceSettings.voiceURI) {
      const voice = this.availableVoices.find(
        (v) => v.voiceURI === this.voiceSettings.voiceURI
      );
      if (voice) utterance.voice = voice;
    }

    window.speechSynthesis.speak(utterance);
  }

  speakCountdown(n: number) {
    if (!this.voiceSettings.countdownEnabled) return;
    this.speak(String(n), 'normal');
  }

  speakLevel(level: number) {
    if (!this.voiceSettings.announceLevelChanges) return;
    this.speak(`Level ${level}`, 'high');
  }

  speakShuttle(shuttle: number) {
    if (!this.voiceSettings.announceShuttleNumber) return;
    this.speak(`Shuttle ${shuttle}`, 'normal');
  }

  speakWarning() {
    if (!this.voiceSettings.announceWarnings) return;
    this.speak('Warning', 'high');
  }

  speakPreCountdown(n: number) {
    this.speak(n === 0 ? 'Go' : String(n), 'normal');
  }
}
