// MATHEMATICAL SIMULATION — estimated attacker behavior under stated
// assumptions. Rates are hypothetical, not measured hardware performance.

export const SECONDS_PER_YEAR = 31_557_600;
export const HUMAN_LIFESPAN_YEARS = 80;
export const UNIVERSE_AGE_YEARS = 1.38e10;

export function keyspaceSize(bits) {
  return 2 ** bits;
}

// Average exhaustive-search time: half the keyspace at the given rate.
export function avgCrackSeconds(bits, guessesPerSecond) {
  return 2 ** (bits - 1) / guessesPerSecond;
}

// Probability of success with distinct guesses: min(attempts / 2^b, 1).
export function successProbability(bits, guessesPerSecond, seconds) {
  return Math.min((guessesPerSecond * seconds) / 2 ** bits, 1);
}

export function formatBig(n) {
  if (!Number.isFinite(n)) return 'infinity';
  if (n < 1e6) return Math.round(n).toLocaleString('en-US');
  const e = Math.floor(Math.log10(n));
  const m = n / 10 ** e;
  return `${m.toFixed(1)} × 10^${e}`;
}

export function humanDuration(seconds) {
  if (seconds < 1) return 'under a second';
  if (seconds < 90) return `${Math.round(seconds)} seconds`;
  const minutes = seconds / 60;
  if (minutes < 90) return `${Math.round(minutes)} minutes`;
  const hours = minutes / 60;
  if (hours < 36) return `${Math.round(hours)} hours`;
  const days = hours / 24;
  if (days < 365) return `${Math.round(days)} days`;
  const years = seconds / SECONDS_PER_YEAR;
  if (years < 1000) return `${Math.round(years).toLocaleString('en-US')} years`;
  let text = `${formatBig(years)} years`;
  if (years >= UNIVERSE_AGE_YEARS * 2) {
    text += ` (≈ ${formatBig(years / UNIVERSE_AGE_YEARS)} × the age of the universe)`;
  } else if (years >= HUMAN_LIFESPAN_YEARS * 2) {
    text += ` (≈ ${formatBig(years / HUMAN_LIFESPAN_YEARS)} human lifetimes)`;
  }
  return text;
}

export function formatProbability(p) {
  if (p >= 1) return 'guaranteed — the whole keyspace gets searched';
  if (p >= 0.001) return `${(p * 100).toFixed(1)}%`;
  if (p < 1e-18) return 'essentially zero';
  return `about 1 in ${formatBig(1 / p)}`;
}
