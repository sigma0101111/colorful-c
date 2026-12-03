import * as vscode from 'vscode';
import { isHexColor, Preset, sanitize } from '../core/colors';
import { applyColors, getCurrent, getUserPresets, resetColors, setUserPresets, UserPreset } from './colorsApply';
import { Catalog } from './catalog';

/** Colorful C Studio: la finestra per scegliere colori e modelli. */
export class StudioPanel {
  static current: StudioPanel | undefined;
  private readonly disposables: vscode.Disposable[] = [];

  static show(ctx: vscode.ExtensionContext, catalog: Catalog): StudioPanel {
    if (StudioPanel.current) {
      StudioPanel.current.panel.reveal(vscode.ViewColumn.Active);
      return StudioPanel.current;
    }
    const panel = vscode.window.createWebviewPanel(
      'colorfulC.studio',
      'Colorful C Studio',
      vscode.ViewColumn.Active,
      {
        enableScripts: true,
        retainContextWhenHidden: true,
        localResourceRoots: [vscode.Uri.joinPath(ctx.extensionUri, 'media')]
      }
    );
    panel.iconPath = vscode.Uri.joinPath(ctx.extensionUri, 'media', 'icon.png');
    StudioPanel.current = new StudioPanel(panel, ctx, catalog);
    return StudioPanel.current;
  }

  private constructor(
    readonly panel: vscode.WebviewPanel,
    private readonly ctx: vscode.ExtensionContext,
    private readonly catalog: Catalog
  ) {
    panel.webview.html = this.html();
    panel.onDidDispose(() => this.dispose(), null, this.disposables);
    panel.webview.onDidReceiveMessage((msg) => this.onMessage(msg), null, this.disposables);
  }

  private dispose(): void {
    StudioPanel.current = undefined;
    while (this.disposables.length) { this.disposables.pop()?.dispose(); }
  }

  private post(msg: unknown): void {
    void this.panel.webview.postMessage(msg);
  }

  private async onMessage(msg: { type: string; [k: string]: unknown }): Promise<void> {
    try {
      switch (msg.type) {
        case 'ready':
          this.post({
            type: 'init',
            categories: this.catalog.categories,
            presets: this.catalog.presets,
            userPresets: getUserPresets(this.ctx),
            current: getCurrent(this.ctx),
            version: this.ctx.extension.packageJSON.version
          });
          break;
        case 'apply': {
          const { tokens, styles } = sanitize(msg.tokens, msg.styles);
          const presetId = typeof msg.presetId === 'string' ? msg.presetId : undefined;
          await applyColors(this.ctx, { tokens, styles, presetId, applyTheme: !!msg.applyTheme }, this.catalog.presets);
          const preset = this.catalog.presets.find((p) => p.id === presetId);
          this.post({
            type: 'applied',
            message: msg.applyTheme && preset
              ? `Fatto! Colori e tema "${preset.name}" applicati.`
              : 'Fatto! I nuovi colori sono attivi nei file C.'
          });
          await this.showSomeCFile();
          break;
        }
        case 'reset':
          await resetColors(this.ctx);
          this.post({ type: 'applied', message: 'Colori originali ripristinati.' });
          break;
        case 'savePreset': {
          const { tokens, styles } = sanitize(msg.tokens, msg.styles);
          const name = String(msg.name ?? '').trim().slice(0, 40) || 'Il mio modello';
          const base = this.catalog.presets.find((p) => p.id === msg.basePresetId) ?? this.catalog.presets[0];
          const ui = msg.ui && typeof msg.ui === 'object' ? { ...base.ui, ...pickColors(msg.ui as Record<string, unknown>) } : base.ui;
          const preset: UserPreset = {
            id: `user-${Date.now()}`,
            name,
            description: 'Creato da te',
            type: msg.dark === false ? 'light' : 'dark',
            baseId: base.id,
            ui,
            tokens,
            styles,
            user: true
          };
          const list = [preset, ...getUserPresets(this.ctx)];
          await setUserPresets(this.ctx, list);
          this.post({ type: 'userPresets', userPresets: list, selectId: preset.id });
          break;
        }
        case 'deletePreset': {
          const list = getUserPresets(this.ctx).filter((p) => p.id !== msg.id);
          await setUserPresets(this.ctx, list);
          this.post({ type: 'userPresets', userPresets: list });
          break;
        }
        case 'command': {
          const allowed = ['colorfulC.spawnCat', 'colorfulC.newFromTemplate', 'colorfulC.compileRun'];
          if (typeof msg.command === 'string' && allowed.includes(msg.command)) {
            await vscode.commands.executeCommand(msg.command);
          }
          break;
        }
      }
    } catch (err) {
      const text = err instanceof Error ? err.message : String(err);
      this.post({ type: 'error', message: text });
      void vscode.window.showErrorMessage(`Colorful C: ${text}`);
    }
  }

  /** Dopo "Applica", se c'e' un file C aperto lo mostra accanto allo Studio. */
  private async showSomeCFile(): Promise<void> {
    const visible = vscode.window.visibleTextEditors.some((e) => e.document.languageId === 'c');
    if (visible) { return; }
    const doc = vscode.workspace.textDocuments.find((d) => d.languageId === 'c' && !d.isClosed);
    if (doc) {
      await vscode.window.showTextDocument(doc, { viewColumn: vscode.ViewColumn.Beside, preserveFocus: true, preview: true });
    }
  }

  private html(): string {
    const webview = this.panel.webview;
    const media = (...p: string[]) => webview.asWebviewUri(vscode.Uri.joinPath(this.ctx.extensionUri, 'media', ...p));
    const nonce = makeNonce();
    return `<!DOCTYPE html>
<html lang="it">
<head>
<meta charset="UTF-8">
<meta http-equiv="Content-Security-Policy" content="default-src 'none'; img-src ${webview.cspSource} data:; style-src ${webview.cspSource} 'unsafe-inline'; font-src ${webview.cspSource}; script-src 'nonce-${nonce}';">
<meta name="viewport" content="width=device-width, initial-scale=1.0">
<link rel="stylesheet" href="${media('studio', 'studio.css')}">
<title>Colorful C Studio</title>
</head>
<body>
<div id="app" data-logo="${media('logo.svg')}"></div>
<script nonce="${nonce}" src="${media('studio', 'studio.js')}"></script>
</body>
</html>`;
  }
}

function pickColors(o: Record<string, unknown>): Partial<Preset['ui']> {
  const res: Record<string, string> = {};
  for (const k of ['bg', 'bgAlt', 'bgDeep', 'border', 'fg', 'fgMuted', 'accent']) {
    if (isHexColor(o[k])) { res[k] = o[k] as string; }
  }
  return res;
}

export function makeNonce(): string {
  const chars = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789';
  let s = '';
  for (let i = 0; i < 32; i++) { s += chars.charAt(Math.floor(Math.random() * chars.length)); }
  return s;
}
