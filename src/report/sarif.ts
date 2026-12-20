import { isAbsolute, relative, sep } from 'node:path';
import { pathToFileURL } from 'node:url';
import type { Log } from 'sarif';
import type { Finding, ParsedConfig, Rule, Severity } from '../types.js';

const LEVEL: Record<Severity, 'error' | 'warning' | 'note'> = {
  high: 'error',
  medium: 'warning',
  low: 'note',
  info: 'note',
};

/** GitHub code scanning ranks alerts by this 0-10 score. */
const SECURITY_SEVERITY: Record<Severity, string> = {
  high: '8.0',
  medium: '5.0',
  low: '3.0',
  info: '0.0',
};

/** Repo-relative forward-slash URI when the file is under cwd (what GitHub expects), else file://. */
export function sarifUri(path: string, cwd: string): string {
  const rel = relative(cwd, path);
  if (rel && !rel.startsWith('..') && !isAbsolute(rel)) return rel.split(sep).join('/');
  return pathToFileURL(path).href;
}

/**
 * SARIF 2.1.0 for GitHub code scanning. Each result points at the line of the server's key in the
 * raw file (line 1 when it could not be located). The MCP010 info summary is left out: it is a
 * count, not an alert, and has no file location.
 */
export function renderSarif(
  configs: ParsedConfig[],
  findings: Finding[],
  rules: Rule[],
  opts: { version: string; cwd: string },
): string {
  const results = findings
    .filter((f) => f.severity !== 'info' && f.configPath)
    .map((f) => ({
      ruleId: f.ruleId,
      level: LEVEL[f.severity],
      message: { text: `${f.serverName}: ${f.message} Fix: ${f.fix}` },
      locations: [
        {
          physicalLocation: {
            artifactLocation: { uri: sarifUri(f.configPath!, opts.cwd) },
            region: { startLine: f.line },
          },
        },
      ],
    }));

  const sarif: Log = {
    $schema: 'https://json.schemastore.org/sarif-2.1.0.json',
    version: '2.1.0',
    runs: [
      {
        tool: {
          driver: {
            name: 'audit-mcp',
            version: opts.version,
            informationUri: 'https://www.npmjs.com/package/@pridev07/audit-mcp',
            rules: rules
              .filter((r) => r.severity !== 'info')
              .map((r) => ({
                id: r.id,
                shortDescription: { text: r.title },
                defaultConfiguration: { level: LEVEL[r.severity] },
                properties: {
                  tags: ['security', 'mcp'],
                  'security-severity': SECURITY_SEVERITY[r.severity],
                },
              })),
          },
        },
        invocations: [
          {
            executionSuccessful: true,
            toolConfigurationNotifications: configs
              .filter((c) => c.error)
              .map((c) => ({
                level: 'error',
                message: { text: c.error },
                locations: [
                  { physicalLocation: { artifactLocation: { uri: sarifUri(c.path, opts.cwd) } } },
                ],
              })),
          },
        ],
        results,
      },
    ],
  };
  return JSON.stringify(sarif, null, 2) + '\n';
}
