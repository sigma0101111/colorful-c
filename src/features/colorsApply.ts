import * as vscode from 'vscode';
import {
  allSemanticSelectors, buildSemanticRules, buildTextMateRules, Preset, RULE_PREFIX, TokenColors, TokenStyles
} from '../core/colors';

const STATE_KEY = 'colorfulC.current';
const PREV_THEME_KEY = 'colorfulC.previousTheme';
const USER_PRESETS_KEY = 'colorfulC.userPresets';

export interface ColorState {
  tokens: TokenColors;
  styles: TokenStyles;
  presetId?: string;
  applyTheme?: boolean;
}

export interface UserPreset extends Omit<Preset, 'tokens'> {
  tokens: TokenColors;
  /** il modello predefinito da cui prende lo sfondo */
  baseId?: string;
  user: true;
}

export function themeLabel(preset: { name: string }): string {
  return `Colorful C · ${preset.name}`;
}

export function getCurrent(ctx: vscode.ExtensionContext): ColorState | undefined {
  return ctx.globalState.get<ColorState>(STATE_KEY);
}

export function getUserPresets(ctx: vscode.ExtensionContext): UserPreset[] {
  return ctx.globalState.get<UserPreset[]>(USER_PRESETS_KEY) ?? [];
}

export async function setUserPresets(ctx: vscode.ExtensionContext, list: UserPreset[]): Promise<void> {
  await ctx.globalState.update(USER_PRESETS_KEY, list.slice(0, 40));
}

type Json = Record<string, unknown>;

function globalValue(section: string, key: string): Json {
  const v = vscode.workspace.getConfiguration(section).inspect<Json>(key)?.globalValue;
  return v && typeof v === 'object' ? { ...v } : {};
}

function isOurRule(r: unknown): boolean {
  return !!r && typeof r === 'object' && typeof (r as Json).name === 'string' && ((r as Json).name as string).startsWith(RULE_PREFIX);
}

/** Scrive i colori nelle impostazioni utente (solo per i file C) ed eventualmente cambia tema. */
export async function applyColors(ctx: vscode.ExtensionContext, state: ColorState, presets: Preset[]): Promise<void> {
  const editor = vscode.workspace.getConfiguration('editor');

  const tcc = globalValue('editor', 'tokenColorCustomizations');
  const oldRules = Array.isArray(tcc.textMateRules) ? (tcc.textMateRules as unknown[]) : [];
  tcc.textMateRules = [...oldRules.filter((r) => !isOurRule(r)), ...buildTextMateRules(state.tokens, state.styles)];
  await editor.update('tokenColorCustomizations', tcc, vscode.ConfigurationTarget.Global);

  const scc = globalValue('editor', 'semanticTokenColorCustomizations');
  const rules: Json = { ...((scc.rules as Json) ?? {}) };
  for (const sel of allSemanticSelectors()) { delete rules[sel]; }
  Object.assign(rules, buildSemanticRules(state.tokens, state.styles));
  scc.rules = rules;
  await editor.update('semanticTokenColorCustomizations', scc, vscode.ConfigurationTarget.Global);

  const workbench = vscode.workspace.getConfiguration('workbench');
  const currentTheme = workbench.get<string>('colorTheme') ?? '';
  const preset = presets.find((p) => p.id === state.presetId);
  if (state.applyTheme && preset) {
    if (!currentTheme.startsWith('Colorful C')) {
      await ctx.globalState.update(PREV_THEME_KEY, currentTheme);
    }
    await workbench.update('colorTheme', themeLabel(preset), vscode.ConfigurationTarget.Global);
  } else if (!state.applyTheme && currentTheme.startsWith('Colorful C')) {
    await restorePreviousTheme(ctx);
  }
  await ctx.globalState.update(STATE_KEY, state);
}

async function restorePreviousTheme(ctx: vscode.ExtensionContext): Promise<void> {
  const prev = ctx.globalState.get<string>(PREV_THEME_KEY);
  const workbench = vscode.workspace.getConfiguration('workbench');
  // undefined = torna al tema predefinito di VS Code
  await workbench.update('colorTheme', prev || undefined, vscode.ConfigurationTarget.Global);
  await ctx.globalState.update(PREV_THEME_KEY, undefined);
}

/** Toglie tutte le personalizzazioni di Colorful C e rimette il tema di prima. */
export async function resetColors(ctx: vscode.ExtensionContext): Promise<void> {
  const editor = vscode.workspace.getConfiguration('editor');

  const tcc = globalValue('editor', 'tokenColorCustomizations');
  if (Array.isArray(tcc.textMateRules)) {
    tcc.textMateRules = (tcc.textMateRules as unknown[]).filter((r) => !isOurRule(r));
    if (!(tcc.textMateRules as unknown[]).length) { delete tcc.textMateRules; }
  }
  await editor.update('tokenColorCustomizations', Object.keys(tcc).length ? tcc : undefined, vscode.ConfigurationTarget.Global);

  const scc = globalValue('editor', 'semanticTokenColorCustomizations');
  if (scc.rules && typeof scc.rules === 'object') {
    const rules: Json = { ...(scc.rules as Json) };
    for (const sel of allSemanticSelectors()) { delete rules[sel]; }
    if (Object.keys(rules).length) { scc.rules = rules; } else { delete scc.rules; }
  }
  await editor.update('semanticTokenColorCustomizations', Object.keys(scc).length ? scc : undefined, vscode.ConfigurationTarget.Global);

  const currentTheme = vscode.workspace.getConfiguration('workbench').get<string>('colorTheme') ?? '';
  if (currentTheme.startsWith('Colorful C')) {
    await restorePreviousTheme(ctx);
  }
  await ctx.globalState.update(STATE_KEY, undefined);
}
