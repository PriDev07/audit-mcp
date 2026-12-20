import { isAbsolute, relative, sep } from 'node:path';

/** Short, stable path for humans: relative to cwd, else ~/..., else as given. */
export function displayPath(path: string, cwd: string, home: string): string {
  const rel = relative(cwd, path);
  if (rel && !rel.startsWith('..') && !isAbsolute(rel)) return rel.split(sep).join('/');
  const fromHome = relative(home, path);
  if (fromHome && !fromHome.startsWith('..') && !isAbsolute(fromHome)) {
    return `~/${fromHome.split(sep).join('/')}`;
  }
  return path;
}
