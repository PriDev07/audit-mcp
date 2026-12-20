/**
 * Find the 1-based line of a JSON object key in raw text.
 *
 * `hints` are strings (e.g. '"mcpServers"') that must appear in order before the key, so that a
 * server called "servers" or two servers with the same name in different scopes resolve sensibly.
 * Falls back to a search from the start of the file, then to line 1.
 */
export function locateKey(raw: string, key: string, hints: string[] = []): number {
  const needle = JSON.stringify(key);
  let from = 0;
  let hinted = true;
  for (const hint of hints) {
    const at = raw.indexOf(hint, from);
    if (at === -1) {
      hinted = false;
      break;
    }
    from = at + hint.length;
  }
  const index = findKey(raw, needle, hinted ? from : 0);
  return index === -1 ? 1 : lineOf(raw, index);
}

function findKey(raw: string, needle: string, from: number): number {
  let at = raw.indexOf(needle, from);
  while (at !== -1) {
    // A key is followed (after optional whitespace) by a colon; a string value is not.
    if (/^\s*:/.test(raw.slice(at + needle.length, at + needle.length + 32))) return at;
    at = raw.indexOf(needle, at + needle.length);
  }
  return -1;
}

function lineOf(raw: string, index: number): number {
  let line = 1;
  for (let i = 0; i < index; i++) if (raw.charCodeAt(i) === 10) line++;
  return line;
}
