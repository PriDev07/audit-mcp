import type { StdioServer } from '../types.js';

/** `${VAR}`, `$VAR` and `%VAR%` are references to a value stored elsewhere, not literals. */
const REFERENCE = /\$\{[^}]*\}|\$[A-Za-z_][A-Za-z0-9_]*|%[A-Za-z_][A-Za-z0-9_]*%/g;

export const stripReferences = (value: string): string => value.replace(REFERENCE, '');

/** Lower-case program name without directory or Windows extension: "C:\x\NPX.CMD" -> "npx". */
export function programName(command: string): string {
  const base =
    command
      .trim()
      .replace(/^["']|["']$/g, '')
      .split(/[\\/]/)
      .pop() ?? '';
  return base.toLowerCase().replace(/\.(exe|cmd|bat|ps1)$/, '');
}

export interface Invocation {
  program: string;
  args: string[];
}

/** The program that really runs, looking through a `cmd /c` wrapper (common on Windows). */
export function effectiveInvocation(server: StdioServer): Invocation {
  const program = programName(server.command);
  if (program === 'cmd') {
    const at = server.args.findIndex((a) => /^\/[ck]$/i.test(a));
    if (at !== -1) {
      let rest = server.args.slice(at + 1);
      if (rest.length === 1) rest = rest[0]!.trim().split(/\s+/);
      const [first, ...args] = rest;
      if (first) return { program: programName(first), args };
    }
  }
  return { program, args: server.args };
}

const RUNNERS = new Set(['npx', 'uvx', 'bunx']);

export interface RunnerInfo {
  runner: string;
  /** The `-y` / `--yes` token, if present before the package. */
  autoConfirm?: string;
  /** Package spec as written, e.g. "@scope/pkg@1.2.3" or "mcp-server-git==1.0". */
  spec?: string;
}

/** Describe an npx/uvx/bunx launch, or undefined if the server is not one. */
export function runnerInfo(server: StdioServer): RunnerInfo | undefined {
  const { program, args } = effectiveInvocation(server);
  if (!RUNNERS.has(program)) return undefined;
  const info: RunnerInfo = { runner: program };
  for (let i = 0; i < args.length; i++) {
    const token = args[i]!;
    if (token === '-y' || token === '--yes') {
      info.autoConfirm ??= token;
    } else if (['-p', '--package', '--from'].includes(token) && args[i + 1] !== undefined) {
      info.spec ??= args[++i];
    } else if (/^--(package|from)=/.test(token)) {
      info.spec ??= token.slice(token.indexOf('=') + 1);
    } else if (!token.startsWith('-')) {
      info.spec ??= token; // first positional: the package (or the command, after -p)
      break; // everything after belongs to the server itself
    }
  }
  return info;
}

/** True for specs that are not registry packages (paths, URLs, git, `user/repo`). */
export function isNonRegistry(spec: string): boolean {
  return (
    /^[./~]/.test(spec) ||
    /^[A-Za-z]:[\\/]/.test(spec) ||
    /^(git\+|file:|github:|https?:)/.test(spec) ||
    (!spec.startsWith('@') && spec.includes('/'))
  );
}

/** Split "pkg@1.2.3", "@scope/pkg@1.2.3" or "pkg==1.2.3" into name and version. */
export function splitSpec(spec: string): { name: string; version?: string } {
  const eq = spec.indexOf('==');
  if (eq > 0) return { name: spec.slice(0, eq), version: spec.slice(eq + 2) };
  const at = spec.indexOf('@', 1);
  if (at > 0) return { name: spec.slice(0, at), version: spec.slice(at + 1) };
  return { name: spec.split(/[<>=!~]/)[0] ?? spec };
}

/** Exact versions only: npm needs 1.2.3 (or a prerelease); uvx also accepts 1.2 and 1.2rc1. */
export function isExactVersion(version: string, runner: string): boolean {
  const re =
    runner === 'uvx'
      ? /^\d+(\.\d+){1,3}([.-]?(a|b|rc|post|dev)\d*)?$/
      : /^\d+\.\d+\.\d+(-[0-9A-Za-z.-]+)?(\+[0-9A-Za-z.-]+)?$/;
  return re.test(version);
}
