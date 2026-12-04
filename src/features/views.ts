import * as vscode from 'vscode';
import { codeOnly, findVariables, groupVariables, maskCode, VariableGroup } from '../core/cparser';

interface ActionDef {
  label: string;
  command: string;
  icon: string;
  keys?: string;
  tooltip: string;
}

const ACTIONS: ActionDef[] = [
  { label: 'Compila & Esegui', command: 'colorfulC.compileRun', icon: 'play', keys: 'F6', tooltip: 'Compila il file con gcc e avvia il programma nel terminale' },
  { label: 'Rinomina variabile ovunque', command: 'colorfulC.renameEverywhere', icon: 'edit', keys: 'Ctrl+Alt+R', tooltip: 'Cambia nome a una variabile in tutto il file in un colpo solo' },
  { label: 'Modifica tutte insieme', command: 'colorfulC.editAllOccurrences', icon: 'selection', keys: 'Ctrl+Alt+M', tooltip: 'Mette un cursore su ogni occorrenza: scrivi e cambiano tutte' },
  { label: 'printf di debug', command: 'colorfulC.insertDebugPrintf', icon: 'bug', keys: 'Ctrl+Alt+D', tooltip: 'Stampa il valore della variabile sotto il cursore, col formato giusto' },
  { label: 'Togli printf di debug', command: 'colorfulC.removeDebugPrintf', icon: 'trash', tooltip: 'Cancella tutte le righe marcate // [debug]' },
  { label: 'Aggiungi #include mancanti', command: 'colorfulC.addMissingIncludes', icon: 'library', keys: 'Ctrl+Alt+L', tooltip: 'Aggiunge stdio.h, math.h... se usi le loro funzioni' },
  { label: 'Aggiungi prototipi', command: 'colorfulC.addPrototypes', icon: 'symbol-method', keys: 'Ctrl+Alt+P', tooltip: 'Scrive in cima i prototipi delle funzioni, così puoi metterle anche sotto il main' },
  { label: 'Sistema indentazione', command: 'colorfulC.fixIndentation', icon: 'list-flat', keys: 'Ctrl+Alt+F', tooltip: 'Rimette in ordine i rientri del codice' },
  { label: 'Nuovo programma da modello', command: 'colorfulC.newFromTemplate', icon: 'new-file', tooltip: 'Crea un file .c partendo da uno dei tuoi modelli' },
  { label: 'Salva come modello', command: 'colorfulC.saveAsTemplate', icon: 'save-as', tooltip: 'Salva il file aperto come modello, da riusare quando vuoi' },
  { label: 'Statistiche del file', command: 'colorfulC.showStats', icon: 'graph', tooltip: 'Funzioni, variabili e righe del file' },
  { label: 'Colori e modelli (Studio)', command: 'colorfulC.openStudio', icon: 'paintcan', keys: 'Ctrl+Alt+C', tooltip: 'Apri Colorful C Studio' },
  { label: 'Fai apparire un gatto', command: 'colorfulC.spawnCat', icon: 'heart', keys: 'Ctrl+Alt+G', tooltip: 'Un nuovo gatto nella barra Esplora' }
];

export class ActionsProvider implements vscode.TreeDataProvider<ActionDef> {
  getTreeItem(a: ActionDef): vscode.TreeItem {
    const item = new vscode.TreeItem(a.label, vscode.TreeItemCollapsibleState.None);
    item.iconPath = new vscode.ThemeIcon(a.icon);
    item.description = a.keys;
    item.tooltip = a.keys ? `${a.tooltip}\n\nScorciatoia: ${a.keys}` : a.tooltip;
    item.command = { command: a.command, title: a.label };
    return item;
  }

  getChildren(): ActionDef[] {
    return ACTIONS;
  }
}

const KIND_ICON: Record<string, string> = {
  globale: 'symbol-constant',
  locale: 'symbol-variable',
  parametro: 'symbol-field'
};

export class VariablesProvider implements vscode.TreeDataProvider<VariableGroup> {
  private readonly emitter = new vscode.EventEmitter<void>();
  readonly onDidChangeTreeData = this.emitter.event;
  private groups: VariableGroup[] = [];
  private doc: vscode.TextDocument | undefined;
  private timer: NodeJS.Timeout | undefined;

  constructor() {
    this.refresh();
  }

  /** Ricalcola (con un piccolo ritardo mentre si scrive). */
  schedule(): void {
    clearTimeout(this.timer);
    this.timer = setTimeout(() => this.refresh(), 400);
  }

  refresh(): void {
    const editor = vscode.window.activeTextEditor;
    if (editor && editor.document.languageId === 'c') {
      this.doc = editor.document;
    } else if (editor) {
      this.doc = undefined;
    }
    if (this.doc && !this.doc.isClosed) {
      const masked = maskCode(this.doc.getText());
      this.groups = groupVariables(masked, findVariables(codeOnly(masked)).filter((v) => v.kind !== 'campo'));
    } else {
      this.groups = [];
    }
    void vscode.commands.executeCommand('setContext', 'colorfulC.hasVariables', this.groups.length > 0);
    this.emitter.fire();
  }

  get document(): vscode.TextDocument | undefined {
    return this.doc;
  }

  getTreeItem(g: VariableGroup): vscode.TreeItem {
    const first = g.decls[0];
    const item = new vscode.TreeItem(g.name, vscode.TreeItemCollapsibleState.None);
    const kinds = [...new Set(g.decls.map((d) => d.kind))];
    item.description = `${first.type} · ${g.uses} ${g.uses === 1 ? 'uso' : 'usi'}`;
    item.iconPath = new vscode.ThemeIcon(KIND_ICON[first.kind] ?? 'symbol-variable');
    const where = g.decls.map((d) => `• ${d.type} (${d.kind}${d.fn ? ` in ${d.fn.name}` : ''})`).join('\n');
    item.tooltip = new vscode.MarkdownString(`**${g.name}** — ${kinds.join(', ')}\n\n${where.replace(/\*/g, '\\*')}\n\nUsata ${g.uses} volte. Clicca per andare alla dichiarazione, ✏️ per rinominarla ovunque.`);
    item.contextValue = 'colorfulC.variable';
    item.command = { command: 'colorfulC.variables.reveal', title: 'Vai', arguments: [g] };
    return item;
  }

  getChildren(): VariableGroup[] {
    return this.groups;
  }
}
