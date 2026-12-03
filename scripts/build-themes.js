// Genera un tema completo di VS Code per ogni modello di media/presets.json
// e aggiorna la lista contributes.themes in package.json.
const fs = require('fs');
const path = require('path');

const root = path.join(__dirname, '..');
const { presets } = JSON.parse(fs.readFileSync(path.join(root, 'media', 'presets.json'), 'utf8'));
const outDir = path.join(root, 'themes');
fs.mkdirSync(outDir, { recursive: true });

const a = (hex, alpha) => hex + alpha; // #RRGGBB + AA

function readableOn(hex) {
  const n = parseInt(hex.slice(1, 7), 16);
  const lum = 0.2126 * ((n >> 16) & 255) + 0.7152 * ((n >> 8) & 255) + 0.0722 * (n & 255);
  return lum > 150 ? '#1B1433' : '#FFFFFF';
}

function fontStyle(st) {
  if (!st) { return ''; }
  return [st.bold ? 'bold' : '', st.italic ? 'italic' : ''].filter(Boolean).join(' ');
}

function theme(p) {
  const { ui, tokens: t, styles } = p;
  const dark = p.type !== 'light';
  const colors = {
    'focusBorder': a(ui.accent, '99'),
    'foreground': ui.fg,
    'descriptionForeground': ui.fgMuted,
    'selection.background': a(ui.accent, '55'),
    'textLink.foreground': ui.accent,
    'textLink.activeForeground': t.functions,
    'widget.shadow': dark ? '#00000066' : '#0000001F',

    'button.background': ui.accent,
    'button.foreground': readableOn(ui.accent),
    'button.hoverBackground': a(ui.accent, 'DD'),
    'button.secondaryBackground': ui.border,
    'button.secondaryForeground': ui.fg,
    'badge.background': ui.accent,
    'badge.foreground': readableOn(ui.accent),
    'progressBar.background': ui.accent,

    'input.background': ui.bgDeep,
    'input.foreground': ui.fg,
    'input.border': ui.border,
    'input.placeholderForeground': a(ui.fgMuted, 'AA'),
    'inputOption.activeBorder': ui.accent,
    'dropdown.background': ui.bgDeep,
    'dropdown.border': ui.border,
    'checkbox.background': ui.bgDeep,
    'checkbox.border': ui.border,

    'editor.background': ui.bg,
    'editor.foreground': ui.fg,
    'editorLineNumber.foreground': a(ui.fgMuted, '88'),
    'editorLineNumber.activeForeground': ui.accent,
    'editorCursor.foreground': ui.accent,
    'editor.selectionBackground': a(ui.accent, dark ? '40' : '30'),
    'editor.inactiveSelectionBackground': a(ui.accent, '22'),
    'editor.selectionHighlightBackground': a(t.functions, '22'),
    'editor.wordHighlightBackground': a(t.types, '22'),
    'editor.wordHighlightStrongBackground': a(t.keywords, '22'),
    'editor.findMatchBackground': a(t.numbers, '55'),
    'editor.findMatchHighlightBackground': a(t.numbers, '28'),
    'editor.lineHighlightBackground': a(ui.fg, dark ? '0A' : '0C'),
    'editor.lineHighlightBorder': '#00000000',
    'editorIndentGuide.background1': a(ui.fg, '14'),
    'editorIndentGuide.activeBackground1': a(ui.accent, '88'),
    'editorWhitespace.foreground': a(ui.fg, '22'),
    'editorBracketMatch.background': a(ui.accent, '22'),
    'editorBracketMatch.border': a(ui.accent, '99'),
    'editorBracketHighlight.foreground1': t.types,
    'editorBracketHighlight.foreground2': t.functions,
    'editorBracketHighlight.foreground3': t.keywords,
    'editorBracketHighlight.foreground4': t.strings,
    'editorBracketHighlight.foreground5': t.preprocessor,
    'editorBracketHighlight.foreground6': t.numbers,
    'editorError.foreground': dark ? '#FF5F6D' : '#D7263D',
    'editorWarning.foreground': dark ? '#FFC857' : '#C77700',
    'editorInfo.foreground': t.types,
    'editorGutter.addedBackground': t.strings,
    'editorGutter.modifiedBackground': t.types,
    'editorGutter.deletedBackground': t.keywords,
    'editorWidget.background': ui.bgAlt,
    'editorWidget.border': ui.border,
    'editorSuggestWidget.background': ui.bgAlt,
    'editorSuggestWidget.border': ui.border,
    'editorSuggestWidget.selectedBackground': a(ui.accent, '33'),
    'editorSuggestWidget.highlightForeground': ui.accent,
    'editorHoverWidget.background': ui.bgAlt,
    'editorHoverWidget.border': ui.border,
    'editorGroupHeader.tabsBackground': ui.bgAlt,
    'editorGroup.border': ui.border,
    'editorOverviewRuler.border': '#00000000',
    'minimap.background': ui.bg,
    'scrollbarSlider.background': a(ui.fg, '18'),
    'scrollbarSlider.hoverBackground': a(ui.fg, '2A'),
    'scrollbarSlider.activeBackground': a(ui.accent, '66'),

    'tab.activeBackground': ui.bg,
    'tab.activeForeground': ui.fg,
    'tab.inactiveBackground': ui.bgAlt,
    'tab.inactiveForeground': ui.fgMuted,
    'tab.activeBorderTop': ui.accent,
    'tab.border': ui.bgAlt,
    'tab.hoverBackground': ui.bg,

    'sideBar.background': ui.bgAlt,
    'sideBar.foreground': ui.fgMuted,
    'sideBar.border': ui.border,
    'sideBarTitle.foreground': ui.fg,
    'sideBarSectionHeader.background': ui.bgAlt,
    'sideBarSectionHeader.foreground': ui.fg,
    'sideBarSectionHeader.border': ui.border,
    'list.activeSelectionBackground': a(ui.accent, '33'),
    'list.activeSelectionForeground': ui.fg,
    'list.inactiveSelectionBackground': a(ui.accent, '1F'),
    'list.hoverBackground': a(ui.fg, '0D'),
    'list.focusOutline': a(ui.accent, '88'),
    'list.highlightForeground': ui.accent,
    'tree.indentGuidesStroke': a(ui.fg, '22'),

    'activityBar.background': ui.bgDeep,
    'activityBar.foreground': ui.accent,
    'activityBar.inactiveForeground': a(ui.fgMuted, 'AA'),
    'activityBar.border': ui.border,
    'activityBar.activeBorder': ui.accent,
    'activityBarBadge.background': ui.accent,
    'activityBarBadge.foreground': readableOn(ui.accent),

    'titleBar.activeBackground': ui.bgDeep,
    'titleBar.activeForeground': ui.fg,
    'titleBar.inactiveBackground': ui.bgDeep,
    'titleBar.inactiveForeground': ui.fgMuted,
    'titleBar.border': ui.border,

    'statusBar.background': ui.bgDeep,
    'statusBar.foreground': ui.fgMuted,
    'statusBar.border': ui.border,
    'statusBar.noFolderBackground': ui.bgDeep,
    'statusBar.debuggingBackground': t.numbers,
    'statusBar.debuggingForeground': readableOn(t.numbers),
    'statusBarItem.remoteBackground': ui.accent,
    'statusBarItem.remoteForeground': readableOn(ui.accent),
    'statusBarItem.hoverBackground': a(ui.fg, '14'),

    'panel.background': ui.bgAlt,
    'panel.border': ui.border,
    'panelTitle.activeForeground': ui.fg,
    'panelTitle.activeBorder': ui.accent,
    'panelTitle.inactiveForeground': ui.fgMuted,

    'terminal.background': ui.bgAlt,
    'terminal.foreground': ui.fg,
    'terminalCursor.foreground': ui.accent,
    'terminal.ansiBlack': dark ? ui.bgDeep : '#3B3A3A',
    'terminal.ansiRed': t.keywords,
    'terminal.ansiGreen': t.strings,
    'terminal.ansiYellow': t.functions,
    'terminal.ansiBlue': t.types,
    'terminal.ansiMagenta': t.preprocessor,
    'terminal.ansiCyan': t.format,
    'terminal.ansiWhite': ui.fg,
    'terminal.ansiBrightBlack': ui.fgMuted,
    'terminal.ansiBrightRed': t.keywords,
    'terminal.ansiBrightGreen': t.strings,
    'terminal.ansiBrightYellow': t.functions,
    'terminal.ansiBrightBlue': t.types,
    'terminal.ansiBrightMagenta': t.constants,
    'terminal.ansiBrightCyan': t.format,
    'terminal.ansiBrightWhite': dark ? '#FFFFFF' : ui.fg,

    'notifications.background': ui.bgAlt,
    'notifications.border': ui.border,
    'notificationCenterHeader.background': ui.bgDeep,
    'quickInput.background': ui.bgAlt,
    'quickInputList.focusBackground': a(ui.accent, '33'),
    'pickerGroup.foreground': ui.accent,
    'peekView.border': ui.accent,
    'peekViewEditor.background': ui.bgAlt,
    'peekViewResult.background': ui.bgDeep,
    'peekViewTitle.background': ui.bgDeep,
    'breadcrumb.foreground': ui.fgMuted,
    'breadcrumb.focusForeground': ui.fg,
    'breadcrumb.activeSelectionForeground': ui.accent,
    'menu.background': ui.bgAlt,
    'menu.foreground': ui.fg,
    'menu.selectionBackground': a(ui.accent, '33'),
    'menu.border': ui.border,
    'gitDecoration.modifiedResourceForeground': t.types,
    'gitDecoration.untrackedResourceForeground': t.strings,
    'gitDecoration.deletedResourceForeground': t.keywords,
    'gitDecoration.ignoredResourceForeground': a(ui.fgMuted, '88'),
    'welcomePage.tileBackground': ui.bgAlt
  };

  const tc = (scope, color, st) => ({ scope, settings: { foreground: color, ...(fontStyle(st) ? { fontStyle: fontStyle(st) } : {}) } });
  const tokenColors = [
    tc(['comment', 'punctuation.definition.comment'], t.comments, styles.comments),
    tc(['punctuation', 'meta.brace', 'punctuation.separator', 'punctuation.terminator'], t.punctuation),
    tc(['variable', 'variable.other', 'variable.parameter', 'meta.definition.variable', 'support.variable'], t.variables),
    tc(['keyword', 'keyword.control', 'keyword.other', 'storage.type.function', 'storage.type.class.js'], t.keywords, styles.keywords),
    tc(['storage', 'storage.type', 'storage.modifier', 'support.type', 'entity.name.type', 'entity.name.class', 'support.class', 'entity.other.inherited-class'], t.types, styles.types),
    tc(['entity.name.function', 'support.function', 'meta.function-call entity.name.function', 'variable.function'], t.functions, styles.functions),
    tc(['string', 'string.quoted', 'punctuation.definition.string', 'markup.inline.raw'], t.strings, styles.strings),
    tc(['constant.numeric', 'keyword.other.unit'], t.numbers, styles.numbers),
    tc(['keyword.control.directive', 'meta.preprocessor', 'punctuation.definition.directive', 'keyword.control.import', 'keyword.control.from', 'keyword.control.export'], t.preprocessor, styles.preprocessor),
    tc(['keyword.operator', 'punctuation.accessor'], t.operators, styles.operators),
    tc(['constant.language', 'support.constant', 'variable.other.constant', 'entity.name.function.preprocessor', 'variable.other.enummember', 'constant.other'], t.constants, styles.constants),
    tc(['constant.other.placeholder', 'constant.character.escape', 'string.regexp'], t.format, styles.format),
    tc(['entity.name.tag'], t.keywords),
    tc(['entity.other.attribute-name'], t.types),
    tc(['markup.heading', 'entity.name.section'], t.keywords, { bold: true }),
    tc(['markup.bold'], t.types, { bold: true }),
    tc(['markup.italic'], t.constants, { italic: true }),
    tc(['markup.underline.link', 'string.other.link'], t.format),
    tc(['markup.list punctuation.definition.list'], t.numbers),
    tc(['markup.quote'], t.comments, { italic: true }),
    tc(['support.type.property-name.json'], t.types),
    tc(['invalid', 'invalid.illegal'], dark ? '#FF5F6D' : '#D7263D')
  ];

  const sem = (c, st) => ({ foreground: c, ...(st && st.bold ? { bold: true } : {}), ...(st && st.italic ? { italic: true } : {}) });
  return {
    $schema: 'vscode://schemas/color-theme',
    name: `Colorful C · ${p.name}`,
    type: dark ? 'dark' : 'light',
    semanticHighlighting: true,
    colors,
    tokenColors,
    semanticTokenColors: {
      variable: sem(t.variables),
      parameter: sem(t.variables),
      property: sem(t.variables),
      function: sem(t.functions, styles.functions),
      method: sem(t.functions, styles.functions),
      type: sem(t.types, styles.types),
      struct: sem(t.types, styles.types),
      enum: sem(t.types, styles.types),
      class: sem(t.types, styles.types),
      macro: sem(t.constants, styles.constants),
      enumMember: sem(t.constants, styles.constants),
      'variable.readonly': sem(t.constants, styles.constants),
      keyword: sem(t.keywords, styles.keywords),
      comment: sem(t.comments, styles.comments),
      string: sem(t.strings, styles.strings),
      number: sem(t.numbers, styles.numbers),
      operator: sem(t.operators, styles.operators)
    }
  };
}

const contributes = [];
for (const p of presets) {
  const file = `colorful-c-${p.id}-color-theme.json`;
  fs.writeFileSync(path.join(outDir, file), JSON.stringify(theme(p), null, 2) + '\n');
  contributes.push({ label: `Colorful C · ${p.name}`, uiTheme: p.type === 'light' ? 'vs' : 'vs-dark', path: `./themes/${file}` });
}

const pkgPath = path.join(root, 'package.json');
const pkg = JSON.parse(fs.readFileSync(pkgPath, 'utf8'));
if (JSON.stringify(pkg.contributes.themes) !== JSON.stringify(contributes)) {
  pkg.contributes.themes = contributes;
  fs.writeFileSync(pkgPath, JSON.stringify(pkg, null, 2) + '\n');
  console.log('package.json aggiornato');
}
console.log(`${presets.length} temi generati in themes/`);
