import * as vscode from 'vscode';
import * as path from 'path';
import {
  BLANK_TEMPLATE, fillTemplate, PLACEHOLDERS, suggestedFileName, templateDescription, validateTemplateName
} from '../core/templates';

/** Un modello dell'utente: un file .c nella cartella dei modelli. */
export interface UserTemplate {
  name: string;
  uri: vscode.Uri;
  description?: string;
  lines: number;
  preview: string;
}

/**
 * I modelli sono normali file .c dentro lo spazio di Colorful C (globalStorage),
 * cosi' si modificano come qualsiasi file e valgono in tutti i progetti.
 */
export class TemplateStore implements vscode.Disposable {
  readonly dir: vscode.Uri;
  private readonly emitter = new vscode.EventEmitter<void>();
  readonly onDidChange = this.emitter.event;
  private readonly subs: vscode.Disposable[] = [];

  constructor(ctx: vscode.ExtensionContext) {
    this.dir = vscode.Uri.joinPath(ctx.globalStorageUri, 'modelli');
    this.subs.push(
      vscode.workspace.onDidSaveTextDocument((doc) => { if (this.owns(doc.uri)) { this.emitter.fire(); } })
    );
  }

  dispose(): void {
    this.emitter.dispose();
    this.subs.forEach((s) => s.dispose());
  }

  owns(uri: vscode.Uri): boolean {
    return uri.scheme === this.dir.scheme && path.normalize(path.dirname(uri.fsPath)).toLowerCase() === path.normalize(this.dir.fsPath).toLowerCase();
  }

  uriFor(name: string): vscode.Uri {
    return vscode.Uri.joinPath(this.dir, `${name.trim()}.c`);
  }

  async list(): Promise<UserTemplate[]> {
    let entries: [string, vscode.FileType][];
    try {
      entries = await vscode.workspace.fs.readDirectory(this.dir);
    } catch {
      return [];
    }
    const result: UserTemplate[] = [];
    for (const [file, type] of entries) {
      if (type !== vscode.FileType.File || !file.toLowerCase().endsWith('.c')) { continue; }
      const uri = vscode.Uri.joinPath(this.dir, file);
      const code = await this.read(uri);
      const lines = code.split(/\r?\n/);
      result.push({
        name: file.slice(0, -2),
        uri,
        description: templateDescription(code),
        lines: lines.length - (lines[lines.length - 1] === '' ? 1 : 0),
        preview: lines.slice(0, 14).join('\n') + (lines.length > 14 ? '\n…' : '')
      });
    }
    return result.sort((a, b) => a.name.localeCompare(b.name, 'it', { sensitivity: 'base' }));
  }

  async find(name: string): Promise<UserTemplate | undefined> {
    const lower = name.trim().toLowerCase();
    return (await this.list()).find((t) => t.name.toLowerCase() === lower);
  }

  async read(uri: vscode.Uri): Promise<string> {
    // se il modello e' aperto con modifiche non salvate, usa quelle
    const open = vscode.workspace.textDocuments.find((d) => d.uri.toString() === uri.toString());
    if (open) { return open.getText(); }
    return Buffer.from(await vscode.workspace.fs.readFile(uri)).toString('utf8');
  }

  async save(name: string, code: string): Promise<vscode.Uri> {
    await vscode.workspace.fs.createDirectory(this.dir);
    const uri = this.uriFor(name);
    await vscode.workspace.fs.writeFile(uri, Buffer.from(code, 'utf8'));
    this.emitter.fire();
    return uri;
  }

  async remove(t: UserTemplate): Promise<void> {
    await closeEditorsOf(t.uri);
    try {
      await vscode.workspace.fs.delete(t.uri, { useTrash: true });
    } catch {
      await vscode.workspace.fs.delete(t.uri, { useTrash: false });
    }
    this.emitter.fire();
  }

  async rename(t: UserTemplate, newName: string): Promise<vscode.Uri> {
    const target = this.uriFor(newName);
    await closeEditorsOf(t.uri);
    const sameFile = target.fsPath.toLowerCase() === t.uri.fsPath.toLowerCase();
    if (sameFile) {
      // solo maiuscole/minuscole diverse: passa da un nome temporaneo (Windows non distingue)
      const tmp = vscode.Uri.joinPath(this.dir, `.rinomina-${Date.now()}.tmp`);
      await vscode.workspace.fs.rename(t.uri, tmp);
      await vscode.workspace.fs.rename(tmp, target);
    } else {
      await vscode.workspace.fs.rename(t.uri, target, { overwrite: false });
    }
    this.emitter.fire();
    return target;
  }
}

async function closeEditorsOf(uri: vscode.Uri): Promise<void> {
  const tabs = vscode.window.tabGroups.all.flatMap((g) => g.tabs)
    .filter((tab) => tab.input instanceof vscode.TabInputText && tab.input.uri.toString() === uri.toString());
  if (tabs.length) { await vscode.window.tabGroups.close(tabs); }
}

// ------------------------------------------------------------------ vista "I miei modelli"

export class TemplatesProvider implements vscode.TreeDataProvider<UserTemplate> {
  private readonly emitter = new vscode.EventEmitter<void>();
  readonly onDidChangeTreeData = this.emitter.event;

  constructor(private readonly store: TemplateStore) {
    store.onDidChange(() => this.emitter.fire());
  }

  refresh(): void {
    this.emitter.fire();
  }

  getTreeItem(t: UserTemplate): vscode.TreeItem {
    const item = new vscode.TreeItem(t.name, vscode.TreeItemCollapsibleState.None);
    item.iconPath = new vscode.ThemeIcon('file-code');
    item.description = t.description ?? `${t.lines} ${t.lines === 1 ? 'riga' : 'righe'}`;
    const md = new vscode.MarkdownString();
    md.appendMarkdown(`**${t.name}**${t.description ? ` — ${t.description}` : ''}\n\n`);
    md.appendCodeblock(t.preview, 'c');
    md.appendMarkdown('\nClicca per creare un nuovo file da questo modello.');
    item.tooltip = md;
    item.contextValue = 'colorfulC.template';
    item.command = { command: 'colorfulC.newFromTemplate', title: 'Nuovo file', arguments: [t] };
    return item;
  }

  async getChildren(): Promise<UserTemplate[]> {
    const list = await this.store.list();
    void vscode.commands.executeCommand('setContext', 'colorfulC.hasTemplates', list.length > 0);
    return list;
  }
}

// ------------------------------------------------------------------ comandi

export interface CreateTemplateArgs {
  name?: string;
  /** 'file': dal file aperto (o dalla selezione); 'blank': da zero */
  from?: 'file' | 'blank';
  /** contenuto esplicito (usato dai test) */
  code?: string;
  /** non aprire il modello e non mostrare messaggi */
  silent?: boolean;
}

export class TemplateCommands {
  constructor(private readonly store: TemplateStore) {}

  /** Crea un nuovo modello: dal file aperto, dalla selezione o da zero. */
  async create(args: CreateTemplateArgs = {}): Promise<vscode.Uri | undefined> {
    const editor = vscode.window.activeTextEditor;
    const cEditor = editor && editor.document.languageId === 'c' && !this.store.owns(editor.document.uri) ? editor : undefined;
    let from = args.from;
    let code = args.code;
    if (code === undefined && !from) {
      const items: (vscode.QuickPickItem & { value: 'file' | 'selection' | 'blank' })[] = [];
      if (cEditor) {
        const fname = path.basename(cEditor.document.fileName);
        if (!cEditor.selection.isEmpty) {
          items.push({ label: '$(selection) Dal codice selezionato', description: fname, detail: 'Il modello sarà solo la parte che hai selezionato.', value: 'selection' });
        }
        items.push({ label: '$(file-code) Dal file aperto', description: fname, detail: 'Il modello sarà una copia di questo file: poi lo puoi modificare quando vuoi.', value: 'file' });
      }
      items.push({ label: '$(new-file) Da zero', detail: 'Parti da un main vuoto e scrivi il modello come vuoi tu.', value: 'blank' });
      const pick = items.length === 1 ? items[0] : await vscode.window.showQuickPick(items, {
        title: 'Crea un nuovo modello',
        placeHolder: 'Da dove parto?'
      });
      if (!pick) { return undefined; }
      if (pick.value === 'selection' && cEditor) {
        code = cEditor.document.getText(cEditor.selection);
        from = 'file';
      } else {
        from = pick.value === 'selection' ? 'file' : pick.value;
      }
    }
    if (code === undefined) {
      if (from === 'file') {
        if (!cEditor) {
          void vscode.window.showWarningMessage('Colorful C: apri un file .c da salvare come modello.');
          return undefined;
        }
        code = cEditor.document.getText();
      } else {
        code = BLANK_TEMPLATE;
      }
    }

    let name = args.name?.trim();
    if (!name) {
      const proposal = cEditor && from === 'file' && !cEditor.document.isUntitled
        ? path.parse(cEditor.document.fileName).name
        : '';
      name = (await vscode.window.showInputBox({
        title: 'Nome del modello',
        prompt: 'Come lo chiami? (es. Esercizio base, Menu con switch, Verifica)',
        value: proposal,
        validateInput: (v) => validateTemplateName(v)
      }))?.trim();
      if (!name) { return undefined; }
    }
    const invalid = validateTemplateName(name);
    if (invalid) {
      void vscode.window.showErrorMessage(`Colorful C: ${invalid}`);
      return undefined;
    }
    const existing = await this.store.find(name);
    if (existing && !args.silent) {
      const ok = await vscode.window.showWarningMessage(
        `Hai già un modello che si chiama "${existing.name}". Vuoi sostituirlo?`, { modal: true }, 'Sostituisci'
      );
      if (ok !== 'Sostituisci') { return undefined; }
    }
    const uri = await this.store.save(existing?.name ?? name, code);
    if (args.silent) { return uri; }

    if (from === 'blank') {
      await this.openForEditing(uri, true);
    } else {
      void vscode.window.showInformationMessage(
        `💾 Modello "${name}" salvato! Lo ritrovi in "Nuovo programma C da modello" e nella vista I miei modelli.`,
        'Modificalo', 'Prova a usarlo'
      ).then(async (pick) => {
        if (pick === 'Modificalo') { await this.openForEditing(uri, true); }
        if (pick === 'Prova a usarlo') { await this.newFromTemplate(name); }
      });
    }
    return uri;
  }

  /** Apre un modello per modificarlo (si salva con Ctrl+S come un file qualsiasi). */
  async openForEditing(target: vscode.Uri | UserTemplate | undefined, isNew = false): Promise<void> {
    const t = target instanceof vscode.Uri ? target : target?.uri ?? (await this.pickTemplate('Quale modello vuoi modificare?'))?.uri;
    if (!t) { return; }
    const doc = await vscode.workspace.openTextDocument(t);
    const editor = await vscode.window.showTextDocument(doc, { preview: false });
    const cursor = doc.getText().search(/\{\{\s*cursore\s*\}\}/);
    if (cursor >= 0) {
      const pos = doc.positionAt(cursor);
      editor.selection = new vscode.Selection(pos, pos);
    }
    const name = path.parse(t.fsPath).name;
    const tips = PLACEHOLDERS.map((p) => p.key).join(', ');
    void vscode.window.showInformationMessage(
      `✏️ ${isNew ? 'Ecco il tuo nuovo modello' : 'Stai modificando il modello'} "${name}": scrivilo come vuoi e salva con Ctrl+S. Puoi usare i segnaposto ${tips}.`
    );
  }

  async rename(target?: UserTemplate): Promise<vscode.Uri | undefined> {
    const t = target ?? await this.pickTemplate('Quale modello vuoi rinominare?');
    if (!t) { return undefined; }
    const newName = (await vscode.window.showInputBox({
      title: `Rinomina il modello "${t.name}"`,
      value: t.name,
      validateInput: (v) => validateTemplateName(v)
    }))?.trim();
    if (!newName || newName === t.name) { return undefined; }
    const clash = await this.store.find(newName);
    if (clash && clash.name.toLowerCase() !== t.name.toLowerCase()) {
      void vscode.window.showErrorMessage(`Esiste già un modello che si chiama "${clash.name}".`);
      return undefined;
    }
    return this.store.rename(t, newName);
  }

  async remove(target?: UserTemplate, silent = false): Promise<boolean> {
    const t = target ?? await this.pickTemplate('Quale modello vuoi eliminare?');
    if (!t) { return false; }
    if (!silent) {
      const ok = await vscode.window.showWarningMessage(
        `Eliminare il modello "${t.name}"? I programmi che hai già creato con questo modello non cambiano.`,
        { modal: true }, 'Elimina'
      );
      if (ok !== 'Elimina') { return false; }
    }
    await this.store.remove(t);
    return true;
  }

  async openFolder(): Promise<void> {
    await vscode.workspace.fs.createDirectory(this.store.dir);
    await vscode.commands.executeCommand('revealFileInOS', this.store.dir);
  }

  private async pickTemplate(placeHolder: string): Promise<UserTemplate | undefined> {
    const list = await this.store.list();
    if (!list.length) {
      void this.offerFirstTemplate();
      return undefined;
    }
    const pick = await vscode.window.showQuickPick(
      list.map((t) => ({ label: `$(file-code) ${t.name}`, description: t.description, t })),
      { title: 'I miei modelli', placeHolder }
    );
    return pick?.t;
  }

  private async offerFirstTemplate(): Promise<void> {
    const pick = await vscode.window.showInformationMessage('Non hai ancora nessun modello.', 'Crea il tuo primo modello');
    if (pick) { await this.create(); }
  }

  /**
   * Nuovo programma C da uno dei modelli dell'utente.
   * Senza modelli invita a creare il primo.
   */
  async newFromTemplate(target?: string | UserTemplate, fileName?: string): Promise<vscode.TextEditor | undefined> {
    let tpl: UserTemplate | undefined;
    let code: string | undefined;
    if (typeof target === 'string') {
      tpl = await this.store.find(target);
      if (!tpl) {
        void vscode.window.showWarningMessage(`Colorful C: non trovo il modello "${target}".`);
        return undefined;
      }
    } else if (target && 'uri' in target) {
      tpl = target;
    } else {
      // la lista resta aperta finche' l'utente non sceglie (dopo un'eliminazione si riapre)
      for (;;) {
        const choice = await this.chooseTemplate();
        if (!choice) { return undefined; }
        if (choice.kind === 'delete') {
          await this.remove(choice.t);
          continue;
        }
        if (choice.kind === 'edit') {
          await this.openForEditing(choice.t);
          return undefined;
        }
        if (choice.kind === 'create') {
          await this.create();
          return undefined;
        }
        if (choice.kind === 'empty') {
          code = '';
        } else {
          tpl = choice.t;
        }
        break;
      }
    }
    if (tpl) { code = await this.store.read(tpl.uri); }
    return createProgram(code ?? '', tpl ? suggestedFileName(tpl.name) : 'programma.c', fileName, (u) => this.store.owns(u));
  }

  /** La lista "Nuovo programma C": i modelli dell'utente con i pulsanti modifica/elimina. */
  private async chooseTemplate(): Promise<Choice | undefined> {
    type Item = vscode.QuickPickItem & { t?: UserTemplate; action?: 'create' | 'empty' };
    const editBtn: vscode.QuickInputButton = { iconPath: new vscode.ThemeIcon('edit'), tooltip: 'Modifica il modello' };
    const deleteBtn: vscode.QuickInputButton = { iconPath: new vscode.ThemeIcon('trash'), tooltip: 'Elimina il modello' };
    const list = await this.store.list();
    const items: Item[] = list.map((t) => ({
      label: `$(file-code) ${t.name}`,
      description: t.description ?? `${t.lines} ${t.lines === 1 ? 'riga' : 'righe'}`,
      buttons: [editBtn, deleteBtn],
      t
    }));
    const qp = vscode.window.createQuickPick<Item>();
    qp.title = 'Nuovo programma C';
    qp.matchOnDescription = true;
    if (list.length) {
      qp.placeholder = 'Da quale dei tuoi modelli parto?';
      items.push(
        { label: '', kind: vscode.QuickPickItemKind.Separator },
        { label: '$(add) Crea un nuovo modello…', action: 'create' },
        { label: '$(new-file) File C vuoto', action: 'empty' }
      );
    } else {
      qp.placeholder = 'Non hai ancora nessun modello: crea il tuo primo!';
      items.push(
        { label: '$(add) Crea il tuo primo modello', detail: 'Un programma di partenza tutto tuo, da riusare ogni volta che inizi un esercizio.', action: 'create' },
        { label: '$(new-file) File C vuoto', action: 'empty' }
      );
    }
    qp.items = items;

    return new Promise((resolve) => {
      let done = false;
      const finish = (v: Choice | undefined) => {
        if (done) { return; }
        done = true;
        resolve(v);
        qp.dispose();
      };
      qp.onDidAccept(() => {
        const it = qp.selectedItems[0];
        if (!it) { return; }
        if (it.t) {
          finish({ kind: 'use', t: it.t });
        } else if (it.action === 'create') {
          finish({ kind: 'create' });
        } else if (it.action === 'empty') {
          finish({ kind: 'empty' });
        }
      });
      qp.onDidTriggerItemButton((e) => {
        if (!e.item.t) { return; }
        finish(e.button === deleteBtn ? { kind: 'delete', t: e.item.t } : { kind: 'edit', t: e.item.t });
      });
      qp.onDidHide(() => finish(undefined));
      qp.show();
    });
  }
}

type Choice =
  | { kind: 'use'; t: UserTemplate }
  | { kind: 'edit'; t: UserTemplate }
  | { kind: 'delete'; t: UserTemplate }
  | { kind: 'create' }
  | { kind: 'empty' };

/** Crea il nuovo file .c (nella cartella del file aperto o del progetto) e lo apre. */
async function createProgram(
  template: string, proposed: string, fileName: string | undefined, isTemplateFile: (u: vscode.Uri) => boolean
): Promise<vscode.TextEditor | undefined> {
  const active = vscode.window.activeTextEditor?.document;
  const folder = active && !active.isUntitled && active.uri.scheme === 'file' && !isTemplateFile(active.uri)
    ? vscode.Uri.file(path.dirname(active.uri.fsPath))
    : vscode.workspace.workspaceFolders?.[0]?.uri;

  let name = fileName ?? proposed;
  if (folder && !fileName) {
    const input = await vscode.window.showInputBox({
      title: 'Nome del nuovo file',
      value: proposed,
      valueSelection: [0, proposed.length - 2],
      validateInput: (v) => (/^[\w\-. ]+\.c$/.test(v.trim()) ? undefined : 'Il nome deve finire con .c (es. esercizio1.c)')
    });
    if (!input) { return undefined; }
    name = input.trim();
  }
  const filled = fillTemplate(template, { fileName: name, date: new Date() });

  let doc: vscode.TextDocument;
  if (!folder) {
    doc = await vscode.workspace.openTextDocument({ language: 'c', content: filled.code });
  } else {
    let uri = vscode.Uri.joinPath(folder, name);
    for (let i = 2; await exists(uri); i++) {
      uri = vscode.Uri.joinPath(folder, name.replace(/\.c$/, `${i}.c`));
    }
    await vscode.workspace.fs.writeFile(uri, Buffer.from(filled.code, 'utf8'));
    doc = await vscode.workspace.openTextDocument(uri);
  }
  const editor = await vscode.window.showTextDocument(doc);
  if (filled.cursor !== undefined) {
    const pos = doc.positionAt(filled.cursor);
    editor.selection = new vscode.Selection(pos, pos);
    editor.revealRange(new vscode.Range(pos, pos), vscode.TextEditorRevealType.InCenterIfOutsideViewport);
  }
  vscode.window.setStatusBarMessage('$(play) Premi F6 per compilare ed eseguire!', 8000);
  return editor;
}

async function exists(uri: vscode.Uri): Promise<boolean> {
  try {
    await vscode.workspace.fs.stat(uri);
    return true;
  } catch {
    return false;
  }
}
