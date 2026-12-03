/**
 * Colorful C - il C a colori, per chi sta imparando.
 * Fatta da Manuel Polito.
 */
import * as vscode from 'vscode';
import { loadCatalog } from './features/catalog';
import { StudioPanel } from './features/studio';
import { applyColors, ColorState, resetColors } from './features/colorsApply';
import { Compiler } from './features/compile';
import {
  addMissingIncludes, editAllOccurrences, fixIndentation, IncludeQuickFix, insertDebugPrintf, newFromTemplate,
  removeDebugPrintf, renameEverywhere, RenameArgs
} from './features/editing';
import { ActionsProvider, VariablesProvider } from './features/views';
import { StatusBar } from './features/statusBar';
import { CatViewProvider } from './features/cats';
import { VariableGroup } from './core/cparser';

const WELCOMED_KEY = 'colorfulC.welcomed';

export interface ColorfulCApi {
  cats: CatViewProvider;
  compiler: Compiler;
  variables: VariablesProvider;
  statusBar: StatusBar;
  colors: {
    apply(state: ColorState): Promise<void>;
    reset(): Promise<void>;
  };
}

export function activate(ctx: vscode.ExtensionContext): ColorfulCApi {
  const catalog = loadCatalog(ctx.extensionPath);
  const cats = new CatViewProvider(ctx);
  const compiler = new Compiler({ onResult: (mood, text) => cats.react(mood, text) });
  const variables = new VariablesProvider();
  const statusBar = new StatusBar();

  const reg = (id: string, fn: (...args: any[]) => unknown) => ctx.subscriptions.push(vscode.commands.registerCommand(id, fn));

  reg('colorfulC.openStudio', () => StudioPanel.show(ctx, catalog));
  reg('colorfulC.compileRun', () => compiler.compileAndRun(true));
  reg('colorfulC.compileOnly', () => compiler.compileAndRun(false));
  reg('colorfulC.renameEverywhere', (args?: RenameArgs) => renameEverywhere(isArgs(args) ? args : {}));
  reg('colorfulC.editAllOccurrences', () => editAllOccurrences());
  reg('colorfulC.insertDebugPrintf', () => insertDebugPrintf());
  reg('colorfulC.removeDebugPrintf', () => removeDebugPrintf());
  reg('colorfulC.addMissingIncludes', () => addMissingIncludes());
  reg('colorfulC.fixIndentation', () => fixIndentation());
  reg('colorfulC.newFromTemplate', (id?: string) => newFromTemplate(typeof id === 'string' ? id : undefined));
  reg('colorfulC.showStats', () => statusBar.showDetails());
  reg('colorfulC.spawnCat', () => cats.spawn());
  reg('colorfulC.throwYarn', () => cats.throwYarn());
  reg('colorfulC.removeCats', () => cats.clear());
  reg('colorfulC.resetColors', async () => {
    await resetColors(ctx);
    void vscode.window.showInformationMessage('Colorful C: colori originali ripristinati.');
  });
  reg('colorfulC.runAction', (command: string) => vscode.commands.executeCommand(command));
  reg('colorfulC.variables.refresh', () => variables.refresh());
  reg('colorfulC.variables.reveal', async (g: VariableGroup) => {
    const doc = variables.document;
    if (!doc || !g) { return; }
    const editor = await vscode.window.showTextDocument(doc, { preserveFocus: false });
    const pos = doc.positionAt(g.decls[0].offset);
    editor.selection = new vscode.Selection(pos, pos.translate(0, g.name.length));
    editor.revealRange(editor.selection, vscode.TextEditorRevealType.InCenterIfOutsideViewport);
  });
  reg('colorfulC.variables.rename', async (g: VariableGroup) => {
    const doc = variables.document;
    if (!doc || !g) { return; }
    await vscode.window.showTextDocument(doc, { preserveFocus: false });
    await renameEverywhere({ from: g.name });
    variables.refresh();
  });

  ctx.subscriptions.push(
    vscode.window.registerTreeDataProvider('colorfulC.actions', new ActionsProvider()),
    vscode.window.registerTreeDataProvider('colorfulC.variables', variables),
    vscode.window.registerWebviewViewProvider(CatViewProvider.viewId, cats, { webviewOptions: { retainContextWhenHidden: true } }),
    vscode.languages.registerCodeActionsProvider({ language: 'c' }, new IncludeQuickFix(), { providedCodeActionKinds: IncludeQuickFix.kinds }),
    compiler,
    statusBar,
    vscode.window.onDidChangeActiveTextEditor(() => {
      statusBar.update();
      variables.refresh();
    }),
    vscode.workspace.onDidChangeTextDocument((e) => {
      if (e.document.languageId !== 'c' || e.document !== vscode.window.activeTextEditor?.document) { return; }
      statusBar.schedule();
      variables.schedule();
    }),
    vscode.workspace.onDidChangeConfiguration((e) => {
      if (e.affectsConfiguration('colorfulC.showStats')) { statusBar.update(); }
    })
  );

  maybeWelcome(ctx, catalog);
  return {
    cats,
    compiler,
    variables,
    statusBar,
    colors: {
      apply: (state) => applyColors(ctx, state, catalog.presets),
      reset: () => resetColors(ctx)
    }
  };
}

/** "Appena la avvii si apre la GUI": lo Studio si apre da solo la prima volta (o sempre, se scelto). */
function maybeWelcome(ctx: vscode.ExtensionContext, catalog: ReturnType<typeof loadCatalog>): void {
  if (ctx.extensionMode === vscode.ExtensionMode.Test) { return; }
  const mode = vscode.workspace.getConfiguration('colorfulC').get<string>('openStudioOnStartup', 'firstTime');
  const welcomed = ctx.globalState.get<boolean>(WELCOMED_KEY, false);
  const hasC = () => vscode.window.visibleTextEditors.some((e) => e.document.languageId === 'c');
  if (mode === 'never') { return; }
  if (mode === 'firstTime' && welcomed) { return; }
  if (mode === 'always' && !hasC()) {
    // con "sempre" si apre solo quando c'e' davvero un file C aperto
    const sub = vscode.window.onDidChangeActiveTextEditor((e) => {
      if (e?.document.languageId === 'c') {
        sub.dispose();
        StudioPanel.show(ctx, catalog);
      }
    });
    ctx.subscriptions.push(sub);
    return;
  }
  void ctx.globalState.update(WELCOMED_KEY, true);
  StudioPanel.show(ctx, catalog);
  if (!welcomed) {
    void vscode.window.showInformationMessage(
      '🌈 Benvenuto in Colorful C! Scegli i colori nello Studio. Con F6 compili ed esegui, con Ctrl+Alt+R rinomini una variabile ovunque.',
      'Guida rapida', 'Fai apparire un gatto'
    ).then((pick) => {
      if (pick === 'Guida rapida') {
        void vscode.commands.executeCommand('workbench.action.openWalkthrough', `${ctx.extension.id}#colorfulC.start`, false);
      } else if (pick === 'Fai apparire un gatto') {
        void cats().spawn();
      }
    });
  }
  function cats(): { spawn(): Promise<unknown> } {
    return { spawn: () => Promise.resolve(vscode.commands.executeCommand('colorfulC.spawnCat')) };
  }
}

function isArgs(a: unknown): a is RenameArgs {
  return !!a && typeof a === 'object' && !(a instanceof vscode.Uri);
}

export function deactivate(): void {
  // niente da fare: tutto viene chiuso con ctx.subscriptions
}
