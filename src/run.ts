import { createRequire } from 'node:module';
import { parseArgs } from 'node:util';
import { discover, resolveExplicit, type Candidate, type DiscoverOptions } from './discover.js';
import { runRules } from './engine.js';
import { loadConfig } from './parse.js';
import { renderJson } from './report/json.js';
import { renderSarif } from './report/sarif.js';
import { renderText } from './report/text.js';
import { allRules } from './rules/index.js';
import { atLeast } from './severity.js';
import type { Severity } from './types.js';

export interface Context extends DiscoverOptions {
  cwd: string;
  home: string;
  /** Whether stdout can show colors (a TTY, NO_COLOR unset). */
  color: boolean;
}

export interface RunResult {
  /** 0 clean, 1 findings at or above --fail-on, 2 usage or parse error. */
  code: 0 | 1 | 2;
  stdout: string;
  stderr: string;
}

const FAIL_LEVELS = ['low', 'medium', 'high'] as const;

export const HELP = `audit-mcp - audit MCP configuration files for security risks

Usage:
  audit-mcp [path...] [options]

With no path, audit-mcp looks for Claude Desktop, Claude Code, Cursor and VS Code
MCP configs on this machine and in the current directory. A path can be a config
file or a project directory. Nothing is executed and no network calls are made.

Options:
  --json               Print a JSON report
  --sarif              Print a SARIF 2.1.0 report (for GitHub code scanning)
  --fail-on <level>    Exit 1 if any finding is at or above low, medium or high
  --no-color           Disable colored output
  -h, --help           Show this help
  -v, --version        Show the version

Exit codes:
  0  no findings at or above --fail-on (always 0 without --fail-on)
  1  findings at or above --fail-on
  2  usage error, or a config file could not be read or parsed
`;

export function readVersion(): string {
  const require = createRequire(import.meta.url);
  return (require('../package.json') as { version: string }).version;
}

const usageError = (message: string): RunResult => ({
  code: 2,
  stdout: '',
  stderr: `audit-mcp: ${message}\nTry "audit-mcp --help".\n`,
});

export function run(argv: string[], ctx: Context): RunResult {
  let parsed;
  try {
    parsed = parseArgs({
      args: argv,
      allowPositionals: true,
      options: {
        json: { type: 'boolean' },
        sarif: { type: 'boolean' },
        'fail-on': { type: 'string' },
        'no-color': { type: 'boolean' },
        help: { type: 'boolean', short: 'h' },
        version: { type: 'boolean', short: 'v' },
      },
    });
  } catch (e) {
    return usageError(e instanceof Error ? e.message : String(e));
  }
  const { values, positionals } = parsed;
  const version = readVersion();

  if (values.help) return { code: 0, stdout: HELP, stderr: '' };
  if (values.version) return { code: 0, stdout: `${version}\n`, stderr: '' };
  if (values.json && values.sarif) return usageError('--json and --sarif cannot be combined');

  const failOn = values['fail-on'];
  if (failOn !== undefined && !(FAIL_LEVELS as readonly string[]).includes(failOn)) {
    return usageError(`--fail-on must be one of: ${FAIL_LEVELS.join(', ')} (got "${failOn}")`);
  }

  // Collect config files: explicit paths, or auto-discovery.
  let candidates: Candidate[] = [];
  if (positionals.length > 0) {
    for (const target of positionals) {
      const found = resolveExplicit(target, ctx.cwd);
      if (!found) return usageError(`path not found: ${target}`);
      candidates.push(...found);
    }
  } else {
    candidates = discover(ctx);
  }

  const configs = candidates.map((c) => loadConfig(c.path, c.source));
  const findings = runRules(configs);

  let stdout: string;
  if (values.json) stdout = renderJson(configs, findings, version);
  else if (values.sarif)
    stdout = renderSarif(configs, findings, allRules, { version, cwd: ctx.cwd });
  else {
    const color = ctx.color && !values['no-color'];
    stdout = renderText(configs, findings, { color, cwd: ctx.cwd, home: ctx.home, version });
  }

  const hadParseError = configs.some((c) => c.error);
  const failed =
    failOn !== undefined && findings.some((f) => atLeast(f.severity, failOn as Severity));
  const code = hadParseError ? 2 : failed ? 1 : 0;
  return { code, stdout, stderr: '' };
}
