import { maskCode } from './cparser';

interface Frame {
  isSwitch: boolean;
  seenCase: boolean;
  caseBlock?: boolean;
}

/**
 * Reindenta un file C in base alle graffe.
 * Cambia solo gli spazi a inizio riga (e toglie quelli a fine riga),
 * quindi il codice resta identico.
 */
export function reindent(src: string, unit: string): string {
  const eol = src.includes('\r\n') ? '\r\n' : '\n';
  const lines = src.split(/\r?\n/);
  const masked = maskCode(src).split(/\r?\n/);
  const inCommentAtStart = blockCommentLineStarts(src, lines.length);

  const frames: Frame[] = [];
  let parenDepth = 0;
  let pendingSingle = false;
  let headerWasSwitch = false;
  let prevContinues = false; // riga di #define che continua con '\'
  const out: string[] = [];

  const extra = (excludeTop: boolean): number => {
    let n = 0;
    const last = excludeTop ? frames.length - 1 : frames.length;
    for (let i = 0; i < last; i++) {
      // "case 1: {" apre un blocco che sostituisce il rientro del case
      if (frames[i].isSwitch && frames[i].seenCase && !frames[i + 1]?.caseBlock) { n++; }
    }
    return n;
  };

  for (let li = 0; li < lines.length; li++) {
    const orig = lines[li];
    const trimmed = orig.trim();
    const m = (masked[li] ?? '').trim();

    if (prevContinues) {
      prevContinues = /\\\s*$/.test(orig);
      out.push(orig.replace(/\s+$/, ''));
      continue;
    }
    if (trimmed === '') {
      out.push('');
      continue;
    }
    if (inCommentAtStart[li]) {
      const level = frames.length + extra(false) + (pendingSingle ? 1 : 0);
      out.push(unit.repeat(level) + (trimmed.startsWith('*') ? ' ' : '') + trimmed);
      continue;
    }
    if (trimmed.startsWith('#')) {
      out.push(trimmed);
      prevContinues = /\\\s*$/.test(orig);
      continue;
    }

    const startsWithClose = m.startsWith('}');
    const isCase = /^(case\b|default\s*:)/.test(m);
    let level: number;
    if (parenDepth > 0) {
      level = frames.length + extra(false) + 1;
    } else if (startsWithClose) {
      level = Math.max(0, frames.length - 1) + extra(true);
    } else if (isCase && frames.length && frames[frames.length - 1].isSwitch) {
      level = frames.length + extra(true);
    } else {
      level = frames.length + extra(false);
      if (pendingSingle && m !== '' && !m.startsWith('{')) { level++; }
    }
    out.push(unit.repeat(level) + trimmed);

    if (m === '') { continue; } // riga di solo commento: non cambia lo stato

    // aggiorna lo stato leggendo il codice della riga
    const consumedSingle = pendingSingle && !m.startsWith('{');
    for (let k = 0; k < m.length; k++) {
      const c = m[k];
      if (c === '{') {
        const before = m.slice(0, k);
        frames.push({
          isSwitch: /\bswitch\b/.test(before) || (k === 0 && headerWasSwitch),
          seenCase: false,
          caseBlock: isCase && /^(case\b|default\b)[^{]*$/.test(before)
        });
      } else if (c === '}') {
        frames.pop();
      } else if (c === '(') {
        parenDepth++;
      } else if (c === ')') {
        parenDepth = Math.max(0, parenDepth - 1);
      }
    }
    if (isCase && frames.length && frames[frames.length - 1].isSwitch) {
      frames[frames.length - 1].seenCase = true;
    }
    const mh = m.replace(/^\}\s*/, '');
    headerWasSwitch = parenDepth === 0 && /^switch\b.*\)$/.test(mh);
    const isHeader = parenDepth === 0 && (/^(if|for|while|else\s+if)\b.*\)$/.test(mh) || /^(else|do)$/.test(mh));
    if (isHeader) {
      pendingSingle = true;
    } else if (consumedSingle || m.startsWith('{')) {
      pendingSingle = false;
    }
  }
  return out.join(eol);
}

/** Per ogni riga: true se inizia dentro un commento /* ... *\/ aperto prima. */
function blockCommentLineStarts(src: string, lineCount: number): boolean[] {
  const res = new Array<boolean>(lineCount).fill(false);
  let line = 0;
  let inBlock = false;
  let inString: string | null = null;
  let inLineComment = false;
  for (let i = 0; i < src.length; i++) {
    const c = src[i];
    if (c === '\n') {
      line++;
      inLineComment = false;
      inString = null;
      if (line < lineCount) { res[line] = inBlock; }
      continue;
    }
    if (inLineComment) { continue; }
    if (inBlock) {
      if (c === '*' && src[i + 1] === '/') { inBlock = false; i++; }
      continue;
    }
    if (inString) {
      if (c === '\\') { i++; continue; }
      if (c === inString) { inString = null; }
      continue;
    }
    if (c === '/' && src[i + 1] === '*') { inBlock = true; i++; continue; }
    if (c === '/' && src[i + 1] === '/') { inLineComment = true; continue; }
    if (c === '"' || c === '\'') { inString = c; }
  }
  return res;
}
