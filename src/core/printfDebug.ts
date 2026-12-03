import { findStructs, findVariables, StructInfo, VariableInfo } from './cparser';

export const DEBUG_MARK = '// [debug]';

/** Segnaposto printf adatto a un tipo base (senza puntatori/array). */
export function formatForBaseType(baseType: string): { spec: string; cast?: string } | undefined {
  const t = baseType.replace(/\b(const|volatile|static|extern|register|auto|signed)\b/g, ' ').replace(/\s+/g, ' ').trim();
  const isUnsigned = /\bunsigned\b/.test(baseType);
  const core = t.replace(/\bunsigned\b/g, '').replace(/\bint\b/g, '').replace(/\s+/g, ' ').trim();
  switch (core) {
    case 'char': return { spec: isUnsigned ? '%u' : '%c' };
    case '':
    case 'short': return { spec: isUnsigned ? '%u' : '%d' };
    case 'long': return { spec: isUnsigned ? '%lu' : '%ld' };
    case 'long long': return { spec: isUnsigned ? '%llu' : '%lld' };
    case 'float':
    case 'double': return { spec: '%f' };
    case 'long double': return { spec: '%Lf' };
    case 'bool':
    case '_Bool': return { spec: '%d' };
    case 'size_t': return { spec: '%zu' };
    case 'int8_t':
    case 'int16_t':
    case 'int32_t': return { spec: '%d' };
    case 'uint8_t':
    case 'uint16_t':
    case 'uint32_t': return { spec: '%u' };
    case 'int64_t': return { spec: '%lld', cast: '(long long)' };
    case 'uint64_t': return { spec: '%llu', cast: '(unsigned long long)' };
    case 'time_t':
    case 'clock_t': return { spec: '%ld', cast: '(long)' };
  }
  if (/^enum\b/.test(core)) { return { spec: '%d' }; }
  return undefined;
}

export interface DebugPrint {
  /** righe da inserire (senza rientro) */
  lines: string[];
  /** messaggio informativo per l'utente */
  note?: string;
}

/**
 * Costruisce la printf di debug per l'espressione `expr`
 * (di solito il nome di una variabile) dato il suo tipo.
 */
export function buildDebugPrintf(expr: string, v: VariableInfo | undefined, src: string): DebugPrint | undefined {
  if (!v) { return undefined; }
  const base = v.baseType;
  const isCharLike = /\bchar\b/.test(base) && !/\bunsigned\b/.test(base);

  // stringhe: char s[20] oppure char *s
  if (isCharLike && ((v.dims.length === 1 && v.pointer === 0) || (v.pointer === 1 && v.dims.length === 0))) {
    return { lines: [`printf("[debug] ${esc(expr)} = \\"%s\\"\\n", ${expr}); ${DEBUG_MARK}`] };
  }
  // array di numeri: stampa tutti gli elementi
  if (v.dims.length >= 1 && v.pointer === 0) {
    const fmt = formatForBaseType(base);
    if (!fmt) { return undefined; }
    if (v.kind === 'parametro' || v.dims.length > 1) {
      const idx = v.dims.map(() => '[0]').join('');
      return {
        lines: [`printf("[debug] ${esc(expr)}${idx} = ${fmt.spec}\\n", ${fmt.cast ?? ''}${expr}${idx}); ${DEBUG_MARK}`],
        note: v.kind === 'parametro'
          ? 'Dentro una funzione non si conosce la lunghezza dell\'array: stampo solo il primo elemento.'
          : 'Array a più dimensioni: stampo il primo elemento.'
      };
    }
    const len = `(int)(sizeof(${expr}) / sizeof(${expr}[0]))`;
    return {
      lines: [
        `for (int dbg_i = 0; dbg_i < ${len}; dbg_i++) { ${DEBUG_MARK}`,
        `    printf("[debug] ${esc(expr)}[%d] = ${fmt.spec}\\n", dbg_i, ${fmt.cast ?? ''}${expr}[dbg_i]); ${DEBUG_MARK}`,
        `} ${DEBUG_MARK}`
      ]
    };
  }
  // struct: stampa i campi semplici
  if (/^(struct|union)\b/.test(base) || isTypedefStruct(base, src)) {
    const fields = structFields(base, src);
    const access = v.pointer === 1 ? '->' : v.pointer === 0 ? '.' : undefined;
    if (fields && access) {
      const parts: string[] = [];
      const args: string[] = [];
      for (const f of fields) {
        const s = fieldFormat(f);
        if (!s) { continue; }
        parts.push(`${f.name} = ${s.spec}`);
        args.push(`${s.cast ?? ''}${expr}${access}${f.name}`);
      }
      if (parts.length) {
        return { lines: [`printf("[debug] ${esc(expr)} = { ${parts.join(', ')} }\\n", ${args.join(', ')}); ${DEBUG_MARK}`] };
      }
    }
    return undefined;
  }
  // puntatori a numeri: indirizzo e valore puntato
  if (v.pointer === 1) {
    const fmt = formatForBaseType(base);
    if (fmt) {
      return {
        lines: [`printf("[debug] ${esc(expr)} = %p (punta a ${fmt.spec})\\n", (void *)${expr}, ${expr} ? ${fmt.cast ?? ''}*${expr} : 0); ${DEBUG_MARK}`]
      };
    }
  }
  if (v.pointer > 0) {
    return { lines: [`printf("[debug] ${esc(expr)} = %p\\n", (void *)${expr}); ${DEBUG_MARK}`] };
  }
  const fmt = formatForBaseType(base);
  if (!fmt) { return undefined; }
  if (fmt.spec === '%c') {
    return { lines: [`printf("[debug] ${esc(expr)} = '%c' (%d)\\n", ${expr}, ${expr}); ${DEBUG_MARK}`] };
  }
  return { lines: [`printf("[debug] ${esc(expr)} = ${fmt.spec}\\n", ${fmt.cast ?? ''}${expr}); ${DEBUG_MARK}`] };
}

/** printf per un'espressione di cui l'utente sceglie il formato. */
export function buildManualPrintf(expr: string, spec: string): string {
  return `printf("[debug] ${esc(expr)} = ${spec}\\n", ${spec === '%p' ? '(void *)' : ''}${expr}); ${DEBUG_MARK}`;
}

function fieldFormat(f: VariableInfo): { spec: string; cast?: string } | undefined {
  const isCharLike = /\bchar\b/.test(f.baseType);
  if (isCharLike && (f.dims.length === 1 || f.pointer === 1)) { return { spec: '\\"%s\\"' }; }
  if (f.dims.length || f.pointer) { return undefined; }
  return formatForBaseType(f.baseType);
}

function isTypedefStruct(base: string, src: string): boolean {
  return findStructs(src).some((s) => s.aliases.includes(base));
}

function structFields(base: string, code: string): VariableInfo[] | undefined {
  const structs = findStructs(code);
  const tag = /^(?:struct|union)\s+([A-Za-z_]\w*)/.exec(base)?.[1];
  const s: StructInfo | undefined = structs.find((x) => (tag && x.name === tag) || x.aliases.includes(base));
  if (!s) { return undefined; }
  return findVariables(code).filter((v) => v.kind === 'campo' && v.owner?.bodyStart === s.bodyStart);
}

function esc(s: string): string {
  return s.replace(/\\/g, '\\\\').replace(/"/g, '\\"').replace(/%/g, '%%');
}

/** Toglie tutte le righe marcate // [debug]. Restituisce i numeri di riga da cancellare. */
export function debugLines(src: string): number[] {
  const res: number[] = [];
  src.split(/\r?\n/).forEach((l, i) => {
    if (l.trimEnd().endsWith(DEBUG_MARK)) { res.push(i); }
  });
  return res;
}
