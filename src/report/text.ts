import { summarize, PENALTY } from '../score.js';
import type { Finding, ParsedConfig, Severity } from '../types.js';
import { displayPath } from './paths.js';

export interface TextOptions {
  color: boolean;
  cwd: string;
  home: string;
  version: string;
}

const CODES: Record<Severity | 'bold' | 'dim' | 'red', string> = {
  high: '31',
  medium: '33',
  low: '36',
  info: '34',
  bold: '1',
  dim: '2',
  red: '31',
};

export function renderText(
  configs: ParsedConfig[],
  findings: Finding[],
  opts: TextOptions,
): string {
  const paint = (style: keyof typeof CODES, text: string) =>
    opts.color ? `\u001b[${CODES[style]}m${text}\u001b[0m` : text;
  const out: string[] = [paint('bold', `audit-mcp ${opts.version}`), ''];

  if (configs.length === 0) {
    out.push('No MCP config files found.', 'Pass a path explicitly: audit-mcp <path>');
    return out.join('\n') + '\n'; // nothing was checked, so no score
  }

  for (const config of configs) {
    const shown = displayPath(config.path, opts.cwd, opts.home);
    out.push(`${paint('bold', shown)} ${paint('dim', `(${config.source})`)}`);
    if (config.error) out.push(`  ${paint('red', 'ERROR')} ${config.error}`);
    for (const warning of config.warnings) out.push(`  ${paint('dim', `note: ${warning}`)}`);

    const own = findings.filter((f) => f.configPath === config.path);
    if (own.length === 0 && !config.error) out.push(`  ${paint('dim', 'no findings')}`);

    let lastGroup = '';
    for (const f of own) {
      const group = `${f.serverName}:${f.line}`;
      if (group !== lastGroup) {
        out.push(`  ${paint('bold', f.serverName ?? '(file)')} ${paint('dim', `line ${f.line}`)}`);
        lastGroup = group;
      }
      out.push(
        `    ${paint(f.severity, f.severity.toUpperCase().padEnd(6))} ${f.ruleId}  ${f.message}`,
        `    ${' '.repeat(6)} ${' '.repeat(f.ruleId.length)}  ${paint('dim', `fix: ${f.fix}`)}`,
      );
    }
    out.push('');
  }

  const s = summarize(findings);
  for (const info of findings.filter((f) => f.severity === 'info')) {
    out.push(paint('info', `info: ${info.message}`));
  }
  const withFindings = new Set(findings.filter((f) => f.configPath).map((f) => f.configPath)).size;
  const parts = [
    s.high && paint('high', `${s.high} high`),
    s.medium && paint('medium', `${s.medium} medium`),
    s.low && paint('low', `${s.low} low`),
  ].filter(Boolean);
  const scope = `${configs.length} config file${configs.length === 1 ? '' : 's'}`;
  const unreadable = configs.filter((c) => c.error).length;
  let detail = `in ${scope}`;
  if (s.total > 0) {
    detail = `(${s.total} finding${s.total === 1 ? '' : 's'} in ${withFindings} of ${scope})`;
  }
  if (unreadable > 0)
    detail += ` - ${unreadable} could not be read or parsed, so results are incomplete`;
  const formula = `(100 minus ${PENALTY.high} per high, ${PENALTY.medium} per medium, ${PENALTY.low} per low)`;
  out.push(
    `Summary: ${parts.length ? parts.join(', ') : 'no findings'} ${detail}`,
    // A score would imply the unreadable files are clean, which we cannot know.
    unreadable > 0 ? 'Score: n/a' : `Score: ${s.score}/100 ${paint('dim', formula)}`,
    paint('dim', 'Static analysis only: this cannot tell you whether a server is malicious.'),
  );
  return out.join('\n') + '\n';
}
