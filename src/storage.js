const KEY = 'cipherfun:v1';
const LEGACY_KEY = 'cryptoquest:v1'; // pre-release name; migrated on first load

const DEFAULTS = {
  schemaVersion: 1,
  completedFinales: [],
  exploredConceptNums: [],
  finishedStories: [],
  city: null,
  factCursor: {},
  settings: {
    reducedMotion: globalThis.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false,
    highContrast: false,
    lowQuality: false,
    techInspector: true,
  },
};

// The game must stay usable when storage is unavailable (private mode, policy).
function readRaw() {
  try {
    let raw = localStorage.getItem(KEY);
    if (!raw) {
      raw = localStorage.getItem(LEGACY_KEY);
      if (raw) {
        localStorage.setItem(KEY, raw);
        localStorage.removeItem(LEGACY_KEY);
      }
    }
    if (!raw) return null;
    const data = JSON.parse(raw);
    if (!data || data.schemaVersion !== 1) return null;
    delete data.completedMissionIds;
    delete data.lastMissionId;
    for (const key of ['finishedStories', 'completedFinales', 'exploredConceptNums']) {
      if (!Array.isArray(data[key])) delete data[key];
    }
    return data;
  } catch {
    return null;
  }
}

export function loadProgress() {
  const data = readRaw();
  if (!data) return structuredClone(DEFAULTS);
  return {
    ...structuredClone(DEFAULTS),
    ...data,
    factCursor: { ...data.factCursor },
    settings: { ...DEFAULTS.settings, ...(data.settings ?? {}) },
  };
}

export function saveProgress(progress) {
  try {
    localStorage.setItem(KEY, JSON.stringify(progress));
    return true;
  } catch {
    return false;
  }
}

export function resetProgress() {
  try {
    localStorage.removeItem(KEY);
    localStorage.removeItem(LEGACY_KEY);
  } catch {
    /* storage unavailable — nothing to clear */
  }
  return structuredClone(DEFAULTS);
}
