import * as vscode from 'vscode';
import * as path from 'path';
import * as fs from 'fs';
import { spawn } from 'child_process';
import { findOccurrences, maskCode } from '../core/cparser';
import { parseGccOutput, parseLinkerErrors } from '../core/gccErrors';

export type CompileMood = 'happy' | 'sad' | 'warning';

export interface CompileHooks {
  /** chiamata a fine compilazione (per far reagire i gatti) */
  onResult?: (mood: CompileMood, text: string) => void;
}

const INSTALL_HELP = 'https://code.visualstudio.com/docs/cpp/config-mingw';

/** Compila & Esegui: compila il file C con gcc, mostra gli errori in italiano e avvia il programma. */
export class Compiler implements vscode.Disposable {
  private readonly diagnostics = vscode.languages.createDiagnosticCollection('Colorful C');
  private readonly output = vscode.window.createOutputChannel('Colorful C');
  private runTerminal: vscode.Terminal | undefined;
  private readonly subs: vscode.Disposable[] = [];
  private busy = false;

  constructor(private readonly hooks: CompileHooks = {}) {
    this.subs.push(
      vscode.window.onDidCloseTerminal((t) => { if (t === this.runTerminal) { this.runTerminal = undefined; } }),
      // quando l'utente modifica il file, le vecchie sottolineature non valgono piu'
      vscode.workspace.onDidChangeTextDocument((e) => {
        if (e.contentChanges.length && this.diagnostics.has(e.document.uri)) { this.diagnostics.delete(e.document.uri); }
      })
    );
  }

  dispose(): void {
    this.diagnostics.dispose();
    this.output.dispose();
    this.subs.forEach((s) => s.dispose());
  }

  getDiagnostics(): vscode.DiagnosticCollection {
    return this.diagnostics;
  }

  async compileAndRun(run: boolean): Promise<boolean> {
    const editor = vscode.window.activeTextEditor;
    const doc = editor?.document;
    if (!doc || doc.languageId !== 'c') {
      void vscode.window.showWarningMessage('Colorful C: apri un file .c per compilarlo.');
      return false;
    }
    if (this.busy) { return false; }
    if (doc.isUntitled) {
      const choice = await vscode.window.showInformationMessage('Prima di compilare devi salvare il file con un nome (es. programma.c).', 'Salva');
      if (choice === 'Salva') { await vscode.commands.executeCommand('workbench.action.files.save'); }
      return false;
    }
    if (doc.isDirty) { await doc.save(); }

    const config = vscode.workspace.getConfiguration('colorfulC');
    const compiler = config.get<string>('compiler', 'gcc') || 'gcc';
    const flags = config.get<string[]>('compilerFlags', ['-Wall', '-g']);
    const linker = config.get<string[]>('linkerFlags', ['-lm']);
    const file = doc.uri.fsPath;
    const dir = path.dirname(file);
    const exe = path.join(dir, path.parse(file).name + (process.platform === 'win32' ? '.exe' : ''));

    // su Windows il .exe di prima e' bloccato finche' il programma gira: chiudiamo il terminale
    if (this.runTerminal) {
      this.runTerminal.dispose();
      this.runTerminal = undefined;
      await delay(350);
    }

    this.busy = true;
    this.diagnostics.clear();
    const args = [...flags, '-fdiagnostics-color=never', file, '-o', exe, ...linker];
    this.output.appendLine(`\n▶ ${compiler} ${args.map(quote).join(' ')}`);

    let result: { code: number | null; out: string; notFound: boolean };
    try {
      result = await vscode.window.withProgress(
        { location: vscode.ProgressLocation.Window, title: '$(sync~spin) Colorful C: compilo...' },
        () => runProcess(compiler, args, dir)
      );
    } finally {
      this.busy = false;
    }

    if (result.notFound) {
      void vscode.window.showErrorMessage(
        `Colorful C non trova il compilatore "${compiler}". Per compilare il C serve gcc installato sul computer.`,
        'Come installarlo', 'Imposta il percorso'
      ).then((pick) => {
        if (pick === 'Come installarlo') { void vscode.env.openExternal(vscode.Uri.parse(INSTALL_HELP)); }
        if (pick === 'Imposta il percorso') { void vscode.commands.executeCommand('workbench.action.openSettings', 'colorfulC.compiler'); }
      });
      this.hooks.onResult?.('sad', 'Non trovo gcc!');
      return false;
    }

    this.output.append(result.out);
    const explain = config.get<boolean>('explainErrors', true);
    const diags = parseGccOutput(result.out).filter((d) => d.severity !== 'note');
    const byFile = new Map<string, vscode.Diagnostic[]>();
    for (const d of diags) {
      const target = path.isAbsolute(d.file) ? d.file : path.join(dir, d.file);
      const line = Math.max(0, d.line - 1);
      const col = Math.max(0, d.column - 1);
      const range = this.rangeFor(target === file ? doc : undefined, line, col);
      const message = explain && d.hint ? `${d.hint}\n(gcc: ${d.message})` : d.message;
      const diag = new vscode.Diagnostic(range, message, d.severity === 'warning' ? vscode.DiagnosticSeverity.Warning : vscode.DiagnosticSeverity.Error);
      diag.source = 'Colorful C';
      if (d.code) { diag.code = d.code; }
      const key = path.normalize(target);
      byFile.set(key, [...(byFile.get(key) ?? []), diag]);
    }
    // errori del linker: li mettiamo sulla riga in cui si usa la funzione mancante
    if (result.code !== 0) {
      const masked = maskCode(doc.getText());
      for (const le of parseLinkerErrors(result.out)) {
        const occ = findOccurrences(masked, le.symbol)[0];
        const pos = occ !== undefined ? doc.positionAt(occ) : new vscode.Position(0, 0);
        const range = occ !== undefined ? new vscode.Range(pos, pos.translate(0, le.symbol.length)) : doc.lineAt(0).range;
        const diag = new vscode.Diagnostic(range, explain ? `${le.hint}\n(linker: ${le.message})` : le.message, vscode.DiagnosticSeverity.Error);
        diag.source = 'Colorful C';
        const key = path.normalize(file);
        byFile.set(key, [...(byFile.get(key) ?? []), diag]);
      }
    }
    for (const [f, list] of byFile) { this.diagnostics.set(vscode.Uri.file(f), list); }

    const all = [...byFile.values()].flat();
    const errors = all.filter((d) => d.severity === vscode.DiagnosticSeverity.Error).length;
    const warnings = all.filter((d) => d.severity === vscode.DiagnosticSeverity.Warning).length;

    if (result.code !== 0) {
      const what = errors === 1 ? '1 errore' : `${errors || 'alcuni'} errori`;
      this.hooks.onResult?.('sad', `Miao? ${what}...`);
      void vscode.window.showErrorMessage(
        `❌ Compilazione non riuscita: ${what}. Le righe sbagliate sono sottolineate in rosso: passaci sopra col mouse per la spiegazione.`,
        'Vai al primo errore', 'Mostra output'
      ).then((pick) => {
        if (pick === 'Vai al primo errore') { void vscode.commands.executeCommand('editor.action.marker.nextInFiles'); }
        if (pick === 'Mostra output') { this.output.show(true); }
      });
      return false;
    }

    if (warnings) {
      void vscode.window.showWarningMessage(
        `⚠️ Compilato, ma con ${warnings === 1 ? '1 avviso' : `${warnings} avvisi`} (sottolineati in giallo). Il programma parte lo stesso.`
      );
      this.hooks.onResult?.('warning', 'Compilato, con qualche avviso');
    } else {
      this.hooks.onResult?.('happy', run ? 'Compilato! Via!' : 'Compilato!');
    }

    if (!run) {
      if (!warnings) { void vscode.window.showInformationMessage('✅ Compilato senza errori!'); }
      return true;
    }
    this.runInTerminal(exe, dir);
    return true;
  }

  private rangeFor(doc: vscode.TextDocument | undefined, line: number, col: number): vscode.Range {
    if (!doc || line >= doc.lineCount) { return new vscode.Range(line, col, line, col + 1); }
    const text = doc.lineAt(line).text;
    const c = Math.min(col, Math.max(0, text.length - 1));
    const word = doc.getWordRangeAtPosition(new vscode.Position(line, c));
    if (word) { return word; }
    if (text.trim().length) {
      // sottolinea da quel punto fino a fine riga
      return new vscode.Range(line, c, line, Math.max(c + 1, text.length));
    }
    return doc.lineAt(line).range;
  }

  private runInTerminal(exe: string, dir: string): void {
    const isWin = process.platform === 'win32';
    const options: vscode.TerminalOptions = {
      name: '▶ Colorful C',
      cwd: dir,
      iconPath: new vscode.ThemeIcon('play'),
      color: new vscode.ThemeColor('terminal.ansiMagenta')
    };
    let command: string;
    if (isWin) {
      options.shellPath = process.env.ComSpec || 'cmd.exe';
      // /V:ON: !errorlevel! viene letto dopo che il programma e' finito (il valore del return del main)
      const delayed = !exe.includes('!');
      options.shellArgs = delayed ? ['/V:ON', '/K', 'chcp 65001 >nul'] : ['/K', 'chcp 65001 >nul'];
      command = delayed
        ? `cls & "${exe}" & echo. & echo ---- Programma terminato (codice !errorlevel!) ----`
        : `cls & "${exe}" & echo. & echo ---- Programma terminato ----`;
    } else {
      if (fs.existsSync('/bin/bash')) { options.shellPath = '/bin/bash'; }
      command = `clear; "${exe}"; echo; echo "---- Programma terminato (codice $?) ----"`;
    }
    this.runTerminal = vscode.window.createTerminal(options);
    this.runTerminal.show(false);
    this.runTerminal.sendText(command, true);
  }
}

function runProcess(cmd: string, args: string[], cwd: string): Promise<{ code: number | null; out: string; notFound: boolean }> {
  return new Promise((resolve) => {
    let out = '';
    let settled = false;
    const done = (v: { code: number | null; out: string; notFound: boolean }) => {
      if (!settled) { settled = true; resolve(v); }
    };
    try {
      // LC_ALL=C: messaggi di gcc in inglese, cosi' Colorful C li riconosce e li spiega in italiano
      const child = spawn(cmd, args, { cwd, env: { ...process.env, LC_ALL: 'C', LANG: 'C' }, windowsHide: true });
      const timer = setTimeout(() => { child.kill(); out += '\n(Colorful C: compilazione interrotta dopo 60 secondi)\n'; }, 60000);
      child.stdout.on('data', (d) => { out += d.toString(); });
      child.stderr.on('data', (d) => { out += d.toString(); });
      child.on('error', (err: NodeJS.ErrnoException) => {
        clearTimeout(timer);
        done({ code: -1, out: out + String(err.message) + '\n', notFound: err.code === 'ENOENT' });
      });
      child.on('close', (code) => {
        clearTimeout(timer);
        done({ code, out, notFound: false });
      });
    } catch (err) {
      done({ code: -1, out: String(err), notFound: true });
    }
  });
}

function quote(a: string): string {
  return /\s/.test(a) ? `"${a}"` : a;
}

function delay(ms: number): Promise<void> {
  return new Promise((r) => setTimeout(r, ms));
}
