# Beep Test — 20m Multistage Fitness Test

A polished, local-first web app for running the standard 20m Beep Test (Multistage Fitness Test) in the browser. Built with React + TypeScript + Vite.

---

## Running Locally

```bash
# Install dependencies
npm install

# Start dev server (opens at http://localhost:5173)
npm run dev

# Run unit tests
npm test

# Build for production
npm run build
```

---

## Features

- **Full NSW-standard beep test** — 21 levels, authentic shuttle counts and interval timings
- **Web Audio API beeps** — no external audio files; four tone presets (Classic, Sharp, Soft, Whistle)
- **Speech synthesis voice prompts** — countdown, level announcements, shuttle numbers, warnings
- **High-precision timing engine** — timestamp-based, not setInterval; compensates for timer drift
- **Page Visibility API** — pauses automatically when tab is backgrounded
- **WakeLock API** — prevents screen sleep on supported browsers during the test
- **Operator / coach mode** — Warning, Miss, and Done buttons for manual control
- **Warning / failure rule enforcement** — tracks consecutive misses per NSW protocol
- **Results screen** — copy, download as `.txt` or `.csv`
- **Dark mode, high-contrast, coach mode** — display settings for outdoor/field use
- **Fullscreen mode** button during the test
- **localStorage settings persistence** — all preferences saved across sessions

---

## Project Structure

```
src/
├── data/
│   └── beepTestStages.ts     ← ALL timing data lives here (see below)
├── engine/
│   ├── types.ts              ← State machine types and interfaces
│   ├── testEngine.ts         ← Core engine (pure logic, no React)
│   └── useTestEngine.ts      ← React hook wrapping the engine + rAF loop
├── audio/
│   └── audioEngine.ts        ← Web Audio API + Speech Synthesis
├── store/
│   └── settingsStore.ts      ← localStorage-backed settings hook
├── components/
│   ├── Setup/                ← Setup screen (sound, voice, display panels)
│   ├── ActiveTest/           ← Live test screen
│   ├── Results/              ← Results and export screen
│   └── shared/               ← Button, Toggle, Slider components
└── __tests__/
    ├── beepTestStages.test.ts
    └── testEngine.test.ts
```

---

## Timing Configuration

**All stage timings are in one file: `src/data/beepTestStages.ts`**

To swap in authoritative timings, edit only that file. The rest of the app reads from it.

Each stage entry:

```ts
{ level: 1, shuttles: 7, speedKmh: 8.5, intervalSeconds: 8.5 }
```

- `intervalSeconds` is the time between beeps (computed as `20m / speedMs⁻¹`)
- The file includes the derivation formula and a `⚠️ FLAG FOR REVIEW` comment
- Current values are from the widely published Leger/Lambert standard table

---

## NSW Protocol Rules

The standard NSW school beep test rules are represented as follows:

| Rule | Implementation |
|------|----------------|
| Continuous 20m shuttles | Level/shuttle tracking in `testEngine.ts` |
| Pace set by beeps | `intervalSeconds` from `beepTestStages.ts`, fired via Web Audio |
| Wait for beep before turning | Visual + audio countdown; "Run" status text |
| First miss → warning | `MARK_WARNING` / `MARK_MISS` event → `WARNING_1` state |
| Catch up within 2 beeps | `warningCatchupBeepsLeft` counter, cleared if no miss in window |
| Second consecutive failure → test over | `MARK_MISS` in `WARNING_1` state → `FAILED` → `finishTest()` |
| Level-up resets warning | `advanceShuttle()` clears `warningState` on level transition |

The warning state machine is in `src/engine/testEngine.ts`, clearly commented.

---

## Unit Tests

Tests cover:

- Stage progression (level advance, shuttle count, speed increase)
- Countdown timing calculations
- Warning / failure state transitions
- Pause / resume timing behaviour
- Catchup window logic

```bash
npm test
```

---

## Sound Settings

Four built-in tone presets are generated entirely via Web Audio API:

| Preset | Character |
|--------|-----------|
| Classic beep | Sine wave 880 Hz — the familiar beep test tone |
| Sharp tone | Square wave 1200 Hz — punchy, cuts through noise |
| Soft digital | Triangle wave 660 Hz — gentle |
| Whistle-like | High sine 1760 Hz — whistle quality |

Each beep type (shuttle, level-up, warning, finish) can use a different preset.

---

## Notes

- The first time you click "Start Test", the browser's audio context is unlocked
- If voice announcements aren't audible, check browser speech synthesis support
- WakeLock (screen-on) requires HTTPS in production; works on `localhost`
- The timing table in `beepTestStages.ts` should be verified against an authoritative NSW source before use in formal assessments
