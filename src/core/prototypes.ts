/**
 * Prototipi delle funzioni: trova le funzioni definite nel file che non hanno
 * ancora un prototipo e prepara le righe da mettere in cima, prima della prima funzione.
 */
import { braceDepths, codeOnly, findFunctions, FunctionInfo, maskCode } from './cparser';

export interface PrototypePlan {
  /** le righe di prototipo, es. "int somma(int a, int b);" */
  prototypes: { name: string; text: string }[];
  /** riga (da 0) prima della quale inserire */
  line: number;
  /** testo completo da inserire (con a capo finali) */
  text: string;
}

/** Il prototipo di una funzione, scritto come la sua definizione. */
export function prototypeOf(fn: FunctionInfo): string {
  const ret = fn.returnType.replace(/\binline\b\s*/g, '').trim();
  const params = fn.params.trim() || 'void';
  const sep = ret.endsWith('*') ? '' : ' ';
  return `${ret}${sep}${fn.name}(${params});`;
}

/** Nomi che hanno gia' una dichiarazione fuori dalle funzioni: tipo nome(...); */
export function declaredFunctions(code: string): Set<string> {
  const depths = braceDepths(code);
  const names = new Set<string>();
  const re = /\b([A-Za-z_]\w*)\s*\(/g;
  let m: RegExpExecArray | null;
  while ((m = re.exec(code)) !== null) {
    if (depths[m.index] !== 0) { continue; }
    // trova la ) corrispondente
    let depth = 0;
    let i = m.index + m[0].length - 1;
    for (; i < code.length; i++) {
      if (code[i] === '(') { depth++; } else if (code[i] === ')') {
        depth--;
        if (depth === 0) { break; }
      } else if (code[i] === ';' || code[i] === '{' || code[i] === '}') { break; }
    }
    if (code[i] !== ')') { continue; }
    let j = i + 1;
    while (j < code.length && /\s/.test(code[j])) { j++; }
    if (code[j] === ';' || code[j] === ',') { names.add(m[1]); }
  }
  return names;
}

/**
 * Cosa aggiungere per avere un prototipo per ogni funzione (main esclusa).
 * Con `only` si limita a quei nomi (usato dalla correzione rapida).
 * Restituisce undefined se non manca niente.
 */
export function planPrototypes(src: string, only?: string[], eol = '\n'): PrototypePlan | undefined {
  const masked = maskCode(src);
  const code = codeOnly(masked);
  const fns = findFunctions(code);
  if (!fns.length) { return undefined; }
  const declared = declaredFunctions(code);
  const seen = new Set<string>();
  const prototypes: PrototypePlan['prototypes'] = [];
  for (const fn of fns) {
    if (fn.name === 'main' || declared.has(fn.name) || seen.has(fn.name)) { continue; }
    if (only && !only.includes(fn.name)) { continue; }
    seen.add(fn.name);
    prototypes.push({ name: fn.name, text: prototypeOf(fn) });
  }
  if (!prototypes.length) { return undefined; }

  const lines = src.split(/\r?\n/);
  const maskedLines = masked.split(/\r?\n/);
  const lineOfOffset = (off: number) => src.slice(0, off).split('\n').length - 1;

  // se ci sono gia' prototipi prima della prima funzione, si aggiungono sotto l'ultimo
  const firstStart = returnTypeStart(code, fns[0]);
  const firstLine = lineOfOffset(firstStart);
  let lastProtoLine = -1;
  for (let i = 0; i < firstLine; i++) {
    if (/^\s*[A-Za-z_][\w\s*]*\b[A-Za-z_]\w*\s*\([^()]*\)\s*;\s*$/.test(codeOnly(maskedLines[i]))) { lastProtoLine = i; }
  }
  if (lastProtoLine >= 0) {
    const line = lastProtoLine + 1;
    return { prototypes, line, text: prototypes.map((p) => p.text).join(eol) + eol };
  }

  // altrimenti: blocco nuovo subito prima della prima funzione (sopra al suo commento, se c'e')
  let line = firstLine;
  while (line > 0 && lines[line - 1].trim() && !maskedLines[line - 1].trim()) { line--; }
  const before = line > 0 && lines[line - 1].trim() ? eol : '';
  const text = `${before}// Prototipi delle funzioni${eol}${prototypes.map((p) => p.text).join(eol)}${eol}${eol}`;
  return { prototypes, line, text };
}

/** Offset da cui parte il tipo di ritorno di una funzione (es. la "i" di "int somma(...)"). */
function returnTypeStart(code: string, fn: FunctionInfo): number {
  let t = fn.offset - 1;
  while (t >= 0 && code[t] !== ';' && code[t] !== '}' && code[t] !== '{') { t--; }
  t++;
  while (t < fn.offset && /\s/.test(code[t])) { t++; }
  return t;
}
