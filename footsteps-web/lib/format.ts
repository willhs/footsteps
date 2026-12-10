// Shared formatting utilities for the Humans Globe frontend

// Format population counts into human‑readable strings. Two significant figures below ten of a unit (4.6M, not 5M), so the
// counter agrees with the time bar's "~4.6 million people".
export function formatPopulation(pop: number): string {
  const unit = (n: number, size: number, suffix: string) => {
    const v = n / size;
    return `${(v < 9.95 ? Math.round(v * 10) / 10 : Math.round(v)).toLocaleString()}${suffix} people`;
  };
  if (pop >= 1_000_000_000) return unit(pop, 1_000_000_000, 'B');
  if (pop >= 1_000_000) return unit(pop, 1_000_000, 'M');
  if (pop >= 1_000) return unit(pop, 1_000, 'K');
  return `${Math.round(pop).toLocaleString()} people`;
}

// Format historical years for display
export function formatYear(year: number): string {
  if (year < 0) {
    return `${Math.abs(year)} BC`;
  }
  if (year === 0) {
    return '1 CE';
  }
  return `${year} CE`;
}
