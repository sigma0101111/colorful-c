import * as vscode from 'vscode';
import { computeStats, FileStats } from '../core/stats';

/** Statistiche del file C nella barra di stato + pulsanti rapidi. */
export class StatusBar implements vscode.Disposable {
  private readonly stats: vscode.StatusBarItem;
  private readonly run: vscode.StatusBarItem;
  private readonly studio: vscode.StatusBarItem;
  private timer: NodeJS.Timeout | undefined;
  private last: FileStats | undefined;

  constructor() {
    this.run = vscode.window.createStatusBarItem('colorfulC.run', vscode.StatusBarAlignment.Left, 100);
    this.run.name = 'Colorful C: Compila & Esegui';
    this.run.text = '$(play) Esegui';
    this.run.tooltip = 'Compila & Esegui (F6)';
    this.run.command = 'colorfulC.compileRun';

    this.stats = vscode.window.createStatusBarItem('colorfulC.stats', vscode.StatusBarAlignment.Left, 99);
    this.stats.name = 'Colorful C: statistiche';
    this.stats.command = 'colorfulC.showStats';

    this.studio = vscode.window.createStatusBarItem('colorfulC.studio', vscode.StatusBarAlignment.Right, 1000);
    this.studio.name = 'Colorful C Studio';
    this.studio.text = '$(paintcan)';
    this.studio.tooltip = 'Colorful C Studio: cambia i colori del codice C';
    this.studio.command = 'colorfulC.openStudio';
    this.update();
  }

  schedule(): void {
    clearTimeout(this.timer);
    this.timer = setTimeout(() => this.update(), 300);
  }

  update(): void {
    const editor = vscode.window.activeTextEditor;
    const isC = editor?.document.languageId === 'c';
    if (!isC || !editor) {
      this.stats.hide();
      this.run.hide();
      this.studio.hide();
      return;
    }
    this.run.show();
    this.studio.show();
    if (!vscode.workspace.getConfiguration('colorfulC').get<boolean>('showStats', true)) {
      this.stats.hide();
      return;
    }
    const s = computeStats(editor.document.getText());
    this.last = s;
    const f = s.functions.length;
    const v = s.variables.length;
    this.stats.text = `$(symbol-method) ${f} ${f === 1 ? 'funzione' : 'funzioni'}  $(symbol-variable) ${v} ${v === 1 ? 'variabile' : 'variabili'}  $(list-ordered) ${s.codeLines} righe`;
    const md = new vscode.MarkdownString(
      `**Colorful C · statistiche**\n\n` +
      `| | |\n|---|---|\n` +
      `| Funzioni | ${f} |\n| Variabili | ${v} |\n| Righe di codice | ${s.codeLines} |\n| Righe di commento | ${s.commentLines} |\n| Righe vuote | ${s.blankLines} |\n| Totale righe | ${s.lines} |\n\n` +
      `Clicca per saltare a una funzione.`
    );
    this.stats.tooltip = md;
    this.stats.show();
  }

  async showDetails(): Promise<void> {
    const editor = vscode.window.activeTextEditor;
    if (!editor || editor.document.languageId !== 'c') {
      void vscode.window.showInformationMessage('Apri un file .c per vedere le sue statistiche.');
      return;
    }
    const doc = editor.document;
    const s = computeStats(doc.getText());
    type Item = vscode.QuickPickItem & { offset?: number };
    const items: Item[] = [
      { label: 'Riepilogo', kind: vscode.QuickPickItemKind.Separator },
      {
        label: `$(info) ${s.codeLines} righe di codice · ${s.commentLines} di commento · ${s.blankLines} vuote`,
        description: `${s.lines} in totale`
      },
      { label: `Funzioni (${s.functions.length})`, kind: vscode.QuickPickItemKind.Separator },
      ...s.functions.map((fn) => ({
        label: `$(symbol-method) ${fn.name}`,
        description: `${fn.returnType} ${fn.name}(${fn.params})`,
        detail: `riga ${doc.positionAt(fn.offset).line + 1} · ${doc.positionAt(fn.bodyEnd).line - doc.positionAt(fn.bodyStart).line + 1} righe`,
        offset: fn.offset
      })),
      { label: `Variabili (${s.variables.length})`, kind: vscode.QuickPickItemKind.Separator },
      ...s.variables.map((g) => ({
        label: `$(symbol-variable) ${g.name}`,
        description: `${g.decls[0].type} · ${g.decls[0].kind}`,
        detail: `usata ${g.uses} ${g.uses === 1 ? 'volta' : 'volte'}`,
        offset: g.decls[0].offset
      }))
    ];
    const pick = await vscode.window.showQuickPick(items, { title: `Statistiche di ${doc.fileName.split(/[\\/]/).pop()}`, matchOnDescription: true });
    if (pick?.offset !== undefined) {
      const pos = doc.positionAt(pick.offset);
      editor.selection = new vscode.Selection(pos, pos);
      editor.revealRange(new vscode.Range(pos, pos), vscode.TextEditorRevealType.InCenter);
    }
  }

  get current(): FileStats | undefined {
    return this.last;
  }

  dispose(): void {
    this.stats.dispose();
    this.run.dispose();
    this.studio.dispose();
  }
}
