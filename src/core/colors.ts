/** Le categorie di colore che l'utente puo' personalizzare. */
export const CATEGORY_IDS = [
  'keywords', 'types', 'functions', 'variables', 'strings', 'numbers',
  'comments', 'preprocessor', 'operators', 'constants', 'format', 'punctuation'
] as const;

export type CategoryId = typeof CATEGORY_IDS[number];
export type TokenColors = Partial<Record<CategoryId, string>>;
export interface TokenStyle { bold?: boolean; italic?: boolean; underline?: boolean }
export type TokenStyles = Partial<Record<CategoryId, TokenStyle>>;

export interface PresetUi {
  bg: string; bgAlt: string; bgDeep: string; border: string; fg: string; fgMuted: string; accent: string;
}

export interface Preset {
  id: string;
  name: string;
  description: string;
  type: 'dark' | 'light';
  ui: PresetUi;
  tokens: Record<CategoryId, string>;
  styles: TokenStyles;
}

/** Prefisso con cui marchiamo le nostre regole nelle impostazioni dell'utente. */
export const RULE_PREFIX = 'Colorful C';

/**
 * Selettori TextMate per ogni categoria, solo dentro i file C (source.c).
 * Sono basati sulla grammatica C inclusa in VS Code.
 */
export const CATEGORY_SCOPES: Record<CategoryId, string[]> = {
  variables: ['source.c', 'source.c variable', 'source.c variable.other', 'source.c variable.parameter'],
  keywords: ['source.c keyword.control', 'source.c keyword.other.typedef', 'source.c keyword.other.static_assert'],
  types: ['source.c storage.type', 'source.c storage.modifier', 'source.c support.type', 'source.c entity.name.type'],
  functions: ['source.c entity.name.function', 'source.c support.function', 'source.c meta.function-call entity.name.function'],
  strings: ['source.c string', 'source.c string punctuation.definition.string'],
  numbers: ['source.c constant.numeric', 'source.c constant.numeric keyword.other.unit', 'source.c constant.numeric keyword.operator'],
  comments: ['source.c comment', 'source.c comment punctuation.definition.comment'],
  preprocessor: ['source.c keyword.control.directive', 'source.c punctuation.definition.directive', 'source.c meta.preprocessor keyword.control.directive'],
  operators: ['source.c keyword.operator'],
  constants: ['source.c constant.language', 'source.c support.constant', 'source.c entity.name.function.preprocessor', 'source.c entity.name.other.preprocessor', 'source.c variable.other.enummember'],
  format: ['source.c constant.other.placeholder', 'source.c constant.character.escape'],
  punctuation: ['source.c punctuation', 'source.c meta.brace', 'source.c punctuation.separator', 'source.c punctuation.terminator']
};

/** Token semantici (usati se e' installata l'estensione C/C++ di Microsoft). */
export const CATEGORY_SEMANTIC: Partial<Record<CategoryId, string[]>> = {
  variables: ['variable:c', 'parameter:c', 'property:c'],
  functions: ['function:c', 'method:c'],
  types: ['type:c', 'struct:c', 'enum:c', 'class:c', 'typeParameter:c'],
  constants: ['macro:c', 'enumMember:c', 'variable.readonly:c'],
  keywords: ['label:c']
};

export interface TextMateRule {
  name: string;
  scope: string[];
  settings: { foreground?: string; fontStyle?: string };
}

function fontStyle(style: TokenStyle | undefined): string {
  if (!style) { return ''; }
  return [style.bold ? 'bold' : '', style.italic ? 'italic' : '', style.underline ? 'underline' : ''].filter(Boolean).join(' ');
}

export function buildTextMateRules(tokens: TokenColors, styles: TokenStyles): TextMateRule[] {
  const rules: TextMateRule[] = [];
  for (const id of CATEGORY_IDS) {
    const color = tokens[id];
    if (!color) { continue; }
    rules.push({
      name: `${RULE_PREFIX} · ${id}`,
      scope: CATEGORY_SCOPES[id],
      // fontStyle '' azzera grassetto/corsivo del tema, cosi' il risultato e' quello scelto
      settings: { foreground: color, fontStyle: fontStyle(styles[id]) }
    });
  }
  return rules;
}

export interface SemanticRule { foreground?: string; bold?: boolean; italic?: boolean; underline?: boolean }

export function buildSemanticRules(tokens: TokenColors, styles: TokenStyles): Record<string, SemanticRule> {
  const rules: Record<string, SemanticRule> = {};
  for (const id of CATEGORY_IDS) {
    const color = tokens[id];
    const selectors = CATEGORY_SEMANTIC[id];
    if (!color || !selectors) { continue; }
    const s = styles[id] ?? {};
    for (const sel of selectors) {
      rules[sel] = { foreground: color, bold: !!s.bold, italic: !!s.italic, underline: !!s.underline };
    }
  }
  return rules;
}

export function allSemanticSelectors(): string[] {
  return Object.values(CATEGORY_SEMANTIC).flat() as string[];
}

export function isHexColor(s: unknown): s is string {
  return typeof s === 'string' && /^#[0-9a-fA-F]{6}([0-9a-fA-F]{2})?$/.test(s);
}

/** Pulisce i dati arrivati dalla GUI: tiene solo categorie note e colori validi. */
export function sanitize(tokens: unknown, styles: unknown): { tokens: TokenColors; styles: TokenStyles } {
  const t: TokenColors = {};
  const s: TokenStyles = {};
  const tin = (tokens ?? {}) as Record<string, unknown>;
  const sin = (styles ?? {}) as Record<string, unknown>;
  for (const id of CATEGORY_IDS) {
    if (isHexColor(tin[id])) { t[id] = (tin[id] as string).toUpperCase(); }
    const st = sin[id] as TokenStyle | undefined;
    if (st && typeof st === 'object') {
      s[id] = { bold: !!st.bold, italic: !!st.italic, underline: !!st.underline };
    }
  }
  return { tokens: t, styles: s };
}
