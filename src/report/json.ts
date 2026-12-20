import { summarize } from '../score.js';
import type { Finding, ParsedConfig } from '../types.js';

/** Machine-readable report. Paths are absolute; secrets are already masked in messages. */
export function renderJson(configs: ParsedConfig[], findings: Finding[], version: string): string {
  const report = {
    tool: 'audit-mcp',
    version,
    configs: configs.map((c) => ({
      path: c.path,
      source: c.source,
      servers: c.servers.length,
      ...(c.error ? { error: c.error } : {}),
      ...(c.warnings.length ? { warnings: c.warnings } : {}),
    })),
    findings: findings.map((f) => ({
      ruleId: f.ruleId,
      severity: f.severity,
      message: f.message,
      fix: f.fix,
      file: f.configPath ?? null,
      server: f.serverName ?? null,
      line: f.line,
    })),
    summary: { ...summarize(findings), incomplete: configs.some((c) => c.error !== undefined) },
  };
  return JSON.stringify(report, null, 2) + '\n';
}
