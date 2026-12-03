// Colorful C Studio - interfaccia per scegliere i colori del codice C.
// Fatta da Manuel Polito.
(function () {
  'use strict';

  const vscode = typeof acquireVsCodeApi === 'function' ? acquireVsCodeApi() : { postMessage() {}, getState() { return null; }, setState() {} };
  const app = document.getElementById('app');
  const LOGO = app.dataset.logo || '';

  const SAMPLE = [
    '#include <stdio.h>',
    '#define MAX 10',
    '',
    '/* Somma i numeri da 1 a n */',
    'int somma(int n) {',
    '    int totale = 0;',
    '    for (int i = 1; i <= n; i++) {',
    '        totale += i;',
    '    }',
    '    return totale;',
    '}',
    '',
    'int main(void) {',
    '    char nome[] = "Manuel";',
    '    float media = 7.5f;',
    '    // Stampa il risultato',
    '    printf("Ciao %s! Somma = %d\\n", nome, somma(MAX));',
    '    if (media >= 6.0 && nome[0] != \'\\0\') {',
    '        printf("Promosso con %.1f\\n", media);',
    '    }',
    '    return 0;',
    '}'
  ].join('\n');

  const MINI = 'int main(void) {\n    int x = 42; // ok\n    printf("%d\\n", x);\n}';

  let catalog = null; // { categories, presets, userPresets }
  let S = vscode.getState() || null; // stato della GUI

  // ------------------------------------------------------------------ evidenziatore C
  const KEYWORDS = new Set(['if', 'else', 'for', 'while', 'do', 'switch', 'case', 'default', 'break', 'continue', 'return', 'goto', 'typedef', 'sizeof']);
  const TYPES = new Set(['int', 'char', 'float', 'double', 'void', 'long', 'short', 'unsigned', 'signed', 'struct', 'union', 'enum', 'const', 'static', 'extern', 'volatile', 'register', 'bool', 'size_t', 'FILE', 'inline']);
  const CONSTS = new Set(['NULL', 'true', 'false', 'EOF', 'stdin', 'stdout', 'stderr']);

  function highlight(code) {
    const out = []; // [{t, c}]
    const push = (t, c) => { if (t) { out.push({ t, c }); } };
    let i = 0;
    let lineStart = true;
    while (i < code.length) {
      const rest = code.slice(i);
      let m;
      if (rest[0] === '\n') { push('\n', null); i++; lineStart = true; continue; }
      if ((m = /^[ \t]+/.exec(rest))) { push(m[0], null); i += m[0].length; continue; }
      if (rest.startsWith('//')) { m = /^\/\/[^\n]*/.exec(rest); push(m[0], 'comments'); i += m[0].length; continue; }
      if (rest.startsWith('/*')) {
        const end = rest.indexOf('*/');
        const t = end < 0 ? rest : rest.slice(0, end + 2);
        t.split(/(\n)/).forEach((p) => push(p, p === '\n' ? null : 'comments'));
        i += t.length; continue;
      }
      if (lineStart && (m = /^#\s*\w+/.exec(rest))) {
        push(m[0], 'preprocessor'); i += m[0].length; lineStart = false;
        const inc = /^(\s*)(<[^>\n]*>)/.exec(code.slice(i));
        if (inc) { push(inc[1], null); push(inc[2], 'strings'); i += inc[0].length; }
        const def = /^(\s+)([A-Za-z_]\w*)/.exec(code.slice(i));
        if (m[0].includes('define') && def) { push(def[1], null); push(def[2], 'constants'); i += def[0].length; }
        continue;
      }
      lineStart = false;
      if (rest[0] === '"' || rest[0] === '\'') {
        const q = rest[0];
        let j = 1;
        while (j < rest.length && rest[j] !== q && rest[j] !== '\n') { j += rest[j] === '\\' ? 2 : 1; }
        const lit = rest.slice(0, j + 1);
        const re = /(\\.|%[-+ 0#]*\d*(?:\.\d+)?[hlLzjt]*[diouxXfFeEgGcspn%])/g;
        let last = 0;
        let mm;
        while ((mm = re.exec(lit))) {
          push(lit.slice(last, mm.index), 'strings');
          push(mm[0], 'format');
          last = mm.index + mm[0].length;
        }
        push(lit.slice(last), 'strings');
        i += lit.length; continue;
      }
      if ((m = /^(0[xX][0-9a-fA-F]+|\d+(\.\d+)?([eE][+-]?\d+)?[fFuUlL]*)/.exec(rest))) { push(m[0], 'numbers'); i += m[0].length; continue; }
      if ((m = /^[A-Za-z_]\w*/.exec(rest))) {
        const w = m[0];
        let cat = 'variables';
        if (KEYWORDS.has(w)) { cat = 'keywords'; }
        else if (TYPES.has(w)) { cat = 'types'; }
        else if (CONSTS.has(w) || /^[A-Z][A-Z0-9_]+$/.test(w)) { cat = 'constants'; }
        else if (/^\s*\(/.test(rest.slice(w.length))) { cat = 'functions'; }
        push(w, cat); i += w.length; continue;
      }
      if ((m = /^(\+\+|--|&&|\|\||[=!<>+\-*/%&|^]=?|[~?:])/.exec(rest))) { push(m[0], 'operators'); i += m[0].length; continue; }
      if ((m = /^[{}()[\];,.]/.exec(rest))) { push(m[0], 'punctuation'); i += 1; continue; }
      push(rest[0], null); i++;
    }
    return out;
  }

  function esc(s) {
    return String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', '\'': '&#39;' }[c]));
  }

  function codeHtml(code, tokens, styles, clickable) {
    return highlight(code).map(({ t, c }) => {
      if (!c) { return esc(t); }
      const st = (styles && styles[c]) || {};
      const css = `color:${tokens[c] || 'inherit'};${st.bold ? 'font-weight:700;' : ''}${st.italic ? 'font-style:italic;' : ''}${st.underline ? 'text-decoration:underline;' : ''}`;
      return `<span ${clickable ? `data-cat="${c}" title="${esc(labelOf(c))}"` : ''} style="${css}">${esc(t)}</span>`;
    }).join('');
  }

  function labelOf(id) {
    const c = catalog && catalog.categories.find((x) => x.id === id);
    return c ? c.label : id;
  }

  // ------------------------------------------------------------------ colori
  function hsl(h, s, l) {
    s /= 100; l /= 100;
    const k = (n) => (n + h / 30) % 12;
    const a = s * Math.min(l, 1 - l);
    const f = (n) => l - a * Math.max(-1, Math.min(k(n) - 3, Math.min(9 - k(n), 1)));
    const hex = (x) => Math.round(x * 255).toString(16).padStart(2, '0');
    return ('#' + hex(f(0)) + hex(f(8)) + hex(f(4))).toUpperCase();
  }

  function randomTokens(dark) {
    const h0 = Math.random() * 360;
    const golden = 137.508;
    const cats = ['keywords', 'types', 'functions', 'strings', 'numbers', 'preprocessor', 'operators', 'constants', 'format'];
    const t = {};
    cats.forEach((c, i) => {
      const h = (h0 + i * golden) % 360;
      t[c] = dark ? hsl(h, 88 - (i % 3) * 8, 66 + (i % 2) * 6) : hsl(h, 72 - (i % 3) * 6, 38 + (i % 2) * 5);
    });
    t.variables = dark ? hsl(h0, 30, 92) : hsl(h0, 25, 22);
    t.comments = dark ? hsl(h0, 18, 50) : hsl(h0, 14, 60);
    t.punctuation = dark ? hsl(h0, 20, 70) : hsl(h0, 15, 45);
    return t;
  }

  function isHex(s) { return /^#[0-9a-fA-F]{6}$/.test(s); }

  // ------------------------------------------------------------------ stato
  function builtins() { return catalog.presets; }
  function allPresets() { return [...catalog.presets, ...catalog.userPresets]; }
  function base() { return builtins().find((p) => p.id === S.baseId) || builtins()[0]; }
  function save() { vscode.setState(S); }

  function stateFromPreset(p) {
    const baseId = p.user ? (builtins().some((b) => b.id === p.baseId) ? p.baseId : builtins()[0].id) : p.id;
    return {
      presetId: p.id,
      baseId,
      tokens: { ...p.tokens },
      styles: JSON.parse(JSON.stringify(p.styles || {})),
      applyTheme: S ? S.applyTheme : true
    };
  }

  function selectPreset(p) {
    S = stateFromPreset(p);
    save();
    render();
  }

  // ------------------------------------------------------------------ render
  function presetCard(p, selected) {
    const ui = p.user ? (builtins().find((b) => b.id === p.baseId) || builtins()[0]).ui : p.ui;
    const dots = ['keywords', 'types', 'functions', 'strings', 'numbers'].map((c) => `<i style="background:${p.tokens[c]}"></i>`).join('');
    return `<button class="card${selected ? ' selected' : ''}" data-preset="${esc(p.id)}" title="${esc(p.description || '')}"
      style="--bg:${ui.bg};--bgAlt:${ui.bgAlt};--fg:${ui.fg};--accent:${ui.accent}">
      <pre class="mini">${codeHtml(MINI, p.tokens, p.styles, false)}</pre>
      <div class="foot"><span class="name">${esc(p.name)}</span><span class="dots">${dots}</span></div>
      ${p.user ? `<span class="del" role="button" data-del="${esc(p.id)}" title="Elimina">✕</span>` : ''}
    </button>`;
  }

  function render() {
    const b = base();
    const ui = b.ui;
    const dark = b.type !== 'light';
    const vsDark = !document.body.classList.contains('vscode-light');
    const prevBg = S.applyTheme ? ui.bg : 'var(--vscode-editor-background, ' + ui.bg + ')';
    const prevFg = S.applyTheme ? ui.fg : 'var(--vscode-editor-foreground, ' + ui.fg + ')';
    const mismatch = !S.applyTheme && dark !== vsDark;

    const rows = catalog.categories.map((c) => {
      const color = S.tokens[c.id] || '#888888';
      const st = S.styles[c.id] || {};
      return `<div class="row" data-row="${c.id}" style="--c:${color}">
        <label class="swatch" title="Scegli il colore"><input type="color" data-color="${c.id}" value="${color.toLowerCase()}"></label>
        <div class="row-text"><div class="row-label">${esc(c.label)}</div>
          <code class="row-example" style="color:${color};${st.bold ? 'font-weight:700;' : ''}${st.italic ? 'font-style:italic;' : ''}">${esc(c.example)}</code></div>
        <input class="hex" data-hex="${c.id}" value="${color.toUpperCase()}" maxlength="7" spellcheck="false" aria-label="Codice colore ${esc(c.label)}">
        <div class="togs">
          <button class="tog b${st.bold ? ' on' : ''}" data-style="${c.id}:bold" title="Grassetto">B</button>
          <button class="tog i${st.italic ? ' on' : ''}" data-style="${c.id}:italic" title="Corsivo">I</button>
        </div>
      </div>`;
    }).join('');

    const lines = SAMPLE.split('\n').length;
    const gutter = Array.from({ length: lines }, (_, i) => i + 1).join('\n');
    const baseOptions = builtins().map((p) => `<option value="${p.id}"${p.id === b.id ? ' selected' : ''}>${esc(p.name)}</option>`).join('');

    app.innerHTML = `
      <header class="top">
        <div class="brand">
          ${LOGO ? `<img class="logo" src="${LOGO}" alt="">` : ''}
          <div>
            <h1><span class="grad">Colorful C</span> Studio</h1>
            <p>Scegli un modello, ritocca ogni colore, premi Applica. Fatto.</p>
          </div>
        </div>
        <div class="top-actions">
          <span class="by">fatta da <b>Manuel Polito</b></span>
          <button class="ghost" data-cmd="colorfulC.newFromTemplate" title="Crea un nuovo file .c da un modello">📄 Nuovo programma</button>
          <button class="ghost" data-cmd="colorfulC.spawnCat" title="Fai apparire un gatto nella barra Esplora">🐱 Gatto</button>
        </div>
      </header>
      <div class="rainbow"></div>
      <main class="grid">
        <section class="panel presets">
          <h2><span class="num">1</span> Scegli un modello</h2>
          <div class="preset-grid">
            ${builtins().map((p) => presetCard(p, p.id === S.presetId)).join('')}
            <button class="card surprise" id="surprise" title="Genera una tavolozza a caso"><div><span>🎲</span>Sorprendimi</div></button>
          </div>
          <h3>I miei modelli</h3>
          <div class="preset-grid">
            ${catalog.userPresets.length ? catalog.userPresets.map((p) => presetCard(p, p.id === S.presetId)).join('') : '<p class="empty">Ancora nessuno: personalizza i colori e premi “Salva come mio modello”.</p>'}
          </div>
        </section>
        <section class="panel custom" style="--prev-bg:${prevBg}">
          <h2><span class="num">2</span> Personalizza</h2>
          <div class="rows">${rows}</div>
        </section>
        <section class="panel preview">
          <h2><span class="num">3</span> Anteprima <span class="grow"></span>
            <span class="preview-tools">Sfondo <select id="baseSel" title="Lo sfondo del tema completo">${baseOptions}</select></span>
          </h2>
          <div class="window" style="--bg:${prevBg};--bgAlt:${S.applyTheme ? ui.bgAlt : 'var(--vscode-editorGroupHeader-tabsBackground, ' + ui.bgAlt + ')'};--fg:${prevFg};--accent:${ui.accent}">
            <div class="titlebar"><i></i><i></i><i></i><span class="tab">somma.c</span></div>
            <div class="code"><div class="gutter">${gutter}</div><pre class="src">${codeHtml(SAMPLE, S.tokens, S.styles, true)}</pre></div>
          </div>
          <p class="tip">💡 Clicca su una parola dell'anteprima per cambiarne subito il colore.</p>
          ${mismatch ? `<p class="warn">Il tuo tema attuale è ${vsDark ? 'scuro' : 'chiaro'}, ma questi colori sono pensati per uno sfondo ${dark ? 'scuro' : 'chiaro'}. Attiva “Applica anche il tema completo” qui sotto per il risultato migliore.</p>` : ''}
        </section>
      </main>
      <footer class="bar">
        <label class="switch" title="Cambia anche sfondo, barre e terminale con il tema Colorful C scelto">
          <input type="checkbox" id="applyTheme"${S.applyTheme ? ' checked' : ''}>
          <span class="track"></span>
          <span>Applica anche il tema completo<small>sfondo “${esc(b.name)}”, barre laterali e terminale</small></span>
        </label>
        <div class="spacer"></div>
        <button class="ghost" id="save">💾 Salva come mio modello</button>
        <button class="ghost" id="reset" title="Togli i colori di Colorful C e torna al tema di prima">↺ Colori originali</button>
        <button class="primary" id="apply">✨ Applica a VS Code</button>
      </footer>
      <div class="toast" id="toast" role="status"></div>
      <dialog id="saveDlg">
        <form method="dialog">
          <h3>Salva come mio modello</h3>
          <input type="text" id="presetName" maxlength="40" placeholder="Es. Il mio arcobaleno" required>
          <div class="actions">
            <button class="ghost" value="cancel" formnovalidate>Annulla</button>
            <button class="primary" value="ok">Salva</button>
          </div>
        </form>
      </dialog>`;
  }

  // aggiorna solo colori e anteprima, senza ricostruire tutto (cosi' il color picker resta aperto)
  function refreshColors() {
    for (const c of catalog.categories) {
      const color = S.tokens[c.id];
      const st = S.styles[c.id] || {};
      const row = app.querySelector(`[data-row="${c.id}"]`);
      if (!row) { continue; }
      row.style.setProperty('--c', color);
      const ex = row.querySelector('.row-example');
      ex.style.color = color;
      ex.style.fontWeight = st.bold ? '700' : '';
      ex.style.fontStyle = st.italic ? 'italic' : '';
      const hex = row.querySelector('.hex');
      if (document.activeElement !== hex) { hex.value = color.toUpperCase(); hex.classList.remove('bad'); }
      const pick = row.querySelector('input[type=color]');
      if (document.activeElement !== pick) { pick.value = color.toLowerCase(); }
      row.querySelector('.tog.b').classList.toggle('on', !!st.bold);
      row.querySelector('.tog.i').classList.toggle('on', !!st.italic);
    }
    const src = app.querySelector('.src');
    if (src) { src.innerHTML = codeHtml(SAMPLE, S.tokens, S.styles, true); }
    app.querySelectorAll('.card.selected').forEach((el) => el.classList.remove('selected'));
    save();
  }

  function customized() {
    // appena l'utente cambia un colore, nessun modello e' piu' "selezionato"
    if (S.presetId && S.presetId !== 'custom') {
      S.presetId = 'custom';
    }
  }

  let toastTimer;
  function toast(text, isError) {
    const el = document.getElementById('toast');
    if (!el) { return; }
    el.textContent = text;
    el.classList.toggle('error', !!isError);
    el.classList.add('show');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => el.classList.remove('show'), 3200);
  }

  // ------------------------------------------------------------------ eventi
  app.addEventListener('click', (e) => {
    const t = e.target;
    const del = t.closest('[data-del]');
    if (del) {
      e.stopPropagation();
      vscode.postMessage({ type: 'deletePreset', id: del.dataset.del });
      return;
    }
    const card = t.closest('[data-preset]');
    if (card) {
      const p = allPresets().find((x) => x.id === card.dataset.preset);
      if (p) { selectPreset(p); }
      return;
    }
    if (t.closest('#surprise')) {
      customized();
      S.presetId = 'random';
      S.tokens = randomTokens(base().type !== 'light');
      refreshColors();
      toast('🎲 Tavolozza a sorpresa! Ti piace? Premi Applica.');
      return;
    }
    const tog = t.closest('[data-style]');
    if (tog) {
      const [cat, prop] = tog.dataset.style.split(':');
      S.styles[cat] = { ...(S.styles[cat] || {}) };
      S.styles[cat][prop] = !S.styles[cat][prop];
      customized();
      refreshColors();
      return;
    }
    const word = t.closest('.src [data-cat]');
    if (word) {
      const row = app.querySelector(`[data-row="${word.dataset.cat}"]`);
      if (row) {
        row.scrollIntoView({ behavior: 'smooth', block: 'center' });
        row.classList.remove('flash');
        void row.offsetWidth;
        row.classList.add('flash');
        const input = row.querySelector('input[type=color]');
        try { input.showPicker ? input.showPicker() : input.click(); } catch (_) { input.click(); }
      }
      return;
    }
    const cmd = t.closest('[data-cmd]');
    if (cmd) {
      vscode.postMessage({ type: 'command', command: cmd.dataset.cmd });
      return;
    }
    if (t.closest('#apply')) {
      const btn = t.closest('#apply');
      btn.classList.add('busy');
      btn.textContent = '⏳ Applico...';
      vscode.postMessage({ type: 'apply', tokens: S.tokens, styles: S.styles, presetId: S.baseId, applyTheme: S.applyTheme });
      return;
    }
    if (t.closest('#reset')) {
      vscode.postMessage({ type: 'reset' });
      return;
    }
    if (t.closest('#save')) {
      const dlg = document.getElementById('saveDlg');
      const input = document.getElementById('presetName');
      input.value = '';
      dlg.showModal();
      input.focus();
    }
  });

  app.addEventListener('input', (e) => {
    const t = e.target;
    if (t.dataset.color) {
      S.tokens[t.dataset.color] = t.value.toUpperCase();
      customized();
      refreshColors();
    } else if (t.dataset.hex) {
      let v = t.value.trim();
      if (v && v[0] !== '#') { v = '#' + v; }
      const ok = isHex(v);
      t.classList.toggle('bad', !ok);
      if (ok) {
        S.tokens[t.dataset.hex] = v.toUpperCase();
        customized();
        refreshColors();
      }
    }
  });

  app.addEventListener('change', (e) => {
    const t = e.target;
    if (t.id === 'applyTheme') {
      S.applyTheme = t.checked;
      save();
      render();
    } else if (t.id === 'baseSel') {
      S.baseId = t.value;
      save();
      render();
    }
  });

  app.addEventListener('close', (e) => {
    const dlg = e.target;
    if (dlg.id !== 'saveDlg' || dlg.returnValue !== 'ok') { return; }
    const name = document.getElementById('presetName').value.trim();
    if (!name) { return; }
    vscode.postMessage({ type: 'savePreset', name, tokens: S.tokens, styles: S.styles, basePresetId: S.baseId, dark: base().type !== 'light' });
  }, true);

  window.addEventListener('message', (e) => {
    const m = e.data || {};
    switch (m.type) {
      case 'init': {
        catalog = { categories: m.categories, presets: m.presets, userPresets: [] };
        catalog.userPresets = (m.userPresets || []).map(fixUser);
        if (!S || !S.tokens) {
          const cur = m.current;
          if (cur && cur.tokens) {
            S = { presetId: 'custom', baseId: cur.presetId || m.presets[0].id, tokens: { ...m.presets[0].tokens, ...cur.tokens }, styles: cur.styles || {}, applyTheme: cur.applyTheme !== false };
            const same = m.presets.find((p) => p.id === cur.presetId && JSON.stringify(p.tokens) === JSON.stringify(S.tokens));
            if (same) { S.presetId = same.id; }
          } else {
            S = null;
            S = stateFromPreset(m.presets[0]);
          }
        }
        save();
        render();
        break;
      }
      case 'applied': {
        const btn = document.getElementById('apply');
        if (btn) { btn.classList.remove('busy'); btn.textContent = '✨ Applica a VS Code'; }
        toast('✅ ' + m.message);
        break;
      }
      case 'error': {
        const btn = document.getElementById('apply');
        if (btn) { btn.classList.remove('busy'); btn.textContent = '✨ Applica a VS Code'; }
        toast('⚠️ ' + m.message, true);
        break;
      }
      case 'userPresets': {
        catalog.userPresets = (m.userPresets || []).map(fixUser);
        if (m.selectId) { S.presetId = m.selectId; toast('💾 Modello salvato!'); }
        save();
        render();
        break;
      }
    }
  });

  function fixUser(p) {
    // i modelli utente ricordano su quale sfondo sono stati creati
    return { ...p, user: true, baseId: p.baseId || (catalog && catalog.presets.find((b) => JSON.stringify(b.ui) === JSON.stringify(p.ui)) || {}).id };
  }

  vscode.postMessage({ type: 'ready' });
})();
