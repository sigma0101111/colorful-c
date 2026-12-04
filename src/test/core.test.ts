import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  codeOnly, declarationAt, findFunctions, findOccurrences, findStructs, findTypedefNames, findVariables,
  groupVariables, maskCode
} from '../core/cparser';
import { findMissingIncludes, hasInclude, includeInsertLine } from '../core/includes';
import { explain, parseGccOutput, parseLinkerErrors } from '../core/gccErrors';
import { reindent } from '../core/indent';
import { buildDebugPrintf, debugLines } from '../core/printfDebug';
import { buildSemanticRules, buildTextMateRules, sanitize } from '../core/colors';
import { computeStats } from '../core/stats';
import { planPrototypes, prototypeOf } from '../core/prototypes';
import {
  callNameBefore, explainFormat, findEscapes, findFormatSpecs, findStringLiterals, FUNCTION_DOCS
} from '../core/cdocs';
import { fillTemplate, suggestedFileName, templateDescription, validateTemplateName } from '../core/templates';

const SAMPLE = `#include <stdio.h>
#define MAX 10

/* somma dei primi n numeri
   (il totale non e' un "totale" qui) */
int somma(int n);

int globale = 3;

int somma(int n) {
    int totale = 0, extra = 1;
    for (int i = 1; i <= n; i++) {
        totale += i; // aggiungo i al totale
    }
    return totale + extra;
}

int main(void) {
    char nome[] = "totale";
    float media = 3.5f;
    int *p = &globale;
    printf("totale = %d %s %f\\n", somma(MAX), nome, media);
    return (int) media + *p;
}
`;

test('maskCode toglie commenti e stringhe mantenendo la lunghezza', () => {
  const m = maskCode(SAMPLE);
  assert.equal(m.length, SAMPLE.length);
  assert.equal(m.split('\n').length, SAMPLE.split('\n').length);
  assert.ok(!m.includes('"totale"'));
  assert.ok(!m.includes('aggiungo'));
  assert.ok(m.includes('#include'));
  assert.ok(!m.includes('stdio'));
});

test('findOccurrences trova solo il codice', () => {
  const m = maskCode(SAMPLE);
  const occ = findOccurrences(m, 'totale');
  // dichiarazione, +=, return  (non commenti, non stringhe)
  assert.equal(occ.length, 3);
  assert.equal(findOccurrences(m, 'i').length, 4);
});

test('findFunctions trova le definizioni, non i prototipi', () => {
  const fns = findFunctions(codeOnly(maskCode(SAMPLE)));
  assert.deepEqual(fns.map((f) => f.name), ['somma', 'main']);
  assert.equal(fns[0].returnType, 'int');
  assert.equal(fns[0].params, 'int n');
});

test('findVariables riconosce globali, locali, parametri e liste', () => {
  const vars = findVariables(codeOnly(maskCode(SAMPLE)));
  const byName = (n: string) => vars.filter((v) => v.name === n);
  assert.equal(byName('globale')[0].kind, 'globale');
  assert.equal(byName('n').length, 1, 'il parametro del prototipo non conta');
  assert.equal(byName('n')[0].kind, 'parametro');
  assert.equal(byName('totale')[0].kind, 'locale');
  assert.equal(byName('extra').length, 1);
  assert.equal(byName('i')[0].baseType, 'int');
  assert.deepEqual(byName('nome')[0].dims, ['']);
  assert.equal(byName('p')[0].pointer, 1);
  assert.equal(byName('media')[0].baseType, 'float');
  assert.equal(vars.filter((v) => v.name === 'somma').length, 0);
  assert.equal(vars.filter((v) => v.name === 'main').length, 0);
});

test('struct, typedef e campi', () => {
  const src = `typedef struct {
    char nome[30];
    int eta;
} Studente;
struct Punto { int x; int y; };
int main(void) {
    Studente s;
    struct Punto p, *q = &p;
    unsigned long grande = 5;
    const char *msg = "ciao";
    return 0;
}`;
  const code = codeOnly(maskCode(src));
  assert.deepEqual(findTypedefNames(code), ['Studente']);
  const structs = findStructs(code);
  assert.equal(structs.length, 2);
  assert.deepEqual(structs[0].aliases, ['Studente']);
  const vars = findVariables(code);
  const s = vars.find((v) => v.name === 's')!;
  assert.equal(s.baseType, 'Studente');
  assert.equal(vars.find((v) => v.name === 'eta')!.kind, 'campo');
  assert.equal(vars.find((v) => v.name === 'q')!.pointer, 1);
  assert.equal(vars.find((v) => v.name === 'grande')!.baseType, 'unsigned long');
  assert.equal(vars.find((v) => v.name === 'msg')!.baseType, 'char');
});

test('printf di debug sceglie il formato giusto', () => {
  const src = `typedef struct { char nome[30]; int eta; float media; } Studente;
int main(void) {
    int voti[5] = {1,2,3,4,5};
    char nome[20] = "x";
    double d = 2.0;
    char c = 'a';
    Studente st;
    size_t n = 3;
    int *p = &voti[0];
    return 0;
}`;
  const code = codeOnly(maskCode(src));
  const vars = findVariables(code);
  const at = src.indexOf('return');
  const dbg = (name: string) => buildDebugPrintf(name, declarationAt(vars, name, at), code)!.lines.join('\n');
  assert.match(dbg('voti'), /for \(int dbg_i = 0; dbg_i < \(int\)\(sizeof\(voti\) \/ sizeof\(voti\[0\]\)\)/);
  assert.match(dbg('nome'), /%s/);
  assert.match(dbg('d'), /d = %f\\n", d\)/);
  assert.match(dbg('c'), /'%c' \(%d\)/);
  assert.match(dbg('st'), /st = \{ nome = \\"%s\\", eta = %d, media = %f \}/);
  assert.match(dbg('st'), /st\.nome, st\.eta, st\.media/);
  assert.match(dbg('n'), /%zu/);
  assert.match(dbg('p'), /%p \(punta a %d\)/);
  assert.deepEqual(debugLines('a\nprintf("x"); // [debug]\nb'), [1]);
});

test('include mancanti', () => {
  const src = `int main(void) {
    printf("%f", sqrt(2.0));
    char *s = malloc(10);
    bool ok = true;
    int time = 3; // variabile dell'utente, non time.h
    return strlen(s) + time;
}`;
  const missing = findMissingIncludes(src).map((m) => m.header);
  assert.deepEqual(missing.sort(), ['math.h', 'stdbool.h', 'stdio.h', 'stdlib.h', 'string.h']);
  assert.deepEqual(findMissingIncludes('#include <stdio.h>\nint main(void){printf("x");}'), []);
  assert.equal(includeInsertLine('/* intestazione\n del file */\nint x;'), 2);
  assert.equal(includeInsertLine('#include <stdio.h>\n#include <stdlib.h>\n\nint x;'), 2);
});

test('include di Windows: windows.h, conio.h, unistd.h', () => {
  const src = `#include <stdio.h>
int main(void) {
    HANDLE h = GetStdHandle(STD_OUTPUT_HANDLE);
    SetConsoleTextAttribute(h, 10);
    printf("verde!\\n");
    Sleep(500);
    char c = getch();
    sleep(1);
    return 0;
}`;
  assert.deepEqual(findMissingIncludes(src).map((m) => m.header).sort(), ['conio.h', 'unistd.h', 'windows.h']);
  // <Windows.h> con la W maiuscola e' lo stesso file
  const withW = src.replace('#include <stdio.h>', '#include <stdio.h>\n#include <Windows.h>\n#include "conio.h"');
  assert.deepEqual(findMissingIncludes(withW).map((m) => m.header), ['unistd.h']);
  assert.ok(hasInclude(withW, 'windows.h'));
  assert.ok(!hasInclude(src, 'windows.h'));
  // una funzione dell'utente che si chiama Sleep non vuole windows.h
  assert.deepEqual(findMissingIncludes('void Sleep(int ms) { }\nint main(void) { Sleep(3); return 0; }'), []);
  // un typedef dell'utente non e' quello di Windows
  assert.deepEqual(findMissingIncludes('typedef int DWORD;\nint main(void) { DWORD x = 1; return x; }'), []);
});

test('prototipi delle funzioni', () => {
  const src = `#include <stdio.h>
#define N 3

int globale = 0;
// Somma due numeri
int somma(int a, int b) {
    return a + b;
}

int main(void) {
    stampa();
    printf("%d %s\\n", somma(1, 2), nome(0));
    return 0;
}

static void stampa() { puts("x"); }

char *nome(int i /* indice */) {
    return "a";
}
`;
  const plan = planPrototypes(src)!;
  assert.deepEqual(plan.prototypes.map((p) => p.text), [
    'int somma(int a, int b);',
    'static void stampa(void);',
    'char *nome(int i);'
  ]);
  // prima del commento della prima funzione, con una riga vuota prima perche' sopra c'e' codice
  assert.equal(plan.line, 4);
  assert.ok(plan.text.startsWith('\n// Prototipi delle funzioni\nint somma(int a, int b);'));
  const after = src.split('\n');
  after.splice(plan.line, 0, plan.text.replace(/\n$/, ''));
  assert.equal(planPrototypes(after.join('\n')), undefined, 'dopo averli aggiunti non manca piu\' niente');
  // con un prototipo gia' presente aggiunge solo gli altri, sotto quello
  const partial = 'int somma(int a, int b);\n\nint main(void) { return somma(1,2) + doppio(2); }\nint somma(int a, int b) { return a+b; }\nint doppio(int x) { return 2*x; }\n';
  const p2 = planPrototypes(partial)!;
  assert.deepEqual(p2.prototypes.map((p) => p.name), ['doppio']);
  assert.equal(p2.line, 1);
  assert.equal(p2.text, 'int doppio(int x);\n');
  // solo quello richiesto dalla correzione rapida
  assert.deepEqual(planPrototypes(src, ['nome'])!.prototypes.map((p) => p.name), ['nome']);
  assert.equal(planPrototypes('int main(void) { return 0; }'), undefined);
  assert.equal(prototypeOf({ name: 'f', returnType: 'inline double', params: '', offset: 0, paramsStart: 0, paramsEnd: 0, bodyStart: 0, bodyEnd: 0 }), 'double f(void);');
});

test('errori di gcc spiegati in italiano', () => {
  const out = [
    'C:\\Users\\Ana\\prova.c: In function \'main\':',
    'C:\\Users\\Ana\\prova.c:4:5: warning: implicit declaration of function \'printf\' [-Wimplicit-function-declaration]',
    'C:\\Users\\Ana\\prova.c:5:12: error: expected \';\' before \'return\'',
    'prova.c:7:9: error: \'contatore\' undeclared (first use in this function)',
    'prova.c:8:14: warning: format \'%d\' expects argument of type \'int\', but argument 2 has type \'double\' [-Wformat=]'
  ].join('\n');
  const d = parseGccOutput(out);
  assert.equal(d.length, 4);
  assert.equal(d[0].file, 'C:\\Users\\Ana\\prova.c');
  assert.equal(d[0].line, 4);
  assert.equal(d[0].severity, 'warning');
  assert.equal(d[0].code, 'include:stdio.h');
  assert.match(d[1].hint!, /punto e virgola/);
  assert.match(d[2].hint!, /contatore/);
  assert.match(d[3].hint!, /%f/);
  assert.match(explain('suggest parentheses around assignment used as truth value')!.hint, /==/);
  // messaggi di clang
  assert.equal(explain("call to undeclared library function 'sqrt' with type 'double (double)'")!.code, 'include:math.h');
  assert.match(explain("use of undeclared identifier 'contatore'")!.hint, /contatore/);
  assert.match(explain("format specifies type 'int' but the argument has type 'double'")!.hint, /%f/);
  assert.match(explain("expected ';' after expression")!.hint, /punto e virgola/);
  const ld = parseLinkerErrors("prova.o:prova.c:(.text+0x1e): undefined reference to `calcola'\ncollect2.exe: error: ld returned 1 exit status");
  assert.equal(ld[0].symbol, 'calcola');
  // windows.h, prototipi e "did you mean"
  assert.equal(explain("implicit declaration of function 'Sleep' [-Wimplicit-function-declaration]")!.code, 'include:windows.h');
  const proto = explain("implicit declaration of function 'calcola' [-Wimplicit-function-declaration]")!;
  assert.equal(proto.code, 'prototype:calcola');
  assert.match(proto.hint, /Ctrl\+Alt\+P/);
  assert.equal(explain("conflicting types for 'calcola'; have 'int(int)'")!.code, 'prototype:calcola');
  const typo = explain("implicit declaration of function 'prinft'; did you mean 'printf'? [-Wimplicit-function-declaration]")!;
  assert.match(typo.hint, /forse volevi scrivere 'printf'/);
  assert.equal(typo.code, undefined);
  assert.match(explain("'contatre' undeclared (first use in this function); did you mean 'contatore'?")!.hint, /'contatore'/);
  assert.equal(explain("'STD_OUTPUT_HANDLE' undeclared (first use in this function)")!.code, 'include:windows.h');
});

test('spiegazioni al passaggio del mouse', () => {
  assert.deepEqual(findFormatSpecs('Media: %.2f su %d voti, 100%% e %-10s %ld %zu %[^\\n]').map((s) => s.text),
    ['%.2f', '%d', '%%', '%-10s', '%ld', '%zu', '%[^\\n]']);
  assert.match(explainFormat('%.2f', 'printf')!, /\*\*2\*\* cifre dopo la virgola/);
  assert.match(explainFormat('%d', 'printf')!, /`int`/);
  assert.match(explainFormat('%5d', 'printf')!, /almeno \*\*5\*\* spazi, allineato a destra/);
  assert.match(explainFormat('%lf', 'scanf')!, /double/);
  assert.match(explainFormat('%lf', 'scanf')!, /&/);
  assert.match(explainFormat('%f', 'scanf')!, /float/);
  assert.match(explainFormat('%s', 'scanf')!, /senza &/);
  assert.match(explainFormat('%49s', 'scanf')!, /al massimo \*\*49\*\*/);
  assert.match(explainFormat('%[^\\n]', 'scanf')!, /riga intera/);
  assert.match(explainFormat('%%', 'printf')!, /%/);
  assert.equal(explainFormat('%[^\\n]', 'printf'), undefined);
  assert.deepEqual(findEscapes('a\\nb\\t\\\\').map((e) => e.char), ['n', 't', '\\']);

  const src = 'int main(void) {\n  // "commento"\n  printf("x = %d\\n", f("y"));\n  scanf("%d", &x);\n  char c = \'"\';\n  char *s = "%d";\n}';
  const lits = findStringLiterals(src);
  assert.equal(lits.length, 4, 'non conta i commenti e il carattere \'"\'');
  const masked = maskCode(src);
  assert.equal(callNameBefore(masked, lits[0].start), 'printf');
  assert.equal(callNameBefore(masked, lits[1].start), 'f');
  assert.equal(callNameBefore(masked, lits[2].start), 'scanf');
  assert.equal(callNameBefore(masked, lits[3].start), undefined);
  for (const [name, d] of Object.entries(FUNCTION_DOCS)) {
    assert.ok(d.signature.includes(name.replace(/^_/, '')) && d.text.length > 10, name);
  }
});

test('modelli dell\'utente: segnaposto e nomi', () => {
  const t = '// {{nome_file}} del {{data}}\nint main(void) {\n    {{cursore}}\n    return 0;\n}\n';
  const f = fillTemplate(t, { fileName: 'es1.c', date: new Date(2026, 11, 4) });
  assert.equal(f.code, '// es1.c del 04/12/2026\nint main(void) {\n    \n    return 0;\n}\n');
  assert.equal(f.cursor, f.code.indexOf('\n    \n') + 5);
  assert.equal(fillTemplate('int x;', { fileName: 'a.c', date: new Date() }).cursor, undefined);
  assert.equal(validateTemplateName('Esercizio base'), undefined);
  assert.ok(validateTemplateName(''));
  assert.ok(validateTemplateName('a/b'));
  assert.ok(validateTemplateName('con'));
  assert.ok(validateTemplateName('ciao.'));
  assert.equal(suggestedFileName('Verifica di Informatica: più difficile!'), 'verifica_di_informatica_piu_difficile.c');
  assert.equal(suggestedFileName('!!!'), 'programma.c');
  assert.equal(templateDescription('// Esercizio base - {{data}}\nint x;'), 'Esercizio base - ‹data›');
  assert.equal(templateDescription('// Esercizio base {{cursore}}\nint x;'), 'Esercizio base');
  assert.equal(templateDescription('/* Menu con switch */\nint x;'), 'Menu con switch');
  assert.equal(templateDescription('#include <stdio.h>'), undefined);
});

test('reindent sistema graffe, switch e if senza graffe', () => {
  const messy = `#include <stdio.h>
int main(void){
int x=1;
      if (x)
printf("uno");
else
printf("altro");
switch(x){
case 1:
x++;
break;
case 2: {
x--;
}
default:
x=0;
}
/* commento
* su piu' righe */
for(int i=0;i<3;i++){
printf("%d",
i);
}
    return 0;
}`;
  const expected = `#include <stdio.h>
int main(void){
    int x=1;
    if (x)
        printf("uno");
    else
        printf("altro");
    switch(x){
        case 1:
            x++;
            break;
        case 2: {
            x--;
        }
        default:
            x=0;
    }
    /* commento
     * su piu' righe */
    for(int i=0;i<3;i++){
        printf("%d",
            i);
    }
    return 0;
}`;
  assert.equal(reindent(messy, '    '), expected);
  // idempotente
  assert.equal(reindent(expected, '    '), expected);
});

test('regole colore e sanitize', () => {
  const { tokens, styles } = sanitize({ keywords: '#ff0000', bogus: '#000000', strings: 'rosso' }, { keywords: { bold: true } });
  assert.deepEqual(tokens, { keywords: '#FF0000' });
  const rules = buildTextMateRules(tokens, styles);
  assert.equal(rules.length, 1);
  assert.equal(rules[0].settings.fontStyle, 'bold');
  assert.ok(rules[0].scope.every((s) => s.startsWith('source.c')));
  const sem = buildSemanticRules({ variables: '#123456' }, {});
  assert.equal(sem['variable:c'].foreground, '#123456');
});

test('statistiche del file', () => {
  const st = computeStats(SAMPLE);
  assert.equal(st.functions.length, 2);
  assert.ok(st.variables.find((g) => g.name === 'totale')!.uses === 3);
  assert.equal(st.lines, SAMPLE.split('\n').length - 1);
  assert.equal(st.commentLines, 2);
  assert.equal(groupVariables(maskCode(SAMPLE), []).length, 0);
});
