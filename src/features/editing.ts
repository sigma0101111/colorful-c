import * as vscode from 'vscode';
import {
  C_KEYWORDS, codeOnly, declarationAt, findOccurrences, findVariables, isCodeAt, isIdentifier, maskCode, wordAt
} from '../core/cparser';
import { HEADERS, findMissingIncludes, hasInclude, includeInsertLine } from '../core/includes';
import { reindent } from '../core/indent';
import { buildDebugPrintf, buildManualPrintf, debugLines } from '../core/printfDebug';
import { planPrototypes } from '../core/prototypes';

const STD_NAMES = new Set(Object.values(HEADERS).flatMap((h) => [...h.functions, ...h.words]));

const flashDecoration = vscode.window.createTextEditorDecorationType({
  backgroundColor: 'rgba(255, 210, 63, 0.28)',
  border: '1px solid rgba(255, 210, 63, 0.8)',
  borderRadius: '3px',
  overviewRulerColor: 'rgba(255, 210, 63, 0.9)',
  overviewRulerLane: vscode.OverviewRulerLane.Center
});

function cEditor(): vscode.TextEditor | undefined {
  const editor = vscode.window.activeTextEditor;
  if (!editor || editor.document.languageId !== 'c') {
    void vscode.window.showWarningMessage('Colorful C: apri un file .c per usare questa funzione.');
    return undefined;
  }
  return editor;
}

function flash(editor: vscode.TextEditor, ranges: vscode.Range[]): void {
  editor.setDecorations(flashDecoration, ranges);
  setTimeout(() => editor.setDecorations(flashDecoration, []), 1600);
}

/** La parola sotto il cursore, solo se e' codice (non dentro commenti o stringhe). */
function symbolAtCursor(editor: vscode.TextEditor): { name: string; offset: number } | undefined {
  const doc = editor.document;
  const src = doc.getText();
  const offset = doc.offsetAt(editor.selection.active);
  const w = wordAt(src, offset) ?? (offset > 0 ? wordAt(src, offset - 1) : undefined);
  if (!w) { return undefined; }
  if (!isCodeAt(src, maskCode(src), w.start)) { return undefined; }
  return { name: w.word, offset: w.start };
}

// ------------------------------------------------------------------ rinomina ovunque

export interface RenameArgs {
  from?: string;
  to?: string;
  /** 'file' (predefinito) oppure 'workspace' */
  scope?: 'file' | 'workspace';
  /** salta le domande (usato dai test e dalla vista Variabili) */
  silent?: boolean;
}

export async function renameEverywhere(args: RenameArgs = {}): Promise<number> {
  const editor = cEditor();
  if (!editor) { return 0; }
  const doc = editor.document;
  const src = doc.getText();
  const masked = maskCode(src);

  let from = args.from;
  if (!from) {
    from = symbolAtCursor(editor)?.name;
  }
  if (!from) {
    const vars = [...new Set(findVariables(codeOnly(masked)).map((v) => v.name))];
    if (!vars.length) {
      void vscode.window.showInformationMessage('Metti il cursore sul nome di una variabile, poi premi Ctrl+Alt+R.');
      return 0;
    }
    from = await vscode.window.showQuickPick(vars, { title: 'Rinomina ovunque', placeHolder: 'Quale variabile vuoi rinominare?' });
    if (!from) { return 0; }
  }
  if (C_KEYWORDS.has(from)) {
    void vscode.window.showWarningMessage(`"${from}" è una parola chiave del C: non si può rinominare.`);
    return 0;
  }
  const occurrences = findOccurrences(masked, from);
  if (!occurrences.length) {
    void vscode.window.showInformationMessage(`"${from}" non compare nel codice di questo file.`);
    return 0;
  }
  if (!args.silent && STD_NAMES.has(from)) {
    const ok = await vscode.window.showWarningMessage(
      `"${from}" è una funzione o costante della libreria standard del C. Sei sicuro di volerla rinominare?`,
      { modal: true }, 'Rinomina comunque'
    );
    if (ok !== 'Rinomina comunque') { return 0; }
  }

  let to = args.to;
  if (to === undefined) {
    to = await vscode.window.showInputBox({
      title: `Rinomina "${from}" ovunque`,
      prompt: `Nuovo nome per "${from}" (${occurrences.length} ${occurrences.length === 1 ? 'occorrenza' : 'occorrenze'} nel file)`,
      value: from,
      valueSelection: [0, from.length],
      validateInput: (v) => validateName(v.trim(), from!)
    });
    if (to === undefined) { return 0; }
  }
  to = to.trim();
  const invalid = validateName(to, from);
  if (invalid) {
    void vscode.window.showErrorMessage(invalid);
    return 0;
  }

  // altri file C del progetto che usano lo stesso nome
  let scope = args.scope ?? 'file';
  const others: { uri: vscode.Uri; text: string; offsets: number[] }[] = [];
  if (!args.scope && vscode.workspace.workspaceFolders?.length) {
    const uris = await vscode.workspace.findFiles('**/*.{c,h}', '**/{node_modules,.git,build,out}/**', 300);
    for (const uri of uris) {
      if (uri.toString() === doc.uri.toString()) { continue; }
      const text = (await vscode.workspace.openTextDocument(uri)).getText();
      const offsets = findOccurrences(maskCode(text), from);
      if (offsets.length) { others.push({ uri, text, offsets }); }
    }
    if (others.length && !args.silent) {
      const total = others.reduce((n, o) => n + o.offsets.length, 0);
      const pick = await vscode.window.showQuickPick([
        { label: '$(file-code) Solo in questo file', description: `${occurrences.length} occorrenze`, value: 'file' as const },
        { label: '$(files) In tutti i file C del progetto', description: `${occurrences.length + total} occorrenze in ${others.length + 1} file`, value: 'workspace' as const }
      ], { title: `Dove rinomino "${from}"?` });
      if (!pick) { return 0; }
      scope = pick.value;
    }
  } else if (scope === 'workspace' && vscode.workspace.workspaceFolders?.length) {
    const uris = await vscode.workspace.findFiles('**/*.{c,h}', '**/{node_modules,.git,build,out}/**', 300);
    for (const uri of uris) {
      if (uri.toString() === doc.uri.toString()) { continue; }
      const text = (await vscode.workspace.openTextDocument(uri)).getText();
      const offsets = findOccurrences(maskCode(text), from);
      if (offsets.length) { others.push({ uri, text, offsets }); }
    }
  }

  if (!args.silent && findOccurrences(masked, to).length) {
    const ok = await vscode.window.showWarningMessage(
      `Nel file esiste già qualcosa che si chiama "${to}". Se rinomini, due cose diverse avranno lo stesso nome. Continuare?`,
      { modal: true }, 'Rinomina comunque'
    );
    if (ok !== 'Rinomina comunque') { return 0; }
  }

  const edit = new vscode.WorkspaceEdit();
  for (const off of occurrences) {
    edit.replace(doc.uri, new vscode.Range(doc.positionAt(off), doc.positionAt(off + from.length)), to);
  }
  let count = occurrences.length;
  let files = 1;
  if (scope === 'workspace') {
    for (const o of others) {
      const odoc = await vscode.workspace.openTextDocument(o.uri);
      for (const off of o.offsets) {
        edit.replace(o.uri, new vscode.Range(odoc.positionAt(off), odoc.positionAt(off + from.length)), to);
      }
      count += o.offsets.length;
      files++;
    }
  }
  const ok = await vscode.workspace.applyEdit(edit);
  if (!ok) {
    void vscode.window.showErrorMessage('Colorful C: non sono riuscito a rinominare.');
    return 0;
  }
  // evidenzia per un attimo i punti cambiati
  const newMasked = maskCode(doc.getText());
  flash(editor, findOccurrences(newMasked, to).map((off) => new vscode.Range(doc.positionAt(off), doc.positionAt(off + to!.length))));
  if (!args.silent) {
    void vscode.window.showInformationMessage(
      `✏️ Rinominate ${count} ${count === 1 ? 'occorrenza' : 'occorrenze'} di "${from}" in "${to}"${files > 1 ? ` in ${files} file` : ''}. (Ctrl+Z per annullare)`
    );
  }
  return count;
}

function validateName(v: string, from: string): string | undefined {
  if (!v) { return 'Scrivi il nuovo nome'; }
  if (!isIdentifier(v)) {
    if (/^\d/.test(v)) { return 'Un nome non può iniziare con un numero'; }
    if (/\s/.test(v)) { return 'Niente spazi nei nomi: usa_il_trattino_basso o camelCase'; }
    return 'Si possono usare solo lettere senza accenti, numeri e _';
  }
  if (C_KEYWORDS.has(v)) { return `"${v}" è una parola riservata del C`; }
  if (v === from) { return 'È lo stesso nome di prima'; }
  return undefined;
}

// ------------------------------------------------------------------ modifica tutte insieme (multi-cursore)

export function editAllOccurrences(): number {
  const editor = cEditor();
  if (!editor) { return 0; }
  const sym = symbolAtCursor(editor);
  if (!sym) {
    void vscode.window.showInformationMessage('Metti il cursore su una variabile (non dentro un commento o una stringa).');
    return 0;
  }
  const doc = editor.document;
  const offs = findOccurrences(maskCode(doc.getText()), sym.name);
  const sels = offs.map((o) => new vscode.Selection(doc.positionAt(o), doc.positionAt(o + sym.name.length)));
  // la selezione principale resta dove sta il cursore
  const mainIdx = Math.max(0, offs.indexOf(sym.offset));
  const ordered = [sels[mainIdx], ...sels.filter((_, i) => i !== mainIdx)];
  editor.selections = ordered;
  editor.revealRange(ordered[0], vscode.TextEditorRevealType.InCenterIfOutsideViewport);
  vscode.window.setStatusBarMessage(`$(edit) ${sels.length} "${sym.name}" selezionati: scrivi il nuovo nome, poi premi Esc`, 6000);
  return sels.length;
}

// ------------------------------------------------------------------ printf di debug

export async function insertDebugPrintf(): Promise<boolean> {
  const editor = cEditor();
  if (!editor) { return false; }
  const doc = editor.document;
  const src = doc.getText();
  let sym = symbolAtCursor(editor);
  let expr = sym?.name;
  // supporta p.x e p->x: prende l'espressione completa
  if (sym) {
    const lineText = doc.lineAt(doc.positionAt(sym.offset).line).text;
    const col = doc.positionAt(sym.offset).character;
    const m = /([A-Za-z_]\w*(?:\s*(?:\.|->)\s*[A-Za-z_]\w*)*)$/.exec(lineText.slice(0, col + sym.name.length));
    if (m && m[1] !== sym.name) { expr = m[1].replace(/\s+/g, ''); }
  }
  if (!sym || !expr) {
    const name = await vscode.window.showInputBox({ title: 'printf di debug', prompt: 'Cosa vuoi stampare? (nome di una variabile)' });
    if (!name) { return false; }
    expr = name.trim();
    sym = { name: expr, offset: doc.offsetAt(editor.selection.active) };
  }
  const code = codeOnly(maskCode(src));
  const vars = findVariables(code);
  const decl = expr === sym.name ? declarationAt(vars, sym.name, sym.offset) : undefined;
  let built = buildDebugPrintf(expr, decl, code);
  if (!built) {
    const pick = await vscode.window.showQuickPick([
      { label: '%d', description: 'numero intero (int)' },
      { label: '%f', description: 'numero con la virgola (float, double)' },
      { label: '%c', description: 'un carattere (char)' },
      { label: '%s', description: 'un testo (stringa)' },
      { label: '%ld', description: 'intero lungo (long)' },
      { label: '%p', description: 'un indirizzo (puntatore)' }
    ], { title: `Che tipo di valore è "${expr}"?`, placeHolder: 'Non riesco a capirlo da solo: scegli il segnaposto' });
    if (!pick) { return false; }
    built = { lines: [buildManualPrintf(expr, pick.label)] };
  }

  // inserisce sotto la riga corrente, con lo stesso rientro (o uno in piu' dopo una {)
  const line = doc.lineAt(editor.selection.active.line);
  const indentUnit = editor.options.insertSpaces ? ' '.repeat(Number(editor.options.tabSize) || 4) : '\t';
  let indent = line.text.match(/^\s*/)![0];
  if (/\{\s*(\/\/.*)?$/.test(line.text)) { indent += indentUnit; }
  const text = built.lines.map((l) => indent + l.replace(/^ {4}/, indentUnit)).join('\n') + '\n';
  const at = new vscode.Position(line.lineNumber + 1, 0);
  const atEnd = line.lineNumber === doc.lineCount - 1;
  await editor.edit((b) => b.insert(atEnd ? line.range.end : at, atEnd ? '\n' + text.replace(/\n$/, '') : text));
  const inserted = new vscode.Range(line.lineNumber + 1, 0, line.lineNumber + built.lines.length, 0);
  flash(editor, [inserted]);
  if (built.note) { vscode.window.setStatusBarMessage(`$(bug) ${built.note}`, 6000); }
  return true;
}

export async function removeDebugPrintf(): Promise<number> {
  const editor = cEditor();
  if (!editor) { return 0; }
  const doc = editor.document;
  const lines = debugLines(doc.getText());
  if (!lines.length) {
    void vscode.window.showInformationMessage('Non ci sono printf di debug da togliere.');
    return 0;
  }
  await editor.edit((b) => {
    for (const l of lines) { b.delete(doc.lineAt(l).rangeIncludingLineBreak); }
  });
  void vscode.window.showInformationMessage(`🧹 Tolte ${lines.length} ${lines.length === 1 ? 'riga' : 'righe'} di debug.`);
  return lines.length;
}

// ------------------------------------------------------------------ #include mancanti

export async function addMissingIncludes(doc?: vscode.TextDocument, onlyHeader?: string, quiet = false): Promise<string[]> {
  const target = doc ?? cEditor()?.document;
  if (!target) { return []; }
  const src = target.getText();
  let headers = findMissingIncludes(src).map((m) => m.header);
  if (onlyHeader) { headers = hasInclude(src, onlyHeader) ? [] : [onlyHeader]; }
  if (!headers.length) {
    if (!quiet) { void vscode.window.showInformationMessage('✅ Tutti gli #include necessari ci sono già.'); }
    return [];
  }
  const line = includeInsertLine(src);
  const eol = target.eol === vscode.EndOfLine.CRLF ? '\r\n' : '\n';
  const hasIncludes = /^[ \t]*#[ \t]*include\b/m.test(src);
  const text = headers.map((h) => `#include <${h}>`).join(eol) + eol + (hasIncludes ? '' : eol);
  const edit = new vscode.WorkspaceEdit();
  edit.insert(target.uri, new vscode.Position(line, 0), text);
  await vscode.workspace.applyEdit(edit);
  if (!quiet) {
    void vscode.window.showInformationMessage(`📚 Aggiunt${headers.length === 1 ? 'o' : 'i'}: ${headers.map((h) => `<${h}>`).join(', ')}`);
  }
  return headers;
}

/** Correzione rapida (lampadina) sugli errori "manca #include" e "manca il prototipo". */
export class IncludeQuickFix implements vscode.CodeActionProvider {
  static readonly kinds = [vscode.CodeActionKind.QuickFix];

  provideCodeActions(doc: vscode.TextDocument, _range: vscode.Range, ctx: vscode.CodeActionContext): vscode.CodeAction[] {
    const actions: vscode.CodeAction[] = [];
    const seen = new Set<string>();
    const src = doc.getText();
    const eol = doc.eol === vscode.EndOfLine.CRLF ? '\r\n' : '\n';
    for (const d of ctx.diagnostics) {
      const code = typeof d.code === 'string' ? d.code : undefined;
      if (d.source !== 'Colorful C' || !code || seen.has(code)) { continue; }
      seen.add(code);
      if (code.startsWith('include:')) {
        const header = code.slice('include:'.length);
        if (hasInclude(src, header)) { continue; }
        const action = new vscode.CodeAction(`Aggiungi #include <${header}>`, vscode.CodeActionKind.QuickFix);
        action.diagnostics = [d];
        action.isPreferred = true;
        const edit = new vscode.WorkspaceEdit();
        edit.insert(doc.uri, new vscode.Position(includeInsertLine(src), 0), `#include <${header}>${eol}`);
        action.edit = edit;
        actions.push(action);
      } else if (code.startsWith('prototype:')) {
        const name = code.slice('prototype:'.length);
        const plan = planPrototypes(src, [name], eol);
        if (!plan) { continue; }
        const action = new vscode.CodeAction(`Aggiungi il prototipo di ${name} in cima`, vscode.CodeActionKind.QuickFix);
        action.diagnostics = [d];
        action.isPreferred = true;
        const edit = new vscode.WorkspaceEdit();
        edit.insert(doc.uri, new vscode.Position(plan.line, 0), plan.text);
        action.edit = edit;
        actions.push(action);
      }
    }
    return actions;
  }
}

// ------------------------------------------------------------------ indentazione

export async function fixIndentation(): Promise<boolean> {
  const editor = cEditor();
  if (!editor) { return false; }
  const doc = editor.document;
  const unit = editor.options.insertSpaces ? ' '.repeat(Number(editor.options.tabSize) || 4) : '\t';
  const src = doc.getText();
  const fixed = reindent(src, unit);
  if (fixed === src) {
    vscode.window.setStatusBarMessage('$(check) Indentazione già perfetta!', 4000);
    return false;
  }
  const full = new vscode.Range(doc.positionAt(0), doc.positionAt(src.length));
  await editor.edit((b) => b.replace(full, fixed));
  vscode.window.setStatusBarMessage('$(list-flat) Indentazione sistemata (Ctrl+Z per annullare)', 5000);
  return true;
}

// ------------------------------------------------------------------ prototipi delle funzioni

/** Aggiunge in cima i prototipi delle funzioni che non ce l'hanno. Restituisce i nomi. */
export async function addPrototypes(doc?: vscode.TextDocument, only?: string[], quiet = false): Promise<string[]> {
  const target = doc ?? cEditor()?.document;
  if (!target) { return []; }
  const eol = target.eol === vscode.EndOfLine.CRLF ? '\r\n' : '\n';
  const plan = planPrototypes(target.getText(), only, eol);
  if (!plan) {
    if (!quiet) { void vscode.window.showInformationMessage('✅ Tutte le funzioni hanno già il loro prototipo.'); }
    return [];
  }
  const edit = new vscode.WorkspaceEdit();
  edit.insert(target.uri, new vscode.Position(plan.line, 0), plan.text);
  await vscode.workspace.applyEdit(edit);
  const editor = vscode.window.visibleTextEditors.find((e) => e.document === target);
  if (editor) {
    const firstLine = plan.line + (plan.text.startsWith(eol) ? 1 : 0);
    const lines = plan.text.split(eol).filter((l) => l.trim()).length;
    flash(editor, [new vscode.Range(firstLine, 0, firstLine + lines - 1, 999)]);
  }
  if (!quiet) {
    const names = plan.prototypes.map((p) => p.name);
    void vscode.window.showInformationMessage(
      `📝 Aggiunt${names.length === 1 ? 'o il prototipo' : 'i i prototipi'} di ${names.join(', ')}. Ora puoi scrivere le funzioni anche sotto il main.`
    );
  }
  return plan.prototypes.map((p) => p.name);
}