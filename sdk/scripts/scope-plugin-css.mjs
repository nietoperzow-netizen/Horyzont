import { readFileSync, writeFileSync } from 'node:fs';

const [input, scopeClass] = process.argv.slice(2);
if (!input || !scopeClass) {
  console.error('Usage: node scope-plugin-css.mjs <css-file> <scope-class>');
  process.exit(1);
}

const scope = `.${String(scopeClass).replace(/^\./, '')}`;
const RECURSE_AT_RULES = new Set([
  'layer',
  'media',
  'supports',
  'container',
  'starting-style',
  'scope',
  'document',
]);

function skipString(css, i) {
  const quote = css[i];
  i++;
  while (i < css.length) {
    if (css[i] === '\\') {
      i += 2;
      continue;
    }
    if (css[i] === quote) return i + 1;
    i++;
  }
  return i;
}

function skipComment(css, i) {
  const end = css.indexOf('*/', i + 2);
  return end === -1 ? css.length : end + 2;
}

function findBlockEnd(css, openIndex) {
  let depth = 0;
  let i = openIndex;
  while (i < css.length) {
    const ch = css[i];
    if (ch === '"' || ch === "'") {
      i = skipString(css, i);
      continue;
    }
    if (ch === '/' && css[i + 1] === '*') {
      i = skipComment(css, i);
      continue;
    }
    if (ch === '{') depth++;
    else if (ch === '}') {
      depth--;
      if (depth === 0) return i;
    }
    i++;
  }
  return css.length - 1;
}

function splitTopLevelCommas(selector) {
  const parts = [];
  let depthParen = 0;
  let depthBracket = 0;
  let current = '';
  let i = 0;
  while (i < selector.length) {
    const ch = selector[i];
    if (ch === '"' || ch === "'") {
      const end = skipString(selector, i);
      current += selector.slice(i, end);
      i = end;
      continue;
    }
    if (ch === '(') depthParen++;
    else if (ch === ')') depthParen = Math.max(0, depthParen - 1);
    else if (ch === '[') depthBracket++;
    else if (ch === ']') depthBracket = Math.max(0, depthBracket - 1);
    if (ch === ',' && depthParen === 0 && depthBracket === 0) {
      parts.push(current.trim());
      current = '';
    } else {
      current += ch;
    }
    i++;
  }
  if (current.trim()) parts.push(current.trim());
  return parts;
}

function scopeSelector(selector) {
  const parts = splitTopLevelCommas(selector);
  const scoped = [];
  for (const part of parts) {
    if (!part) continue;
    if (part === ':root' || part === ':host' || part === 'html' || part === 'body') {
      scoped.push(scope);
    } else if (part.startsWith(scope)) {
      scoped.push(part);
    } else {
      scoped.push(`${scope} ${part}`);
    }
  }
  return Array.from(new Set(scoped)).join(',');
}

function prefixRules(css) {
  let out = '';
  let i = 0;
  while (i < css.length) {
    while (i < css.length && /\s/.test(css[i])) i++;
    if (i >= css.length) break;
    if (css[i] === '/' && css[i + 1] === '*') {
      const end = skipComment(css, i);
      out += css.slice(i, end);
      i = end;
      continue;
    }
    const start = i;
    let paren = 0;
    let bracket = 0;
    while (i < css.length) {
      const ch = css[i];
      if (ch === '"' || ch === "'") {
        i = skipString(css, i);
        continue;
      }
      if (ch === '/' && css[i + 1] === '*') {
        i = skipComment(css, i);
        continue;
      }
      if (ch === '(') paren++;
      else if (ch === ')') paren = Math.max(0, paren - 1);
      else if (ch === '[') bracket++;
      else if (ch === ']') bracket = Math.max(0, bracket - 1);
      if (paren === 0 && bracket === 0 && (ch === '{' || ch === ';')) break;
      i++;
    }
    const prelude = css.slice(start, i).trim();
    if (i >= css.length) {
      out += css.slice(start);
      break;
    }
    if (css[i] === ';') {
      out += prelude + ';';
      i++;
      continue;
    }
    const close = findBlockEnd(css, i);
    const inner = css.slice(i + 1, close);
    if (prelude.startsWith('@')) {
      const atMatch = /^@([\w-]+)/.exec(prelude);
      const atName = atMatch?.[1]?.toLowerCase() ?? '';
      if (RECURSE_AT_RULES.has(atName)) {
        out += `${prelude}{${prefixRules(inner)}}`;
      } else {
        out += `${prelude}{${inner}}`;
      }
    } else {
      out += `${scopeSelector(prelude)}{${inner}}`;
    }
    i = close + 1;
  }
  return out;
}

const source = readFileSync(input, 'utf8');
const scoped = prefixRules(source);
writeFileSync(input, scoped, 'utf8');
console.log(
  `[scope-plugin-css] scoped ${input} under ${scope} (${scoped.length} bytes)`
);
