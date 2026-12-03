// Avvia un VS Code isolato (profilo e estensioni temporanei) ed esegue i test di integrazione.
import * as path from 'path';
import * as fs from 'fs';
import * as os from 'os';
import { runTests } from '@vscode/test-electron';

async function main(): Promise<void> {
  const root = path.resolve(__dirname, '..', '..');
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'colorfulc-it-'));
  const workspace = path.join(tmp, 'workspace');
  fs.mkdirSync(workspace, { recursive: true });
  // un "finto gcc" scritto in node, cosi' i test non dipendono da gcc installato
  fs.copyFileSync(path.join(root, 'src', 'integration', 'fake-gcc.js'), path.join(tmp, 'fake-gcc.js'));

  const localCode = process.platform === 'win32'
    ? path.join(process.env.LOCALAPPDATA ?? '', 'Programs', 'Microsoft VS Code', 'Code.exe')
    : undefined;
  const vscodeExecutablePath = process.env.VSCODE_PATH ?? (localCode && fs.existsSync(localCode) ? localCode : undefined);

  await runTests({
    vscodeExecutablePath,
    extensionDevelopmentPath: root,
    extensionTestsPath: path.join(__dirname, 'suite'),
    extensionTestsEnv: { COLORFULC_FAKE_GCC: path.join(tmp, 'fake-gcc.js') },
    launchArgs: [
      workspace,
      '--disable-extensions',
      '--disable-workspace-trust',
      '--skip-welcome',
      '--skip-release-notes',
      `--user-data-dir=${path.join(tmp, 'user-data')}`,
      `--extensions-dir=${path.join(tmp, 'extensions')}`
    ]
  });
}

main().catch((err) => {
  console.error('Test di integrazione falliti:', err);
  process.exit(1);
});
