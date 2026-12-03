/**
 * Colorful C - analizzatore C leggero.
 * Non e' un compilatore: usa euristiche semplici e robuste, pensate per
 * i programmi che scrive chi sta imparando il C.
 * Nessuna dipendenza da VS Code, cosi' si puo' testare con node.
 */

export const C_KEYWORDS = new Set([
  'auto', 'break', 'case', 'char', 'const', 'continue', 'default', 'do', 'double', 'else', 'enum',
  'extern', 'float', 'for', 'goto', 'if', 'inline', 'int', 'long', 'register', 'restrict', 'return',
  'short', 'signed', 'sizeof', 'static', 'struct', 'switch', 'typedef', 'union', 'unsigned', 'void',
  'volatile', 'while', '_Bool', '_Complex', '_Imaginary', '_Alignas', '_Alignof', '_Atomic',
  '_Generic', '_Noreturn', '_Static_assert', '_Thread_local', 'bool', 'true', 'false', 'NULL'
]);

export const BASE_TYPES = [
  'void', 'char', 'short', 'int', 'long', 'float', 'double', 'signed', 'unsigned', '_Bool', 'bool',
  'size_t', 'ssize_t', 'FILE', 'time_t', 'clock_t', 'ptrdiff_t', 'wchar_t',
  'int8_t', 'int16_t', 'int32_t', 'int64_t', 'uint8_t', 'uint16_t', 'uint32_t', 'uint64_t',
  'intptr_t', 'uintptr_t'
];

const QUALIFIERS = ['const', 'volatile', 'static', 'extern', 'register', 'auto', 'restrict', 'inline'];

const IDENT_RE = /^[A-Za-z_]\w*$/;

export function isIdentifier(name: string): boolean {
  return IDENT_RE.test(name);
}

/**
 * Restituisce una copia del sorgente, lunga uguale, in cui commenti,
 * stringhe, caratteri e percorsi degli #include <...> sono sostituiti da spazi.
 * Gli a capo restano al loro posto, quindi righe e posizioni coincidono.
 */
export function maskCode(src: string): string {
  const out = src.split('');
  const n = src.length;
  let i = 0;
  while (i < n) {
    const c = src[i];
    const next = src[i + 1];
    if (c === '/' && next === '/') {
      while (i < n && src[i] !== '\n') {
        if (src[i] !== '\r') { out[i] = ' '; }
        i++;
      }
      continue;
    }
    if (c === '/' && next === '*') {
      out[i] = ' ';
      out[i + 1] = ' ';
      i += 2;
      while (i < n && !(src[i] === '*' && src[i + 1] === '/')) {
        if (src[i] !== '\n' && src[i] !== '\r') { out[i] = ' '; }
        i++;
      }
      if (i < n) {
        out[i] = ' ';
        out[i + 1] = ' ';
        i += 2;
      }
      continue;
    }
    if (c === '"' || c === '\'') {
      const quote = c;
      out[i] = ' ';
      i++;
      while (i < n && src[i] !== quote && src[i] !== '\n') {
        if (src[i] === '\\' && i + 1 < n && src[i + 1] !== '\n') {
          out[i] = ' ';
          out[i + 1] = ' ';
          i += 2;
          continue;
        }
        if (src[i] !== '\r') { out[i] = ' '; }
        i++;
      }
      if (i < n && src[i] === quote) {
        out[i] = ' ';
        i++;
      }
      continue;
    }
    if (c === '#' && atLineStart(src, i)) {
      const m = /^#[ \t]*include[ \t]*<[^>\n]*>/.exec(src.slice(i, i + 400));
      if (m) {
        const lt = m[0].indexOf('<');
        for (let k = i + lt; k < i + m[0].length; k++) { out[k] = ' '; }
        i += m[0].length;
        continue;
      }
    }
    i++;
  }
  return out.join('');
}

function atLineStart(src: string, i: number): boolean {
  let j = i - 1;
  while (j >= 0 && (src[j] === ' ' || src[j] === '\t')) { j--; }
  return j < 0 || src[j] === '\n';
}

/** Come maskCode, ma cancella anche le righe del preprocessore (#include, #define...). */
export function codeOnly(masked: string): string {
  return masked.replace(/^[ \t]*#.*(?:\\\r?\n.*)*$/gm, (m) => m.replace(/[^\r\n]/g, ' '));
}

/** Numero di riga (da 0) di un offset. */
export function lineOf(src: string, offset: number): number {
  let line = 0;
  for (let i = 0; i < offset && i < src.length; i++) {
    if (src.charCodeAt(i) === 10) { line++; }
  }
  return line;
}

/** Crea una funzione veloce offset -> {line, character}. */
export function positionFinder(src: string): (offset: number) => { line: number; character: number } {
  const starts: number[] = [0];
  for (let i = 0; i < src.length; i++) {
    if (src.charCodeAt(i) === 10) { starts.push(i + 1); }
  }
  return (offset: number) => {
    let lo = 0;
    let hi = starts.length - 1;
    while (lo < hi) {
      const mid = (lo + hi + 1) >> 1;
      if (starts[mid] <= offset) { lo = mid; } else { hi = mid - 1; }
    }
    return { line: lo, character: offset - starts[lo] };
  };
}

/** Offset di tutte le occorrenze della parola `name` nel codice (non in commenti o stringhe). */
export function findOccurrences(masked: string, name: string): number[] {
  if (!isIdentifier(name)) { return []; }
  const re = new RegExp(`(?<![\\w$])${name}(?![\\w$])`, 'g');
  const result: number[] = [];
  let m: RegExpExecArray | null;
  while ((m = re.exec(masked)) !== null) {
    result.push(m.index);
  }
  return result;
}

/** Vero se nel punto `offset` del sorgente c'e' codice vero (non commento/stringa). */
export function isCodeAt(src: string, masked: string, offset: number): boolean {
  if (offset < 0 || offset >= src.length) { return false; }
  return masked[offset] === src[offset];
}

/** Profondita' delle graffe { } per ogni posizione del codice mascherato. */
export function braceDepths(code: string): Uint16Array {
  const depths = new Uint16Array(code.length + 1);
  let depth = 0;
  for (let i = 0; i < code.length; i++) {
    const c = code[i];
    if (c === '}') { depth = Math.max(0, depth - 1); }
    depths[i] = depth;
    if (c === '{') { depth++; }
  }
  depths[code.length] = depth;
  return depths;
}

/** Profondita' delle parentesi tonde ( ) per ogni posizione. */
export function parenDepths(code: string): Uint16Array {
  const depths = new Uint16Array(code.length + 1);
  let depth = 0;
  for (let i = 0; i < code.length; i++) {
    const c = code[i];
    if (c === ')') { depth = Math.max(0, depth - 1); }
    depths[i] = depth;
    if (c === '(') { depth++; }
    if (c === ';' || c === '{' || c === '}') {
      // un ; o una graffa chiudono sempre eventuali parentesi rimaste aperte per errore,
      // tranne dentro l'intestazione di un for
      if (c !== ';') { depth = 0; }
    }
  }
  depths[code.length] = depth;
  return depths;
}

function matchForward(code: string, openIndex: number, open: string, close: string): number {
  let depth = 0;
  for (let i = openIndex; i < code.length; i++) {
    if (code[i] === open) { depth++; } else if (code[i] === close) {
      depth--;
      if (depth === 0) { return i; }
    }
  }
  return code.length - 1;
}

function matchBackward(code: string, closeIndex: number, open: string, close: string): number {
  let depth = 0;
  for (let i = closeIndex; i >= 0; i--) {
    if (code[i] === close) { depth++; } else if (code[i] === open) {
      depth--;
      if (depth === 0) { return i; }
    }
  }
  return -1;
}

export interface FunctionInfo {
  name: string;
  returnType: string;
  params: string;
  /** offset del nome */
  offset: number;
  paramsStart: number;
  paramsEnd: number;
  bodyStart: number;
  bodyEnd: number;
}

/** Trova le definizioni di funzione (quelle con il corpo { ... }). */
export function findFunctions(code: string): FunctionInfo[] {
  const result: FunctionInfo[] = [];
  let depth = 0;
  for (let i = 0; i < code.length; i++) {
    const c = code[i];
    if (c === '{') {
      if (depth === 0) {
        const fn = functionHeaderBefore(code, i);
        if (fn) {
          const end = matchForward(code, i, '{', '}');
          result.push({ ...fn, bodyStart: i, bodyEnd: end });
        }
      }
      depth++;
    } else if (c === '}') {
      depth = Math.max(0, depth - 1);
    }
  }
  return result;
}

function functionHeaderBefore(code: string, braceIndex: number): Omit<FunctionInfo, 'bodyStart' | 'bodyEnd'> | undefined {
  let j = braceIndex - 1;
  while (j >= 0 && /\s/.test(code[j])) { j--; }
  if (code[j] !== ')') { return undefined; }
  const paramsEnd = j;
  const paramsStart = matchBackward(code, j, '(', ')');
  if (paramsStart < 0) { return undefined; }
  let k = paramsStart - 1;
  while (k >= 0 && /\s/.test(code[k])) { k--; }
  const nameEnd = k + 1;
  while (k >= 0 && /\w/.test(code[k])) { k--; }
  const name = code.slice(k + 1, nameEnd);
  if (!isIdentifier(name) || C_KEYWORDS.has(name)) { return undefined; }
  // il tipo di ritorno va dalla fine dell'istruzione precedente al nome
  let t = k;
  while (t >= 0 && code[t] !== ';' && code[t] !== '}' && code[t] !== '{') { t--; }
  const returnType = code.slice(t + 1, k + 1).replace(/\s+/g, ' ').trim();
  if (!returnType) { return undefined; }
  return {
    name,
    returnType,
    params: code.slice(paramsStart + 1, paramsEnd).replace(/\s+/g, ' ').trim(),
    offset: k + 1,
    paramsStart,
    paramsEnd
  };
}

export interface StructInfo {
  name?: string;
  aliases: string[];
  bodyStart: number;
  bodyEnd: number;
  kind: 'struct' | 'union' | 'enum';
}

/** Trova le definizioni di struct/union/enum, con eventuale nome typedef. */
export function findStructs(code: string): StructInfo[] {
  const result: StructInfo[] = [];
  const re = /\b(struct|union|enum)\b\s*([A-Za-z_]\w*)?\s*\{/g;
  let m: RegExpExecArray | null;
  while ((m = re.exec(code)) !== null) {
    const bodyStart = m.index + m[0].length - 1;
    const bodyEnd = matchForward(code, bodyStart, '{', '}');
    const aliases: string[] = [];
    // typedef struct X { ... } Alias;
    const before = code.slice(Math.max(0, m.index - 40), m.index);
    if (/\btypedef\s*$/.test(before)) {
      const after = /^\s*([^;]*);/.exec(code.slice(bodyEnd + 1));
      if (after) {
        for (const part of after[1].split(',')) {
          const nm = part.replace(/[*\s]/g, '');
          if (isIdentifier(nm)) { aliases.push(nm); }
        }
      }
    }
    result.push({ name: m[2], aliases, bodyStart, bodyEnd, kind: m[1] as StructInfo['kind'] });
  }
  return result;
}

/** Nomi definiti con typedef (typedef int Numero; typedef struct {...} Punto;). */
export function findTypedefNames(code: string): string[] {
  const names = new Set<string>();
  const re = /\btypedef\b/g;
  let m: RegExpExecArray | null;
  while ((m = re.exec(code)) !== null) {
    let depth = 0;
    let i = m.index + 7;
    for (; i < code.length; i++) {
      const c = code[i];
      if (c === '{') { depth++; } else if (c === '}') { depth--; } else if (c === ';' && depth <= 0) { break; }
    }
    const stmt = code.slice(m.index, i);
    // ultimo identificatore fuori dalle graffe
    const tail = stmt.slice(stmt.lastIndexOf('}') + 1);
    const ids = tail.match(/[A-Za-z_]\w*/g);
    if (ids && ids.length) {
      const last = ids[ids.length - 1];
      if (!C_KEYWORDS.has(last)) { names.add(last); }
    }
  }
  return [...names];
}

export type VariableKind = 'globale' | 'locale' | 'parametro' | 'campo';

export interface VariableInfo {
  name: string;
  /** tipo come scritto, es. "unsigned int", "struct Punto", "char" */
  baseType: string;
  /** numero di asterischi */
  pointer: number;
  /** dimensioni degli array, es. ["10"] per int v[10] */
  dims: string[];
  /** tipo leggibile completo, es. "char *", "int[10]" */
  type: string;
  offset: number;
  kind: VariableKind;
  /** per i campi: la struct a cui appartengono */
  owner?: StructInfo;
  /** funzione che contiene la dichiarazione (locali e parametri) */
  fn?: FunctionInfo;
}

/** Trova le dichiarazioni di variabili, parametri e campi di struct. */
export function findVariables(code: string): VariableInfo[] {
  const typedefs = findTypedefNames(code);
  const typeWords = [...BASE_TYPES, ...typedefs].map(escapeRe).join('|');
  const quals = QUALIFIERS.join('|');
  const headRe = new RegExp(
    `(?:^|(?<=[;{}(,]))\\s*((?:(?:${quals})\\s+)*(?:(?:struct|union|enum)\\s+[A-Za-z_]\\w*|(?:(?:${typeWords})(?![\\w$])\\s*)+)(?:\\s*\\bconst\\b)?)`,
    'g'
  );
  const functions = findFunctions(code);
  const structs = findStructs(code);
  const depths = braceDepths(code);
  const parens = parenDepths(code);
  const result: VariableInfo[] = [];
  let m: RegExpExecArray | null;
  while ((m = headRe.exec(code)) !== null) {
    const typeText = m[1].replace(/\s+/g, ' ').trim();
    let i = m.index + m[0].length;
    const baseType = typeText.split(' ').filter((w) => !QUALIFIERS.includes(w) || w === 'const').join(' ')
      .replace(/^const /, '').replace(/ const$/, '').trim();
    // lista di dichiaratori: a, *b = 3, c[10]
    for (;;) {
      let pointer = 0;
      for (;;) {
        while (i < code.length && /\s/.test(code[i])) { i++; }
        if (code[i] === '*') { pointer++; i++; continue; }
        const q = /^(const|volatile|restrict)\b/.exec(code.slice(i, i + 9));
        if (q) { i += q[0].length; continue; }
        break;
      }
      const idm = /^[A-Za-z_]\w*/.exec(code.slice(i, i + 200));
      if (!idm) { break; }
      const name = idm[0];
      if (C_KEYWORDS.has(name) || BASE_TYPES.includes(name) || typedefs.includes(name)) { break; }
      const nameOffset = i;
      i += name.length;
      while (i < code.length && /\s/.test(code[i])) { i++; }
      if (code[i] === '(') { break; } // e' una funzione, non una variabile
      const dims: string[] = [];
      while (code[i] === '[') {
        const close = matchForward(code, i, '[', ']');
        dims.push(code.slice(i + 1, close).trim());
        i = close + 1;
        while (i < code.length && /\s/.test(code[i])) { i++; }
      }
      const info = classify({ name, baseType, pointer, dims, offset: nameOffset }, functions, structs, depths, parens);
      if (info) { result.push(info); }
      if (code[i] === '=') {
        i = skipInitializer(code, i + 1);
      }
      if (code[i] === ',') {
        // "int a, int b" (parametri) -> il prossimo e' un nuovo tipo, lo prende la regex
        const rest = code.slice(i + 1, i + 60).trimStart();
        if (new RegExp(`^(?:(?:${quals}|struct|union|enum|${typeWords})(?![\\w$]))`).test(rest)) { break; }
        i++;
        continue;
      }
      break;
    }
    headRe.lastIndex = Math.max(headRe.lastIndex, m.index + 1);
  }
  return result;
}

function skipInitializer(code: string, i: number): number {
  let depth = 0;
  for (; i < code.length; i++) {
    const c = code[i];
    if (c === '(' || c === '[' || c === '{') { depth++; } else if (c === ')' || c === ']' || c === '}') {
      if (depth === 0) { return i; }
      depth--;
    } else if ((c === ',' || c === ';') && depth === 0) {
      return i;
    }
  }
  return i;
}

function classify(
  v: { name: string; baseType: string; pointer: number; dims: string[]; offset: number },
  functions: FunctionInfo[],
  structs: StructInfo[],
  depths: Uint16Array,
  parens: Uint16Array
): VariableInfo | undefined {
  const type = `${v.baseType}${v.pointer ? ' ' + '*'.repeat(v.pointer) : ''}${v.dims.map((d) => `[${d}]`).join('')}`;
  const owner = structs.find((s) => v.offset > s.bodyStart && v.offset < s.bodyEnd && s.kind !== 'enum');
  if (owner) {
    return { ...v, type, kind: 'campo', owner };
  }
  const paramOf = functions.find((f) => v.offset > f.paramsStart && v.offset < f.paramsEnd);
  if (paramOf) {
    return { ...v, type, kind: 'parametro', fn: paramOf };
  }
  if (parens[v.offset] > 0 && depths[v.offset] === 0) {
    return undefined; // parametro di un prototipo: int somma(int a, int b);
  }
  const fn = functions.find((f) => v.offset > f.bodyStart && v.offset < f.bodyEnd);
  const kind: VariableKind = depths[v.offset] === 0 ? 'globale' : 'locale';
  return { ...v, type, kind, fn };
}

export interface VariableGroup {
  name: string;
  decls: VariableInfo[];
  uses: number;
}

/** Raggruppa le variabili per nome e conta quante volte compaiono. */
export function groupVariables(masked: string, vars: VariableInfo[]): VariableGroup[] {
  const map = new Map<string, VariableGroup>();
  for (const v of vars) {
    let g = map.get(v.name);
    if (!g) {
      g = { name: v.name, decls: [], uses: findOccurrences(masked, v.name).length };
      map.set(v.name, g);
    }
    g.decls.push(v);
  }
  return [...map.values()].sort((a, b) => a.decls[0].offset - b.decls[0].offset);
}

/** La dichiarazione di `name` visibile nel punto `offset` (la piu' vicina nello stesso blocco). */
export function declarationAt(vars: VariableInfo[], name: string, offset: number): VariableInfo | undefined {
  const candidates = vars.filter((v) => v.name === name && v.kind !== 'campo');
  const inSameFunction = candidates.filter((v) => v.fn && offset >= v.fn.paramsStart && offset <= v.fn.bodyEnd && v.offset <= offset);
  if (inSameFunction.length) { return inSameFunction[inSameFunction.length - 1]; }
  const globals = candidates.filter((v) => v.kind === 'globale');
  if (globals.length) { return globals[globals.length - 1]; }
  return candidates[0];
}

/** Parola (identificatore) che contiene l'offset, se c'e'. */
export function wordAt(src: string, offset: number): { word: string; start: number } | undefined {
  let s = offset;
  while (s > 0 && /\w/.test(src[s - 1])) { s--; }
  let e = offset;
  while (e < src.length && /\w/.test(src[e])) { e++; }
  const word = src.slice(s, e);
  return isIdentifier(word) ? { word, start: s } : undefined;
}

function escapeRe(s: string): string {
  return s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}
