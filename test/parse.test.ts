import { describe, expect, it } from 'vitest';
import { locateKey } from '../src/locate.js';
import { loadConfig, parseConfig } from '../src/parse.js';
import { fixture } from './helpers.js';

describe('parseConfig', () => {
  it('normalizes stdio and remote entries from mcpServers', () => {
    const config = loadConfig(fixture('good', 'clean.json'), 'test');
    expect(config.error).toBeUndefined();
    expect(config.servers.map((s) => [s.name, s.kind])).toEqual([
      ['filesystem', 'stdio'],
      ['github', 'stdio'],
      ['docs', 'remote'],
    ]);
  });

  it('reads the VS Code "servers" key and tolerates comments', () => {
    const config = loadConfig(fixture('good', 'vscode-with-comments.json'), 'test');
    expect(config.error).toBeUndefined();
    expect(config.servers.map((s) => s.name)).toEqual(['memory', 'api']);
  });

  it('reports invalid JSON as an error instead of throwing', () => {
    const config = loadConfig(fixture('bad', 'invalid.json'), 'test');
    expect(config.error).toMatch(/^Invalid JSON/);
    expect(config.servers).toEqual([]);
  });

  it('reports a missing file as an error instead of throwing', () => {
    const config = loadConfig('/definitely/not/here.json', 'test');
    expect(config.error).toMatch(/^Cannot read file/);
  });

  it('rejects a non-object top level', () => {
    expect(parseConfig('x.json', 't', '[1,2]').error).toMatch(/top-level/);
  });

  it('skips entries that are neither stdio nor remote, with a warning', () => {
    const config = parseConfig('x.json', 't', '{"mcpServers":{"odd":{"foo":1},"n":5}}');
    expect(config.servers).toEqual([]);
    expect(config.warnings).toHaveLength(2);
  });

  it('reads per-project servers from a ~/.claude.json style file', () => {
    const text = JSON.stringify({
      mcpServers: { top: { command: 'node' } },
      projects: { '/work/app': { mcpServers: { inner: { command: 'node' } } } },
    });
    const config = parseConfig('.claude.json', 't', text);
    expect(config.servers.map((s) => [s.name, s.scope])).toEqual([
      ['top', 'user'],
      ['inner', 'project:/work/app'],
    ]);
  });

  it('records the line of each server key', () => {
    const config = loadConfig(fixture('good', 'clean.json'), 'test');
    expect(config.servers.map((s) => s.line)).toEqual([3, 7, 12]);
  });
});

describe('locateKey', () => {
  const raw = '{\n  "a": "servers",\n  "servers": {\n    "x": 1\n  }\n}';

  it('finds the key line, not a string value with the same text', () => {
    expect(locateKey(raw, 'servers')).toBe(3);
  });

  it('uses hints to pick the right scope', () => {
    expect(locateKey(raw, 'x', ['"servers"'])).toBe(4);
  });

  it('falls back to line 1 when the key is not present', () => {
    expect(locateKey(raw, 'missing')).toBe(1);
  });

  it('falls back to an unhinted search when a hint is missing', () => {
    expect(locateKey(raw, 'x', ['"nope"'])).toBe(4);
  });
});
