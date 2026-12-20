import type { Severity } from './types.js';

const RANK: Record<Severity, number> = { info: 0, low: 1, medium: 2, high: 3 };

export const severityRank = (s: Severity): number => RANK[s];

export const atLeast = (s: Severity, threshold: Severity): boolean =>
  severityRank(s) >= severityRank(threshold);
