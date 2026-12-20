import { dirname } from 'node:path';
import { describe, expect, it } from 'vitest';
import { runRules } from '../src/engine.js';
import { parseConfig, loadConfig } from '../src/parse.js';
import { renderJson } from '../src/report/json.js';
import { renderSarif, sarifUri } from '../src/report/sarif.js';
import { renderText } from '../src/report/text.js';
import { allRules } from '../src/rules/index.js';
import { summarize } from '../src/score.js';
import { fixture } from './helpers.js';

const bad = fixture('bad', 'everything.json');
const cwd = dirname(fixture('bad', 'x'));
const configs = [loadConfig(bad, 'Test')];
const findings = runRules(configs);
const text = (color = false) =>
  renderText(configs, findings, { color, cwd, home: '/nohome', version: '9.9.9' });

interface SarifResult {
  ruleId: string;
  level: string;
  message: { text: string };
  locations: { physicalLocation: { region: { startLine: number } } }[];
}

describe('score', () => {
  it('subtracts 15/5/2 per high/medium/low and ignores info', () => {
    const f = (severity: 'high' | 'medium' | 'low' | 'info') => ({
      ruleId: 'X',
      severity,
      message: '',
      fix: '',
      line: 1,
    });
    expect(summarize([f('high'), f('medium'), f('low'), f('info')]).score).toBe(78);
    expect(summarize(Array.from({ length: 9 }, () => f('high'))).score).toBe(0);
    expect(summarize([]).score).toBe(100);
  });
});

describe('text report', () => {
  it('groups by file then server and shows fixes, summary and score', () => {
    const out = text();
    expect(out).toContain('everything.json (Test)');
    expect(out).toContain('github line 3');
    expect(out).toContain('HIGH   MCP001');
    expect(out).toContain('fix: ');
    expect(out).toMatch(/Summary: 3 high, 5 medium, 1 low \(9 findings in 1 of 1 config file\)/);
    expect(out).toContain('Score: 28/100');
  });

  it('has no ANSI codes without color and has them with color', () => {
    expect(text(false)).not.toContain('\u001b[');
    expect(text(true)).toContain('\u001b[31m');
  });

  it('shows parse errors instead of crashing', () => {
    const broken = [loadConfig(fixture('bad', 'invalid.json'), 'Test')];
    const out = renderText(broken, [], { color: false, cwd, home: '/h', version: '1' });
    expect(out).toContain('ERROR Invalid JSON');
    expect(out).toContain('results are incomplete');
    expect(out).toContain('Score: n/a');
    expect(out).not.toContain('/100');
  });

  it('keeps each parse error on one short line', () => {
    expect(broken_error()).not.toContain('\n');
    expect(broken_error().length).toBeLessThan(140);
  });

  it('explains when nothing is found', () => {
    const out = renderText([], [], { color: false, cwd, home: '/h', version: '1' });
    expect(out).toContain('No MCP config files found');
    expect(out).not.toContain('Score');
  });

  it('never contains the full secret', () => {
    expect(text()).not.toContain('abcdefghijklmnopqrstuvwxyz0123456789');
  });
});

const broken_error = () => loadConfig(fixture('bad', 'invalid.json'), 'Test').error ?? '';

describe('json report', () => {
  const report = JSON.parse(renderJson(configs, findings, '9.9.9'));

  it('has version, configs, findings and summary', () => {
    expect(report.version).toBe('9.9.9');
    expect(report.configs[0]).toMatchObject({ source: 'Test', servers: 6 });
    expect(report.findings.length).toBe(findings.length);
    expect(report.summary).toMatchObject({ high: 3, medium: 5, low: 1, score: 28 });
  });

  it('marks the summary incomplete when a config could not be parsed', () => {
    const broken = [loadConfig(fixture('bad', 'invalid.json'), 'Test')];
    expect(JSON.parse(renderJson(broken, [], '1')).summary.incomplete).toBe(true);
    expect(report.summary.incomplete).toBe(false);
  });

  it('includes file, server and line on each finding', () => {
    expect(report.findings[0]).toMatchObject({ ruleId: 'MCP001', server: 'github', line: 3 });
  });
});

describe('sarif report', () => {
  const sarif = JSON.parse(renderSarif(configs, findings, allRules, { version: '9.9.9', cwd }));
  const results = sarif.runs[0].results;

  it('is SARIF 2.1.0 with the tool and its rules', () => {
    expect(sarif.version).toBe('2.1.0');
    expect(sarif.runs[0].tool.driver.name).toBe('audit-mcp');
    expect(sarif.runs[0].tool.driver.rules).toHaveLength(9); // all but the info summary
  });

  it('points each result at the line of the server key', () => {
    const lines = Object.fromEntries(
      results.map((r: SarifResult) => [
        r.ruleId + ':' + r.message.text.split(':')[0],
        r.locations[0]!.physicalLocation.region.startLine,
      ]),
    );
    expect(lines['MCP001:github']).toBe(3);
    expect(lines['MCP007:files']).toBe(8);
    expect(lines['MCP006:installer']).toBe(12);
    expect(lines['MCP002:fetch-remote']).toBe(16);
  });

  it('uses a cwd-relative forward-slash uri', () => {
    expect(results[0].locations[0].physicalLocation.artifactLocation.uri).toBe('everything.json');
    expect(sarifUri('/other/place/a.json', '/work/repo')).toBe('file:///other/place/a.json');
  });

  it('maps severities to levels and leaves out the info summary', () => {
    const level = (id: string) => results.find((r: SarifResult) => r.ruleId === id).level;
    expect(level('MCP001')).toBe('error');
    expect(level('MCP004')).toBe('warning');
    expect(level('MCP008')).toBe('note');
    expect(results.some((r: SarifResult) => r.ruleId === 'MCP010')).toBe(false);
  });

  it('falls back to line 1 when the server key cannot be located', () => {
    // The key is written with a \u escape, so a plain text search for "café" finds nothing.
    const raw =
      '{\n  "mcpServers": {\n    "caf\\u00e9": { "url": "http://api.example.com/x" }\n  }\n}';
    const cfg = parseConfig('/tmp/a.json', 'Test', raw);
    expect(cfg.servers[0]?.name).toBe('café');
    const out = JSON.parse(
      renderSarif([cfg], runRules([cfg]), allRules, { version: '1', cwd: '/tmp' }),
    );
    const lines = out.runs[0].results.map(
      (r: SarifResult) => r.locations[0]!.physicalLocation.region.startLine,
    );
    expect(lines.length).toBeGreaterThan(0);
    expect(new Set(lines)).toEqual(new Set([1]));
  });

  it('reports unreadable configs as notifications, not results', () => {
    const broken = [loadConfig(fixture('bad', 'invalid.json'), 'Test')];
    const out = JSON.parse(renderSarif(broken, [], allRules, { version: '1', cwd }));
    expect(out.runs[0].invocations[0].toolConfigurationNotifications[0].level).toBe('error');
    expect(out.runs[0].results).toEqual([]);
  });
});
