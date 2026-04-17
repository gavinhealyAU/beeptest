/**
 * BEEP TEST STAGE DEFINITIONS
 * ============================================================
 * Standard 20m Multistage Fitness Test (Beep Test)
 * NSW school-style format
 *
 * SOURCE / REVIEW FLAG:
 *   These timings are derived from the widely published standard
 *   20m beep test protocol. The interval durations (seconds per
 *   shuttle) are calculated from the published speeds for each
 *   level: intervalSeconds = 20m / speedMs⁻¹
 *
 *   PLEASE VERIFY against an authoritative source before use in
 *   formal assessments. The speed column (km/h) is included so
 *   you can cross-check and adjust intervalSeconds if needed.
 *
 *   To swap in authoritative timings: edit ONLY this file.
 *   The rest of the app reads from this config.
 *
 * Standard protocol reference:
 *   - Leger & Lambert (1982) / Leger et al. (1988)
 *   - NSW PDHPE / HNEHealth beep test format
 *
 * Each level:
 *   - starts at a higher speed than the previous
 *   - maintains that speed for the entire level
 *   - typically lasts ~60 seconds
 *   - shuttles = number of 20m runs in that level
 *
 * intervalSeconds = 20 / (speedKmh / 3.6)  [rounded to 2dp]
 * ============================================================
 */

export interface BeepTestStage {
  /** 1-indexed level number */
  level: number;
  /** Number of 20m shuttles in this level */
  shuttles: number;
  /** Speed for this level in km/h (for reference/verification) */
  speedKmh: number;
  /** Duration of each shuttle interval in seconds (time between beeps) */
  intervalSeconds: number;
  /** Cumulative total shuttles at end of this level (computed) */
  cumulativeShuttles?: number;
}

/**
 * Standard 20m Beep Test stage data.
 *
 * intervalSeconds values:
 *   Level 1:  8.5 km/h  → 20 / (8.5/3.6)  = 8.47s  → 8.5s (rounded)
 *   Level 2:  9.0 km/h  → 20 / (9.0/3.6)  = 8.00s
 *   Level 3:  9.5 km/h  → 20 / (9.5/3.6)  = 7.58s  → 7.6s
 *   Level 4:  10.0 km/h → 20 / (10.0/3.6) = 7.20s
 *   Level 5:  10.5 km/h → 20 / (10.5/3.6) = 6.86s
 *   Level 6:  11.0 km/h → 20 / (11.0/3.6) = 6.55s
 *   Level 7:  11.5 km/h → 20 / (11.5/3.6) = 6.26s
 *   Level 8:  12.0 km/h → 20 / (12.0/3.6) = 6.00s
 *   Level 9:  12.5 km/h → 20 / (12.5/3.6) = 5.76s
 *   Level 10: 13.0 km/h → 20 / (13.0/3.6) = 5.54s
 *   Level 11: 13.5 km/h → 20 / (13.5/3.6) = 5.33s
 *   Level 12: 14.0 km/h → 20 / (14.0/3.6) = 5.14s
 *   Level 13: 14.5 km/h → 20 / (14.5/3.6) = 4.97s
 *   Level 14: 15.0 km/h → 20 / (15.0/3.6) = 4.80s
 *   Level 15: 15.5 km/h → 20 / (15.5/3.6) = 4.65s
 *   Level 16: 16.0 km/h → 20 / (16.0/3.6) = 4.50s
 *   Level 17: 16.5 km/h → 20 / (16.5/3.6) = 4.36s
 *   Level 18: 17.0 km/h → 20 / (17.0/3.6) = 4.24s
 *   Level 19: 17.5 km/h → 20 / (17.5/3.6) = 4.11s
 *   Level 20: 18.0 km/h → 20 / (18.0/3.6) = 4.00s
 *   Level 21: 18.5 km/h → 20 / (18.5/3.6) = 3.89s
 *
 * Shuttle counts per level follow the standard published table.
 *
 * ⚠️  FLAG FOR REVIEW: Verify shuttle counts per level against
 *     an authoritative NSW/Leger beep test table before use.
 */
export const BEEP_TEST_STAGES: BeepTestStage[] = [
  { level: 1,  shuttles: 7,  speedKmh: 8.5,  intervalSeconds: 8.5  },
  { level: 2,  shuttles: 8,  speedKmh: 9.0,  intervalSeconds: 8.0  },
  { level: 3,  shuttles: 8,  speedKmh: 9.5,  intervalSeconds: 7.58 },
  { level: 4,  shuttles: 9,  speedKmh: 10.0, intervalSeconds: 7.2  },
  { level: 5,  shuttles: 9,  speedKmh: 10.5, intervalSeconds: 6.86 },
  { level: 6,  shuttles: 10, speedKmh: 11.0, intervalSeconds: 6.55 },
  { level: 7,  shuttles: 10, speedKmh: 11.5, intervalSeconds: 6.26 },
  { level: 8,  shuttles: 11, speedKmh: 12.0, intervalSeconds: 6.0  },
  { level: 9,  shuttles: 11, speedKmh: 12.5, intervalSeconds: 5.76 },
  { level: 10, shuttles: 11, speedKmh: 13.0, intervalSeconds: 5.54 },
  { level: 11, shuttles: 12, speedKmh: 13.5, intervalSeconds: 5.33 },
  { level: 12, shuttles: 12, speedKmh: 14.0, intervalSeconds: 5.14 },
  { level: 13, shuttles: 13, speedKmh: 14.5, intervalSeconds: 4.97 },
  { level: 14, shuttles: 13, speedKmh: 15.0, intervalSeconds: 4.8  },
  { level: 15, shuttles: 13, speedKmh: 15.5, intervalSeconds: 4.65 },
  { level: 16, shuttles: 14, speedKmh: 16.0, intervalSeconds: 4.5  },
  { level: 17, shuttles: 14, speedKmh: 16.5, intervalSeconds: 4.36 },
  { level: 18, shuttles: 15, speedKmh: 17.0, intervalSeconds: 4.24 },
  { level: 19, shuttles: 15, speedKmh: 17.5, intervalSeconds: 4.11 },
  { level: 20, shuttles: 16, speedKmh: 18.0, intervalSeconds: 4.0  },
  { level: 21, shuttles: 16, speedKmh: 18.5, intervalSeconds: 3.89 },
];

/** Pre-compute cumulative shuttle totals for easy lookup */
export const STAGES_WITH_CUMULATIVE: BeepTestStage[] = (() => {
  let cumulative = 0;
  return BEEP_TEST_STAGES.map((stage) => {
    cumulative += stage.shuttles;
    return { ...stage, cumulativeShuttles: cumulative };
  });
})();

/** Total number of shuttles in the full test */
export const TOTAL_SHUTTLES = STAGES_WITH_CUMULATIVE[
  STAGES_WITH_CUMULATIVE.length - 1
].cumulativeShuttles!;

/** Total levels */
export const TOTAL_LEVELS = BEEP_TEST_STAGES.length;

/** Get stage by level number (1-indexed) */
export function getStageByLevel(level: number): BeepTestStage | undefined {
  return BEEP_TEST_STAGES.find((s) => s.level === level);
}

/** Calculate total elapsed time up to start of a given level */
export function getElapsedSecondsAtLevelStart(level: number): number {
  return BEEP_TEST_STAGES.filter((s) => s.level < level).reduce(
    (acc, s) => acc + s.shuttles * s.intervalSeconds,
    0
  );
}

/**
 * Countdown warning beeps before each shuttle start.
 * Set to 0 to disable. Max sensible value is 3.
 * Only fires if the interval is long enough.
 */
export const COUNTDOWN_BEEPS = 3;

/**
 * Number of interval seconds remaining at which to start the countdown.
 * e.g. 3.0 means "3, 2, 1" fires in the last 3 seconds of each interval.
 */
export const COUNTDOWN_START_SECONDS = 3.0;
