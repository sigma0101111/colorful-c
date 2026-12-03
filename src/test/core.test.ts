import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  codeOnly, declarationAt, findFunctions, findOccurrences, findStructs, findTypedefNames, findVariables,
  groupVariables, maskCode
} from '../core/cparser';
import { findMissingIncludes, includeInsertLine } from '../core/includes';
import { explain, parseGccOutput, parseLinkerErrors } from '../core/gccErrors';
import { reindent } from '../core/indent';
import { buildDebugPrintf, debugLines } from '../core/printfDebug';
import { buildSemanticRules, buildTextMateRules, sanitize } from '../core/colors';
import { computeStats } from '../core/stats';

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
