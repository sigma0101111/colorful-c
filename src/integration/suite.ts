// Test di integrazione: girano dentro VS Code e usano i veri comandi dell'estensione.
import * as vscode from 'vscode';
import * as assert from 'assert';
import * as path from 'path';
import type { ColorfulCApi } from '../extension';

const SRC = `#include <stdio.h>

int somma(int n) {
    int totale = 0;
    for (int i = 1; i <= n; i++) {
        totale += i; // totale parziale
    }
    return totale;
}

int main(void) {
    float media = 2.5f;
    printf("totale = %d %f\\n", somma(10), media);
    return 0;
}
`;

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

export async function run(): Promise<void> {
  const results: string[] = [];
  let failed = 0;
  const test = async (name: string, fn: () => Promise<void>) => {
    try {
      await fn();
      results.push(`  ✔ ${name}`);
    } catch (err) {
      failed++;
      results.push(`  ✘ ${name}\n      ${(err as Error).stack ?? err}`);
    }
  };

  const ws = vscode.workspace.workspaceFolders![0].uri;
  const file = (name: string) => vscode.Uri.joinPath(ws, name);
  const openC = async (name: string, text: string) => {
    await vscode.workspace.fs.writeFile(file(name), Buffer.from(text, 'utf8'));
    const doc = await vscode.workspace.openTextDocument(file(name));
    const editor = await vscode.window.showTextDocument(doc);
    assert.strictEqual(doc.languageId, 'c');
    return editor;
  };
  const cursorOn = (editor: vscode.TextEditor, needle: string, nth = 0) => {
    const text = editor.document.getText();
    let idx = -1;
    for (let i = 0; i <= nth; i++) { idx = text.indexOf(needle, idx + 1); }
    const pos = editor.document.positionAt(idx);
    editor.selection = new vscode.Selection(pos, pos);
  };

  const ext = vscode.extensions.getExtension<ColorfulCApi>('manuelpolito.colorful-c');
  let api!: ColorfulCApi;

  await test('l\'estensione si attiva', async () => {
    assert.ok(ext, 'estensione non trovata');
    await openC('prova.c', SRC);
    api = await ext!.activate();
    assert.ok(api.cats && api.compiler && api.variables);
  });

  await test('tutti i comandi sono registrati', async () => {
    const all = await vscode.commands.getCommands(true);
    const mine = (ext!.packageJSON.contributes.commands as { command: string }[]).map((c) => c.command);
    for (const c of mine) { assert.ok(all.includes(c), `manca il comando ${c}`); }
  });

  await test('rinomina ovunque cambia codice ma non commenti e stringhe', async () => {
    const editor = await openC('rinomina.c', SRC);
    cursorOn(editor, 'totale = 0');
    const n = await vscode.commands.executeCommand<number>('colorfulC.renameEverywhere', { to: 'risultato', silent: true, scope: 'file' });
    assert.strictEqual(n, 3); // dichiarazione, +=, return
    const text = editor.document.getText();
    assert.ok(text.includes('int risultato = 0;'));
    assert.ok(text.includes('risultato += i; // totale parziale'), 'il commento non deve cambiare');
    assert.ok(text.includes('printf("totale = %d'), 'la stringa non deve cambiare');
    assert.ok(text.includes('return risultato;'));
  });

  await test('rinomina rifiuta nomi non validi', async () => {
    const editor = await openC('rinomina2.c', SRC);
    cursorOn(editor, 'media');
    const n = await vscode.commands.executeCommand<number>('colorfulC.renameEverywhere', { to: 'int', silent: true, scope: 'file' });
    assert.strictEqual(n, 0);
    assert.ok(editor.document.getText().includes('float media'));
  });

  await test('modifica tutte insieme mette un cursore per occorrenza', async () => {
    const editor = await openC('multi.c', SRC);
    cursorOn(editor, 'i = 1');
    const n = await vscode.commands.executeCommand<number>('colorfulC.editAllOccurrences');
    assert.strictEqual(n, 4);
    assert.strictEqual(editor.selections.length, 4);
    assert.strictEqual(editor.document.getText(editor.selections[0]), 'i');
  });

  await test('printf di debug con il formato giusto (e rimozione)', async () => {
    const editor = await openC('debug.c', SRC);
    cursorOn(editor, 'media = 2.5f');
    await vscode.commands.executeCommand('colorfulC.insertDebugPrintf');
    const line = editor.document.lineAt(editor.selection.active.line + 1).text;
    assert.strictEqual(line, '    printf("[debug] media = %f\\n", media); // [debug]');
    const removed = await vscode.commands.executeCommand<number>('colorfulC.removeDebugPrintf');
    assert.strictEqual(removed, 1);
    assert.strictEqual(editor.document.getText(), SRC);
  });

  await test('aggiunge gli #include mancanti', async () => {
    const editor = await openC('include.c', 'int main(void) {\n    printf("%f", sqrt(2.0));\n    return 0;\n}\n');
    const added = await vscode.commands.executeCommand<string[]>('colorfulC.addMissingIncludes');
    assert.deepStrictEqual([...added].sort(), ['math.h', 'stdio.h']);
    assert.ok(editor.document.getText().startsWith('#include <stdio.h>\n#include <math.h>\n\nint main'));
  });

  await test('sistema l\'indentazione', async () => {
    const editor = await openC('indent.c', 'int main(void) {\nint x = 1;\nif (x) {\nx++;\n}\nreturn 0;\n}\n');
    await vscode.commands.executeCommand('colorfulC.fixIndentation');
    const unit = editor.options.insertSpaces ? ' '.repeat(Number(editor.options.tabSize)) : '\t';
    assert.strictEqual(editor.document.getText(), `int main(void) {\n${unit}int x = 1;\n${unit}if (x) {\n${unit}${unit}x++;\n${unit}}\n${unit}return 0;\n}\n`);
  });

  await test('statistiche e vista variabili', async () => {
    await openC('stats.c', SRC);
    api.statusBar.update();
    api.variables.refresh();
    assert.strictEqual(api.statusBar.current?.functions.length, 2);
    const names = api.variables.getChildren().map((g) => g.name);
    assert.deepStrictEqual(names, ['n', 'totale', 'i', 'media']);
  });

  await test('nuovo programma da modello', async () => {
    const ed = await vscode.commands.executeCommand<vscode.TextEditor>('colorfulC.newFromTemplate', 'array');
    assert.ok(ed);
    assert.strictEqual(path.basename(ed!.document.uri.fsPath), 'array.c');
    assert.ok(ed!.document.getText().includes('int voti[N]'));
  });

  await test('Compila & Esegui: errori spiegati in italiano', async () => {
    const cfg = vscode.workspace.getConfiguration('colorfulC');
    await cfg.update('compiler', process.execPath, vscode.ConfigurationTarget.Global);
    await cfg.update('compilerFlags', [process.env.COLORFULC_FAKE_GCC!], vscode.ConfigurationTarget.Global);
    const editor = await openC('errori.c', 'int main(void) {\n    printf("ciao");\n    ERRORE\n}\n');
    const ok = await api.compiler.compileAndRun(true);
    assert.strictEqual(ok, false);
    const diags = vscode.languages.getDiagnostics(editor.document.uri);
    assert.strictEqual(diags.length, 3, JSON.stringify(diags.map((d) => d.message)));
    const undeclared = diags.find((d) => d.message.includes("'ERRORE'"))!;
    assert.match(undeclared.message, /non esiste qui/);
    assert.strictEqual(undeclared.range.start.line, 2);
    const printf = diags.find((d) => d.code === 'include:stdio.h');
    assert.ok(printf, 'manca il codice per la correzione rapida');
    const fixes = await vscode.commands.executeCommand<vscode.CodeAction[]>('vscode.executeCodeActionProvider', editor.document.uri, printf!.range);
    assert.ok(fixes.some((f) => f.title === 'Aggiungi #include <stdio.h>'));
  });

  await test('Compila & Esegui: successo apre il terminale', async () => {
    await openC('giusto.c', 'int main(void) {\n    return 0;\n}\n');
    const ok = await api.compiler.compileAndRun(true);
    assert.strictEqual(ok, true);
    await sleep(500);
    assert.ok(vscode.window.terminals.some((t) => t.name === '▶ Colorful C'));
    await vscode.workspace.getConfiguration('colorfulC').update('compiler', undefined, vscode.ConfigurationTarget.Global);
    await vscode.workspace.getConfiguration('colorfulC').update('compilerFlags', undefined, vscode.ConfigurationTarget.Global);
  });

  await test('applica colori e tema, poi ripristina', async () => {
    const before = vscode.workspace.getConfiguration('workbench').get<string>('colorTheme');
    await api.colors.apply({ tokens: { keywords: '#FF0000', strings: '#00FF00' }, styles: { keywords: { bold: true } }, presetId: 'neon', applyTheme: true });
    const tcc = vscode.workspace.getConfiguration('editor').inspect<{ textMateRules: { name: string; settings: { foreground: string } }[] }>('tokenColorCustomizations')!.globalValue!;
    const mine = tcc.textMateRules.filter((r) => r.name.startsWith('Colorful C'));
    assert.strictEqual(mine.length, 2);
    assert.strictEqual(vscode.workspace.getConfiguration('workbench').get('colorTheme'), 'Colorful C · Neon Notte');
    const sem = vscode.workspace.getConfiguration('editor').inspect<{ rules: Record<string, unknown> }>('semanticTokenColorCustomizations')!.globalValue!;
    assert.ok(sem.rules['label:c']);
    await api.colors.reset();
    const after = vscode.workspace.getConfiguration('editor').inspect('tokenColorCustomizations')!.globalValue;
    assert.strictEqual(after, undefined);
    assert.strictEqual(vscode.workspace.getConfiguration('workbench').get('colorTheme'), before);
  });

  await test('i temi Colorful C sono validi', async () => {
    for (const t of ext!.packageJSON.contributes.themes as { label: string }[]) {
      await vscode.workspace.getConfiguration('workbench').update('colorTheme', t.label, vscode.ConfigurationTarget.Global);
      await sleep(150);
      assert.strictEqual(vscode.window.activeColorTheme.kind === vscode.ColorThemeKind.Light, t.label.includes('Caramella') || t.label.includes('Carta'), t.label);
    }
    await vscode.workspace.getConfiguration('workbench').update('colorTheme', undefined, vscode.ConfigurationTarget.Global);
  });

  await test('lo Studio si apre', async () => {
    await vscode.commands.executeCommand('colorfulC.openStudio');
    await sleep(800);
    const tabs = vscode.window.tabGroups.all.flatMap((g) => g.tabs);
    assert.ok(tabs.some((t) => t.label === 'Colorful C Studio'));
  });

  await test('appare un gatto', async () => {
    const cat = await api.cats.spawn();
    assert.ok(cat && cat.name);
    assert.strictEqual(api.cats.cats.length, 1);
    await vscode.commands.executeCommand('colorfulC.throwYarn');
    api.cats.react('happy', 'Compilato!');
    await vscode.commands.executeCommand('colorfulC.removeCats');
    assert.strictEqual(api.cats.cats.length, 0);
  });

  console.log('\nColorful C - test di integrazione\n' + results.join('\n') + `\n\n${results.length - failed} ok, ${failed} falliti\n`);
  if (failed) { throw new Error(`${failed} test falliti`); }
}
