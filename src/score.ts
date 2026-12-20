import type { Finding } from './types.js';

/** Points taken off a starting score of 100. Info findings never cost points. */
export const PENALTY = { high: 15, medium: 5, low: 2 } as const;

export interface Summary {
  high: number;
  medium: number;
  low: number;
  info: number;
  /** Findings that count against the score (everything except info). */
  total: number;
  /** 0-100, higher is better. */
  score: number;
}

export function summarize(findings: Finding[]): Summary {
  const count = (severity: Finding['severity']) =>
    findings.filter((f) => f.severity === severity).length;
  const high = count('high');
  const medium = count('medium');
  const low = count('low');
  const score = Math.max(
    0,
    100 - high * PENALTY.high - medium * PENALTY.medium - low * PENALTY.low,
  );
  return { high, medium, low, info: count('info'), total: high + medium + low, score };
}
