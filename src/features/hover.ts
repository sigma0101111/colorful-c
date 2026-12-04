import * as vscode from 'vscode';
import { codeOnly, findFunctions, findVariables, isCodeAt, maskCode, wordAt } from '../core/cparser';
import {
  callNameBefore, ESCAPES, explainFormat, findEscapes, findFormatSpecs, findStringLiterals, FUNCTION_DOCS,
  PRINTF_FAMILY, SCANF_FAMILY
} from '../core/cdocs';
import { hasInclude, headerFor } from '../core/includes';

/**
 * Passando col mouse: spiegazione in italiano delle funzioni di libreria,
 * dei segnaposto di printf/scanf (%d, %.2f, %[^\n]...) e delle sequenze come \n.
 */
export class CHoverProvider implements vscode.HoverProvider {
  provideHover(doc: vscode.TextDocument, pos: vscode.Position): vscode.Hover | undefined {
    if (!vscode.workspace.getConfiguration('colorfulC').get<boolean>('hoverHelp', true)) { return undefined; }
    const src = doc.getText();
    const offset = doc.offsetAt(pos);
    const masked = maskCode(src);

    // dentro una stringa?
    if (!isCodeAt(src, masked, offset)) {
      const lit = findStringLiterals(src).find((s) => offset > s.start && offset < s.end - (src[s.end - 1] === '"' ? 1 : 0));
      if (!lit) { return undefined; }
      const inner = src.slice(lit.start + 1, lit.end);
      const rel = offset - lit.start - 1;
      const fn = callNameBefore(masked, lit.start);
      const mode = fn && SCANF_FAMILY.has(fn) ? 'scanf' : fn && PRINTF_FAMILY.has(fn) ? 'printf' : undefined;
      if (mode) {
        const spec = findFormatSpecs(inner).find((s) => rel >= s.start && rel < s.end);
        if (spec) {
          const text = explainFormat(spec.text, mode);
          if (text) {
            const range = new vscode.Range(doc.positionAt(lit.start + 1 + spec.start), doc.positionAt(lit.start + 1 + spec.end));
            return new vscode.Hover(new vscode.MarkdownString(`**Segnaposto di ${fn}**\n\n${text}`), range);
          }
        }
      }
      const esc = findEscapes(inner).find((e) => rel >= e.start && rel < e.end);
      if (esc) {
        const range = new vscode.Range(doc.positionAt(lit.start + 1 + esc.start), doc.positionAt(lit.start + 1 + esc.end));
        return new vscode.Hover(new vscode.MarkdownString(`\`\\${esc.char}\` dentro una stringa vuol dire: ${ESCAPES[esc.char]}.`), range);
      }
      return undefined;
    }

    // una funzione o costante della libreria?
    const w = wordAt(src, offset);
    if (!w) { return undefined; }
    const header = headerFor(w.word);
    const docEntry = FUNCTION_DOCS[w.word];
    if (!header && !docEntry) { return undefined; }
    // se l'utente ha una sua funzione o variabile con quel nome, non e' quella della libreria
    const code = codeOnly(masked);
    if (findFunctions(code).some((f) => f.name === w.word) || findVariables(code).some((v) => v.name === w.word)) { return undefined; }

    const md = new vscode.MarkdownString();
    md.appendMarkdown(`**${w.word}**${header ? ` · \`<${header}>\`` : ''}\n\n`);
    if (docEntry) {
      md.appendCodeblock(docEntry.signature, 'c');
      md.appendMarkdown(`${docEntry.text}\n\n`);
      if (docEntry.example) {
        md.appendMarkdown('Esempio:\n');
        md.appendCodeblock(docEntry.example, 'c');
      }
    } else if (header) {
      md.appendMarkdown(`Fa parte di \`<${header}>\`.\n\n`);
    }
    if (header && !hasInclude(src, header)) {
      md.appendMarkdown(`\n⚠️ Manca \`#include <${header}>\`: premi **Ctrl+Alt+L** per aggiungerlo.`);
    }
    const range = new vscode.Range(doc.positionAt(w.start), doc.positionAt(w.start + w.word.length));
    return new vscode.Hover(md, range);
  }
}
