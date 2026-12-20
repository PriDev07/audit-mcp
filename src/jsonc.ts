/**
 * Parse JSON, tolerating a BOM and `//` / `/* *\/` comments (VS Code's mcp.json allows them).
 * Strict JSON is tried first, so well-formed files never go through the comment stripper.
 */
export function parseJsonLenient(text: string): unknown {
  const clean = text.charCodeAt(0) === 0xfeff ? text.slice(1) : text;
  try {
    return JSON.parse(clean);
  } catch (strictError) {
    try {
      return JSON.parse(stripComments(clean));
    } catch {
      throw strictError;
    }
  }
}

function stripComments(text: string): string {
  let out = '';
  let inString = false;
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    const next = text[i + 1];
    if (inString) {
      out += c;
      if (c === '\\') out += text[++i] ?? '';
      else if (c === '"') inString = false;
    } else if (c === '"') {
      inString = true;
      out += c;
    } else if (c === '/' && next === '/') {
      while (i < text.length && text[i] !== '\n') i++;
      out += '\n';
    } else if (c === '/' && next === '*') {
      i += 2;
      while (i < text.length && !(text[i] === '*' && text[i + 1] === '/')) {
        if (text[i] === '\n') out += '\n'; // keep line numbers stable
        i++;
      }
      i++;
    } else {
      out += c;
    }
  }
  return out;
}
