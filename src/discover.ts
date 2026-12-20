import { statSync } from 'node:fs';
import { homedir } from 'node:os';
import { join, resolve } from 'node:path';

export interface Candidate {
  path: string;
  source: string;
}

export interface DiscoverOptions {
  cwd?: string;
  home?: string;
  platform?: NodeJS.Platform;
  env?: NodeJS.ProcessEnv;
}

const isFile = (p: string): boolean => {
  try {
    return statSync(p).isFile();
  } catch {
    return false;
  }
};

const isDir = (p: string): boolean => {
  try {
    return statSync(p).isDirectory();
  } catch {
    return false;
  }
};

/** Project-level config files, relative to a directory. */
function projectFiles(dir: string): Candidate[] {
  return [
    { path: join(dir, '.mcp.json'), source: 'Claude Code (project)' },
    { path: join(dir, '.cursor', 'mcp.json'), source: 'Cursor (project)' },
    { path: join(dir, '.vscode', 'mcp.json'), source: 'VS Code (project)' },
  ];
}

/** Every location we know about, whether or not the file exists. */
export function knownLocations(opts: DiscoverOptions = {}): Candidate[] {
  const cwd = opts.cwd ?? process.cwd();
  const home = opts.home ?? homedir();
  const platform = opts.platform ?? process.platform;
  const env = opts.env ?? process.env;

  let desktop: string;
  if (platform === 'darwin') {
    desktop = join(home, 'Library', 'Application Support', 'Claude', 'claude_desktop_config.json');
  } else if (platform === 'win32') {
    const appData = env.APPDATA ?? join(home, 'AppData', 'Roaming');
    desktop = join(appData, 'Claude', 'claude_desktop_config.json');
  } else {
    desktop = join(home, '.config', 'Claude', 'claude_desktop_config.json');
  }

  return [
    { path: desktop, source: 'Claude Desktop' },
    { path: join(home, '.claude.json'), source: 'Claude Code (user)' },
    { path: join(home, '.cursor', 'mcp.json'), source: 'Cursor (user)' },
    ...projectFiles(cwd),
  ];
}

/** Known locations that exist as files. Missing files are skipped silently. */
export function discover(opts: DiscoverOptions = {}): Candidate[] {
  return dedupe(knownLocations(opts).filter((c) => isFile(c.path)));
}

/**
 * Resolve an explicit path. A file is used as-is; a directory is searched for the
 * project-level configs. Returns undefined when the path does not exist.
 */
export function resolveExplicit(
  target: string,
  cwd: string = process.cwd(),
): Candidate[] | undefined {
  const path = resolve(cwd, target);
  if (isFile(path)) return [{ path, source: 'Explicit path' }];
  if (isDir(path)) return dedupe(projectFiles(path).filter((c) => isFile(c.path)));
  return undefined;
}

function dedupe(list: Candidate[]): Candidate[] {
  const seen = new Set<string>();
  return list.filter((c) => {
    const key = resolve(c.path);
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  });
}
