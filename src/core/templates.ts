/**
 * I modelli di codice dell'utente: niente modelli pronti, ognuno crea i suoi.
 * Qui solo la parte "pura": nomi validi, segnaposto, descrizione.
 */

/** Il contenuto di partenza di un modello creato "da zero". */
export const BLANK_TEMPLATE = `#include <stdio.h>

int main(void) {
    {{cursore}}
    return 0;
}
`;

/** Segnaposto che si possono scrivere nei modelli. */
export const PLACEHOLDERS: { key: string; text: string }[] = [
  { key: '{{nome_file}}', text: 'il nome del nuovo file (es. esercizio1.c)' },
  { key: '{{data}}', text: 'la data di oggi (es. 04/12/2026)' },
  { key: '{{cursore}}', text: 'dove mettere il cursore quando il file si apre' }
];

export interface FilledTemplate {
  code: string;
  /** offset in cui mettere il cursore, se il modello ha {{cursore}} */
  cursor?: number;
}

/** Sostituisce i segnaposto del modello. */
export function fillTemplate(code: string, vars: { fileName: string; date: Date }): FilledTemplate {
  const d = vars.date;
  const pad = (n: number) => String(n).padStart(2, '0');
  const date = `${pad(d.getDate())}/${pad(d.getMonth() + 1)}/${d.getFullYear()}`;
  let out = code
    .replace(/\{\{\s*nome_file\s*\}\}/g, vars.fileName)
    .replace(/\{\{\s*data\s*\}\}/g, date);
  let cursor: number | undefined;
  const cm = /\{\{\s*cursore\s*\}\}/.exec(out);
  if (cm) {
    cursor = cm.index;
    out = out.slice(0, cm.index) + out.slice(cm.index + cm[0].length);
  }
  out = out.replace(/\{\{\s*cursore\s*\}\}/g, '');
  return { code: out, cursor };
}

const RESERVED = /^(con|prn|aux|nul|com\d|lpt\d)$/i;

/** Il nome di un modello va bene come nome di file? Restituisce il messaggio d'errore o undefined. */
export function validateTemplateName(name: string): string | undefined {
  const n = name.trim();
  if (!n) { return 'Scrivi un nome per il modello'; }
  if (n.length > 60) { return 'Nome troppo lungo (massimo 60 caratteri)'; }
  if (/[<>:"/\\|?*\x00-\x1f]/.test(n)) { return 'Niente di questi caratteri: < > : " / \\ | ? *'; }
  if (/[. ]$/.test(n)) { return 'Il nome non può finire con un punto o uno spazio'; }
  if (RESERVED.test(n.replace(/\.c$/i, ''))) { return 'Questo nome è riservato da Windows: scegline un altro'; }
  return undefined;
}

/** Nome del file .c proposto per un nuovo programma creato da un modello. */
export function suggestedFileName(templateName: string): string {
  const base = templateName
    .normalize('NFD').replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '_')
    .replace(/^_+|_+$/g, '')
    .slice(0, 40);
  return `${base || 'programma'}.c`;
}

/** Una riga di descrizione: il primo commento in cima al modello, se c'e'. */
export function templateDescription(code: string): string | undefined {
  const lines = code.split(/\r?\n/);
  for (const raw of lines) {
    const t = raw.trim();
    if (!t) { continue; }
    const m = /^\/\/+\s*(.*)$/.exec(t) ?? /^\/\*+\s*(.*?)\s*(?:\*\/)?$/.exec(t);
    if (!m) { return undefined; }
    const text = m[1]
      .replace(/\{\{\s*cursore\s*\}\}/g, '')
      .replace(/\{\{\s*nome_file\s*\}\}/g, '‹nome file›')
      .replace(/\{\{\s*data\s*\}\}/g, '‹data›')
      .replace(/\s+/g, ' ')
      .replace(/[\s\-–—:·]+$/, '')
      .trim();
    if (text) { return text.length > 80 ? text.slice(0, 79) + '…' : text; }
  }
  return undefined;
}
