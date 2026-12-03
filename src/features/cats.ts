import * as vscode from 'vscode';
import { makeNonce } from './studio';

export interface CatData {
  id: string;
  name: string;
  color: string;
}

const CATS_KEY = 'colorfulC.cats';
const MAX_CATS = 8;

const NAMES = [
  'Micio', 'Pallina', 'Briciola', 'Tigre', 'Fuffi', 'Romeo', 'Luna', 'Nerone', 'Cannella', 'Biscotto',
  'Puntatore', 'Malloc', 'Printf', 'Byte', 'Bit', 'Struct', 'Polpetta', 'Gnocchi', 'Zucchero', 'Pepe',
  'Ombra', 'Oliva', 'Pixel', 'Scanf', 'Main', 'Ciambella', 'Fagiolo', 'Mirtillo'
];
const COLORS = ['arancione', 'nero', 'grigio', 'bianco', 'tigrato', 'calico', 'siamese'];

/** La vista "Gatti di Colorful C" nella barra Esplora. */
export class CatViewProvider implements vscode.WebviewViewProvider {
  static readonly viewId = 'colorfulC.cats';
  private view: vscode.WebviewView | undefined;
  private ready = false;
  private queue: unknown[] = [];

  constructor(private readonly ctx: vscode.ExtensionContext) {}

  get cats(): CatData[] {
    return this.ctx.globalState.get<CatData[]>(CATS_KEY) ?? [];
  }

  private async setCats(list: CatData[]): Promise<void> {
    await this.ctx.globalState.update(CATS_KEY, list);
  }

  resolveWebviewView(view: vscode.WebviewView): void {
    this.view = view;
    this.ready = false;
    view.webview.options = {
      enableScripts: true,
      localResourceRoots: [vscode.Uri.joinPath(this.ctx.extensionUri, 'media')]
    };
    view.webview.html = this.html(view.webview);
    view.webview.onDidReceiveMessage(async (msg: { type: string; id?: string }) => {
      if (msg.type === 'ready') {
        this.ready = true;
        void view.webview.postMessage({ type: 'init', cats: this.cats });
        for (const m of this.queue.splice(0)) { void view.webview.postMessage(m); }
      } else if (msg.type === 'requestSpawn') {
        await this.spawn();
      } else if (msg.type === 'removed' && msg.id) {
        await this.setCats(this.cats.filter((c) => c.id !== msg.id));
      }
    });
    view.onDidDispose(() => {
      this.view = undefined;
      this.ready = false;
    });
  }

  private post(msg: unknown, reveal = false): void {
    if (this.view && this.ready) {
      void this.view.webview.postMessage(msg);
    } else if (reveal) {
      this.queue.push(msg);
    }
  }

  private async reveal(): Promise<void> {
    if (this.view?.visible) { return; }
    try {
      await vscode.commands.executeCommand(`${CatViewProvider.viewId}.focus`);
    } catch {
      // la vista potrebbe essere nascosta: pazienza
    }
  }

  async spawn(): Promise<CatData | undefined> {
    const cats = this.cats;
    if (cats.length >= MAX_CATS) {
      void vscode.window.showInformationMessage(`🐱 Ci sono già ${MAX_CATS} gatti: la cuccia è piena!`);
      await this.reveal();
      return undefined;
    }
    const used = new Set(cats.map((c) => c.name));
    const free = NAMES.filter((n) => !used.has(n));
    const name = free[Math.floor(Math.random() * free.length)] ?? `Micio ${cats.length + 1}`;
    // 1 gatto su 10 e' arcobaleno, il gatto di Colorful C
    const color = Math.random() < 0.1 ? 'arcobaleno' : COLORS[Math.floor(Math.random() * COLORS.length)];
    const cat: CatData = { id: `cat-${Date.now()}-${Math.floor(Math.random() * 1000)}`, name, color };
    await this.setCats([...cats, cat]);
    await this.reveal();
    if (this.ready) {
      this.post({ type: 'spawn', cat });
    } else {
      // la vista si sta aprendo: alla prima "ready" ricevera' tutti i gatti con init
    }
    vscode.window.setStatusBarMessage(`🐱 È arrivato ${name}${color === 'arcobaleno' ? ' (gatto arcobaleno, rarissimo!)' : ''}`, 5000);
    return cat;
  }

  async throwYarn(): Promise<void> {
    if (!this.cats.length) {
      await this.spawn();
    }
    await this.reveal();
    this.post({ type: 'yarn' }, true);
  }

  async clear(): Promise<void> {
    if (!this.cats.length) {
      void vscode.window.showInformationMessage('Non ci sono gatti da mandare a casa.');
      return;
    }
    await this.setCats([]);
    this.post({ type: 'clear' });
  }

  /** I gatti reagiscono al risultato della compilazione. */
  react(mood: 'happy' | 'sad' | 'warning', text: string): void {
    if (!vscode.workspace.getConfiguration('colorfulC').get<boolean>('cats.reactToCompile', true)) { return; }
    this.post({ type: 'react', mood, text });
  }

  private html(webview: vscode.Webview): string {
    const media = (...p: string[]) => webview.asWebviewUri(vscode.Uri.joinPath(this.ctx.extensionUri, 'media', ...p));
    const nonce = makeNonce();
    return `<!DOCTYPE html>
<html lang="it">
<head>
<meta charset="UTF-8">
<meta http-equiv="Content-Security-Policy" content="default-src 'none'; img-src ${webview.cspSource} data:; style-src ${webview.cspSource} 'unsafe-inline'; script-src 'nonce-${nonce}';">
<meta name="viewport" content="width=device-width, initial-scale=1.0">
<link rel="stylesheet" href="${media('cats', 'cats.css')}">
</head>
<body>
<canvas id="stage"></canvas>
<div id="empty" hidden>
  <p>Nessun gatto... ancora! 🐾</p>
  <button id="spawnBtn">Fai apparire un gatto</button>
</div>
<div id="hint">Clicca un gatto per coccolarlo · doppio clic per salutarlo</div>
<script nonce="${nonce}" src="${media('cats', 'cats.js')}"></script>
</body>
</html>`;
  }
}
