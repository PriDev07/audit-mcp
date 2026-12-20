import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';
import { run, readVersion, type Context } from '../src/run.js';
import { fixture } from './helpers.js';

const fixturesDir = fixture('x').replace(/[\\/]x$/, '');
const ctx = (over: Partial<Context> = {}): Context => ({
  cwd: fixturesDir,
  home: '/nonexistent-home',
  color: false,
  platform: 'linux',
  env: {},
  ...over,
});
const go = (args: string[], over: Partial<Context> = {}) => run(args, ctx(over));

describe('flags', () => {
  it('--help and --version exit 0', () => {
    expect(go(['--help']).stdout).toContain('Usage:');
    expect(go(['-h']).code).toBe(0);
    expect(go(['--version']).stdout).toBe(`${readVersion()}\n`);
    expect(go(['-v']).code).toBe(0);
  });

  it('rejects unknown flags, bad --fail-on, --json with --sarif and missing paths (exit 2)', () => {
    for (const args of [
      ['--bogus'],
      ['--fail-on', 'critical'],
      ['--fail-on'],
      ['--json', '--sarif'],
      ['nope.json'],
    ]) {
      const result = go(args);
      expect(result.code, args.join(' ')).toBe(2);
      expect(result.stderr).toContain('audit-mcp:');
    }
  });
});

describe('exit codes', () => {
  const bad = 'bad/everything.json';
  const medium = 'bad/medium-only.json';
  const good = 'good/clean.json';

  it('0 without --fail-on, even with findings', () => {
    expect(go([bad]).code).toBe(0);
  });

  it('1 when findings reach the --fail-on level', () => {
    expect(go([bad, '--fail-on', 'high']).code).toBe(1);
    expect(go([medium, '--fail-on', 'medium']).code).toBe(1);
    expect(go([medium, '--fail-on', 'low']).code).toBe(1);
  });

  it('0 when findings are below the --fail-on level', () => {
    expect(go([medium, '--fail-on', 'high']).code).toBe(0);
  });

  it('0 for a clean config at every level (info never fails)', () => {
    for (const level of ['low', 'medium', 'high'])
      expect(go([good, '--fail-on', level]).code).toBe(0);
  });

  it('2 for invalid JSON, and the error is reported not thrown', () => {
    const result = go(['bad/invalid.json', '--fail-on', 'high']);
    expect(result.code).toBe(2);
    expect(result.stdout).toContain('ERROR Invalid JSON');
  });
});

describe('output formats', () => {
  it('--json is valid JSON with a summary', () => {
    const report = JSON.parse(go(['bad/everything.json', '--json']).stdout);
    expect(report.summary.high).toBe(3);
  });

  it('--json still prints a report for unparseable files', () => {
    const result = go(['bad/invalid.json', '--json']);
    expect(result.code).toBe(2);
    expect(JSON.parse(result.stdout).configs[0].error).toMatch(/Invalid JSON/);
  });

  it('--sarif is valid SARIF 2.1.0 with relative uris', () => {
    const sarif = JSON.parse(go(['bad/everything.json', '--sarif']).stdout);
    expect(sarif.version).toBe('2.1.0');
    expect(sarif.runs[0].results[0].locations[0].physicalLocation.artifactLocation.uri).toBe(
      'bad/everything.json',
    );
  });

  it('--no-color removes ANSI codes even when stdout supports color', () => {
    expect(go(['bad/everything.json'], { color: true }).stdout).toContain('\u001b[');
    expect(go(['bad/everything.json', '--no-color'], { color: true }).stdout).not.toContain(
      '\u001b[',
    );
  });
});

describe('snapshots', () => {
  it('text report for a bad config', () => {
    expect(go(['bad/everything.json']).stdout.replace(readVersion(), 'X.Y.Z')).toMatchSnapshot();
  });

  it('text report for a clean config', () => {
    expect(go(['good/clean.json']).stdout.replace(readVersion(), 'X.Y.Z')).toMatchSnapshot();
  });

  it('--help', () => {
    expect(go(['--help']).stdout).toMatchSnapshot();
  });
});

describe('auto-discovery', () => {
  let dir = '';
  afterEach(() => rmSync(dir, { recursive: true, force: true }));

  it('finds a project .mcp.json in the working directory', () => {
    dir = mkdtempSync(join(tmpdir(), 'audit-mcp-cli-'));
    writeFileSync(
      join(dir, '.mcp.json'),
      '{"mcpServers":{"x":{"command":"npx","args":["-y","pkg"]}}}',
    );
    const result = run([], ctx({ cwd: dir, home: join(dir, 'home') }));
    expect(result.stdout).toContain('.mcp.json (Claude Code (project))');
    expect(result.stdout).toContain('MCP004');
  });

  it('finds user-level configs under home and survives missing ones', () => {
    dir = mkdtempSync(join(tmpdir(), 'audit-mcp-cli-'));
    mkdirSync(join(dir, 'home', '.cursor'), { recursive: true });
    mkdirSync(join(dir, 'proj'));
    writeFileSync(join(dir, 'home', '.cursor', 'mcp.json'), '{"mcpServers":{}}');
    const result = run([], ctx({ cwd: join(dir, 'proj'), home: join(dir, 'home') }));
    expect(result.stdout).toContain('~/.cursor/mcp.json (Cursor (user))');
    expect(result.code).toBe(0);
  });

  it('says so and exits 0 when nothing is found', () => {
    dir = mkdtempSync(join(tmpdir(), 'audit-mcp-cli-'));
    const result = run([], ctx({ cwd: dir, home: dir }));
    expect(result.stdout).toContain('No MCP config files found');
    expect(result.code).toBe(0);
  });
});
