import { describe, expect, it } from 'vitest';
import { mcp004 } from '../../src/rules/mcp004-unpinned-package.js';
import { mcp005 } from '../../src/rules/mcp005-auto-confirm.js';
import { remote, stdio } from '../helpers.js';
import { check } from './run.js';

const run = (command: string, args: string[]) => stdio({ command, args });

describe('MCP004 unpinned package', () => {
  it('flags npx without a version', () => {
    const [hit] = check(mcp004, run('npx', ['-y', 'some-mcp']));
    expect(hit?.message).toContain('some-mcp');
    expect(hit?.message).toContain('compromised');
  });

  it('flags scoped packages, @latest and loose ranges', () => {
    expect(check(mcp004, run('npx', ['@scope/pkg']))).toHaveLength(1);
    expect(check(mcp004, run('npx', ['@scope/pkg@latest']))).toHaveLength(1);
    expect(check(mcp004, run('npx', ['pkg@^1.2.3']))).toHaveLength(1);
    expect(check(mcp004, run('npx', ['pkg@1']))).toHaveLength(1);
  });

  it('accepts exact versions', () => {
    expect(check(mcp004, run('npx', ['-y', 'pkg@1.2.3']))).toEqual([]);
    expect(check(mcp004, run('npx', ['@scope/pkg@2025.1.14']))).toEqual([]);
    expect(check(mcp004, run('npx', ['pkg@1.0.0-beta.1']))).toEqual([]);
  });

  it('handles uvx and bunx', () => {
    expect(check(mcp004, run('uvx', ['mcp-server-git']))).toHaveLength(1);
    expect(check(mcp004, run('uvx', ['mcp-server-git==1.2.3']))).toEqual([]);
    expect(check(mcp004, run('uvx', ['mcp-server-git@1.2.3']))).toEqual([]);
    expect(check(mcp004, run('uvx', ['--from', 'pkg>=1.0', 'cmd']))).toHaveLength(1);
    expect(check(mcp004, run('bunx', ['pkg']))).toHaveLength(1);
  });

  it('looks through a cmd /c wrapper', () => {
    expect(check(mcp004, run('cmd', ['/c', 'npx', '-y', 'pkg']))).toHaveLength(1);
    expect(check(mcp004, run('cmd', ['/c', 'npx pkg@1.2.3']))).toEqual([]);
  });

  it('ignores local paths, git URLs and non-runner commands', () => {
    expect(check(mcp004, run('npx', ['./local-server']))).toEqual([]);
    expect(check(mcp004, run('npx', ['github:user/repo']))).toEqual([]);
    expect(check(mcp004, run('node', ['server.js']))).toEqual([]);
    expect(check(mcp004, remote())).toEqual([]);
  });

  it('does not mistake server arguments for the package', () => {
    expect(check(mcp004, run('npx', ['pkg@1.2.3', '--port', '3000', 'other']))).toEqual([]);
  });
});

describe('MCP005 auto-confirm flags', () => {
  it('flags -y and --yes before the package', () => {
    expect(check(mcp005, run('npx', ['-y', 'pkg@1.0.0']))).toHaveLength(1);
    expect(check(mcp005, run('npx', ['--yes', 'pkg@1.0.0']))).toHaveLength(1);
    expect(check(mcp005, run('cmd', ['/c', 'npx', '-y', 'pkg@1.0.0']))).toHaveLength(1);
  });

  it('does not flag a -y that belongs to the server after the package', () => {
    expect(check(mcp005, run('npx', ['pkg@1.0.0', '-y']))).toEqual([]);
  });

  it('does not flag runs without the flag', () => {
    expect(check(mcp005, run('npx', ['pkg@1.0.0']))).toEqual([]);
    expect(check(mcp005, run('node', ['-y']))).toEqual([]);
  });

  it('fires together with MCP004 on a plain `npx -y pkg` (two different problems)', () => {
    const server = run('npx', ['-y', 'pkg']);
    expect(check(mcp004, server)).toHaveLength(1);
    expect(check(mcp005, server)).toHaveLength(1);
  });
});
