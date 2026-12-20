import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { discover, knownLocations, resolveExplicit } from '../src/discover.js';

let dir: string;
beforeEach(() => {
  dir = mkdtempSync(join(tmpdir(), 'audit-mcp-'));
});
afterEach(() => rmSync(dir, { recursive: true, force: true }));

const touch = (...parts: string[]) => {
  const path = join(dir, ...parts);
  mkdirSync(join(path, '..'), { recursive: true });
  writeFileSync(path, '{}');
  return path;
};

describe('knownLocations', () => {
  it('uses the macOS Application Support path', () => {
    const paths = knownLocations({ home: '/h', cwd: '/p', platform: 'darwin' }).map((c) => c.path);
    expect(paths).toContain('/h/Library/Application Support/Claude/claude_desktop_config.json');
  });

  it('uses %APPDATA% on Windows', () => {
    const paths = knownLocations({
      home: 'C:\\Users\\a',
      cwd: '/p',
      platform: 'win32',
      env: { APPDATA: '/appdata' },
    }).map((c) => c.path);
    expect(paths).toContain('/appdata/Claude/claude_desktop_config.json');
  });

  it('uses ~/.config on Linux', () => {
    const paths = knownLocations({ home: '/h', cwd: '/p', platform: 'linux' }).map((c) => c.path);
    expect(paths).toContain('/h/.config/Claude/claude_desktop_config.json');
  });
});

describe('discover', () => {
  it('returns only files that exist and ignores the rest', () => {
    const cursor = touch('home', '.cursor', 'mcp.json');
    const project = touch('proj', '.mcp.json');
    const found = discover({
      home: join(dir, 'home'),
      cwd: join(dir, 'proj'),
      platform: 'linux',
    });
    expect(found.map((c) => c.path).sort()).toEqual([cursor, project].sort());
  });

  it('does not list a file twice when cwd is the home directory', () => {
    touch('home', '.cursor', 'mcp.json');
    const found = discover({ home: join(dir, 'home'), cwd: join(dir, 'home'), platform: 'linux' });
    expect(found.filter((c) => c.path.endsWith('mcp.json'))).toHaveLength(1);
  });

  it('returns an empty list when nothing exists', () => {
    expect(discover({ home: dir, cwd: dir, platform: 'linux' })).toEqual([]);
  });
});

describe('resolveExplicit', () => {
  it('accepts a file path', () => {
    const file = touch('custom.json');
    expect(resolveExplicit(file)?.[0]?.path).toBe(file);
  });

  it('searches a directory for project configs', () => {
    const file = touch('proj', '.vscode', 'mcp.json');
    expect(resolveExplicit(join(dir, 'proj'))?.map((c) => c.path)).toEqual([file]);
  });

  it('returns undefined for a missing path', () => {
    expect(resolveExplicit(join(dir, 'nope.json'))).toBeUndefined();
  });
});
