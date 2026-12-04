import { headerFor } from './includes';

export type Severity = 'error' | 'warning' | 'note';

export interface GccDiagnostic {
  file: string;
  line: number;
  column: number;
  severity: Severity;
  message: string;
  /** spiegazione in italiano */
  hint?: string;
  /** es. "include:stdio.h" per la correzione rapida */
  code?: string;
}

export interface LinkerError {
  symbol: string;
  message: string;
  hint: string;
}

const DIAG_RE = /^(.+?):(\d+):(?:(\d+):)?\s+(fatal error|error|warning|note):\s+(.*)$/;

/** Legge l'output di gcc/clang e restituisce gli errori con riga e colonna (da 1). */
export function parseGccOutput(output: string): GccDiagnostic[] {
  const result: GccDiagnostic[] = [];
  for (const raw of output.split(/\r?\n/)) {
    const line = raw.replace(/\x1b\[[0-9;]*m/g, '');
    const m = DIAG_RE.exec(line);
    if (!m) { continue; }
    const severity: Severity = m[4] === 'warning' ? 'warning' : m[4] === 'note' ? 'note' : 'error';
    const message = m[5].trim();
    const ex = explain(message);
    result.push({
      file: m[1].trim(),
      line: parseInt(m[2], 10),
      column: m[3] ? parseInt(m[3], 10) : 1,
      severity,
      message,
      hint: ex?.hint,
      code: ex?.code
    });
  }
  return result;
}

/** Errori del linker (es. "undefined reference to `foo'"). */
export function parseLinkerErrors(output: string): LinkerError[] {
  const result: LinkerError[] = [];
  const seen = new Set<string>();
  const re = /undefined reference to [`'‘"]([A-Za-z_]\w*)['’"]/g;
  let m: RegExpExecArray | null;
  while ((m = re.exec(output)) !== null) {
    const symbol = m[1];
    if (seen.has(symbol)) { continue; }
    seen.add(symbol);
    let hint: string;
    if (symbol === 'main' || symbol === 'WinMain' || symbol === 'WinMain@16') {
      hint = 'Manca la funzione main: ogni programma C deve avere int main(void) { ... }';
    } else if (headerFor(symbol) === 'math.h') {
      hint = `'${symbol}' è in math.h: serve anche l'opzione -lm (Colorful C la aggiunge già, controlla l'impostazione colorfulC.linkerFlags)`;
    } else {
      hint = `La funzione '${symbol}' viene usata ma il suo codice non esiste: controlla di averla scritta (e con lo stesso nome)`;
    }
    result.push({ symbol, message: `undefined reference to '${symbol}'`, hint });
  }
  return result;
}

const Q = `['‘’\`"]`;
const ID = `([A-Za-z_]\\w*)`;

interface Rule {
  re: RegExp;
  hint: (m: RegExpExecArray) => string;
  code?: (m: RegExpExecArray) => string | undefined;
}

const RULES: Rule[] = [
  {
    re: new RegExp(`implicit declaration of function ${Q}${ID}${Q}`),
    hint: (m) => {
      const h = headerFor(m[1]);
      return h
        ? `La funzione '${m[1]}' si trova in <${h}>: aggiungi #include <${h}> in cima (Ctrl+Alt+L lo fa per te)`
        : `La funzione '${m[1]}' non è dichiarata qui: se l'hai scritta più sotto, aggiungi il suo prototipo in cima al file (Ctrl+Alt+P lo fa per te)`;
    },
    code: (m) => {
      const h = headerFor(m[1]);
      return h ? `include:${h}` : `prototype:${m[1]}`;
    }
  },
  {
    re: new RegExp(`incompatible implicit declaration of built-in function ${Q}${ID}${Q}`),
    hint: (m) => {
      const h = headerFor(m[1]) ?? 'stdlib.h';
      return `'${m[1]}' fa parte della libreria standard: aggiungi #include <${h}> in cima`;
    },
    code: (m) => `include:${headerFor(m[1]) ?? 'stdlib.h'}`
  },
  {
    re: new RegExp(`${Q}${ID}${Q} undeclared`),
    hint: (m) => {
      const h = headerFor(m[1]);
      if (h) { return `'${m[1]}' è definito in <${h}>: aggiungi #include <${h}>`; }
      return `La variabile '${m[1]}' non esiste qui: dichiarala prima di usarla (es. int ${m[1]};) e controlla di averla scritta uguale (maiuscole comprese)`;
    },
    code: (m) => {
      const h = headerFor(m[1]);
      return h ? `include:${h}` : undefined;
    }
  },
  {
    re: new RegExp(`unknown type name ${Q}${ID}${Q}`),
    hint: (m) => {
      const h = headerFor(m[1]);
      return h ? `Il tipo '${m[1]}' è in <${h}>: aggiungi #include <${h}>` : `Il tipo '${m[1]}' non esiste: forse un errore di battitura?`;
    },
    code: (m) => {
      const h = headerFor(m[1]);
      return h ? `include:${h}` : undefined;
    }
  },
  // clang (su Mac "gcc" e' clang): stessi errori, parole diverse
  {
    re: new RegExp(`(?:call to undeclared (?:library )?function|implicitly declaring library function) ${Q}${ID}${Q}`),
    hint: (m) => {
      const h = headerFor(m[1]);
      return h ? `La funzione '${m[1]}' si trova in <${h}>: aggiungi #include <${h}> in cima (Ctrl+Alt+L lo fa per te)` : `La funzione '${m[1]}' non è dichiarata: scrivila sopra a chi la usa`;
    },
    code: (m) => {
      const h = headerFor(m[1]);
      return h ? `include:${h}` : undefined;
    }
  },
  {
    re: new RegExp(`use of undeclared identifier ${Q}${ID}${Q}`),
    hint: (m) => {
      const h = headerFor(m[1]);
      return h ? `'${m[1]}' è definito in <${h}>: aggiungi #include <${h}>` : `La variabile '${m[1]}' non esiste qui: dichiarala prima di usarla e controlla di averla scritta uguale`;
    },
    code: (m) => {
      const h = headerFor(m[1]);
      return h ? `include:${h}` : undefined;
    }
  },
  {
    re: /format specifies type ['‘’`"]([^'‘’`"]+)['‘’`"] but the argument has type ['‘’`"]([^'‘’`"]+)['‘’`"]/,
    hint: (m) => `Il segnaposto vuole un '${m[1]}', ma gli hai passato un '${m[2]}'. ${formatTip(m[1], m[2])}`
  },
  { re: /expected ['‘’`"]?;['‘’`"]? after/, hint: () => 'Manca un punto e virgola ; alla fine di questa istruzione' },
  { re: /expected ['‘’`"]?;['‘’`"]? before/, hint: () => 'Manca un punto e virgola ; (di solito alla fine della riga precedente)' },
  { re: /expected ['‘’`"]?;['‘’`"]?/, hint: () => 'Manca un punto e virgola ;' },
  { re: /expected ['‘’`"]?\)['‘’`"]?/, hint: () => 'Manca una parentesi tonda chiusa )' },
  { re: /expected ['‘’`"]?\]['‘’`"]?/, hint: () => 'Manca una parentesi quadra chiusa ]' },
  { re: /expected ['‘’`"]?\}['‘’`"]?|expected declaration or statement at end of input/, hint: () => 'Manca una parentesi graffa chiusa } (conta le { e le })' },
  { re: /expected ['‘’`"]?\{['‘’`"]?/, hint: () => 'Manca una parentesi graffa aperta {' },
  { re: /expected expression before/, hint: () => "Qui manca qualcosa: controlla parentesi, operatori e virgole" },
  { re: /expected identifier or ['‘’`"]?\(['‘’`"]? before/, hint: () => "Codice fuori posto: forse c'è una } di troppo o manca il nome di qualcosa" },
  {
    re: /format ['‘’`"]%([\w.]+)['‘’`"] expects argument of type ['‘’`"]([^'‘’`"]+)['‘’`"], but argument (\d+) has type ['‘’`"]([^'‘’`"]+)['‘’`"]/,
    hint: (m) => `Il segnaposto %${m[1]} vuole un '${m[2]}', ma gli hai passato un '${m[4]}'. ${formatTip(m[2], m[4])}`
  },
  { re: /format ['‘’`"]%([\w.]+)['‘’`"] expects a matching/, hint: (m) => `C'è un %${m[1]} nella stringa ma manca la variabile da stampare dopo la virgola` },
  { re: /too many arguments for format/, hint: () => 'Hai passato più variabili che segnaposto (%d, %s...) nella stringa' },
  { re: new RegExp(`unused variable ${Q}${ID}${Q}`), hint: (m) => `La variabile '${m[1]}' è dichiarata ma non viene mai usata (puoi toglierla)` },
  { re: new RegExp(`${Q}${ID}${Q} (?:is|may be) used uninitialized`), hint: (m) => `La variabile '${m[1]}' viene usata prima di averle dato un valore: inizializzala (es. = 0)` },
  { re: /control reaches end of non-void function/, hint: () => 'Questa funzione deve restituire un valore: manca un return alla fine' },
  { re: /suggest parentheses around assignment used as truth value/, hint: () => "Dentro la condizione hai scritto = (assegna). Per confrontare si usa ==" },
  { re: new RegExp(`too few arguments to function ${Q}${ID}${Q}`), hint: (m) => `Hai passato troppo pochi valori a '${m[1]}': controlla quanti parametri vuole` },
  { re: new RegExp(`too many arguments to function ${Q}${ID}${Q}`), hint: (m) => `Hai passato troppi valori a '${m[1]}': controlla quanti parametri vuole` },
  {
    re: new RegExp(`conflicting types for ${Q}${ID}${Q}`),
    hint: (m) => `'${m[1]}' è dichiarata in due modi diversi: controlla che prototipo e definizione siano uguali. Se la funzione è scritta sotto a chi la usa, manca il prototipo (Ctrl+Alt+P)`,
    code: (m) => `prototype:${m[1]}`
  },
  { re: new RegExp(`redefinition of ${Q}${ID}${Q}|redeclaration of ${Q}${ID}${Q}`), hint: (m) => `'${m[1] ?? m[2]}' è definita due volte: cambia nome a una delle due` },
  { re: /stray ['‘’`"]\\?\d*['‘’`"]? in program|stray .* in program/, hint: () => "C'è un carattere strano nel codice: spesso sono virgolette “ ” copiate da internet, riscrivile con \"" },
  { re: /missing terminating " character/, hint: () => 'Hai aperto una stringa con " ma non l\'hai chiusa' },
  { re: /missing terminating ' character/, hint: () => "Hai aperto un carattere con ' ma non l'hai chiuso" },
  { re: /assignment to expression with array type/, hint: () => 'Un array non si assegna con =. Per copiare una stringa usa strcpy(destinazione, origine)' },
  { re: /comparison between pointer and integer/, hint: () => "Stai confrontando un puntatore con un numero. Per un carattere usa 'a' (apici singoli), per le stringhe usa strcmp()" },
  { re: /division by zero/, hint: () => 'Divisione per zero!' },
  { re: /array subscript .* (?:is )?(?:above|outside) array bounds/, hint: () => "Stai uscendo dai limiti dell'array: gli indici vanno da 0 a dimensione-1" },
  { re: /lvalue required as left operand of assignment/, hint: () => "A sinistra dell'= ci vuole una variabile. Per confrontare usa ==" },
  { re: /No such file or directory/, hint: () => "Il file indicato nell'#include non esiste: controlla il nome (es. <stdio.h>)" },
  { re: /return type of ['‘’`"]main['‘’`"] is not ['‘’`"]int['‘’`"]/, hint: () => 'main deve essere int: scrivi int main(void) e alla fine return 0;' },
  { re: /['‘’`"]return['‘’`"] with a value, in function returning void/, hint: () => 'Questa funzione è void: non può restituire un valore' },
  { re: /['‘’`"]return['‘’`"] with no value, in function returning non-void/, hint: () => 'Questa funzione deve restituire un valore: scrivi return seguito dal valore' },
  { re: /passing argument (\d+) of ['‘’`"](\w+)['‘’`"] makes pointer from integer/, hint: (m) => `L'argomento ${m[1]} di '${m[2]}' dovrebbe essere un indirizzo. Con scanf ricorda la & (es. &x)` },
  { re: /passing argument (\d+) of ['‘’`"](\w+)['‘’`"] (?:from incompatible pointer type|makes integer from pointer)/, hint: (m) => `L'argomento ${m[1]} di '${m[2]}' ha il tipo sbagliato` },
  { re: /statement with no effect/, hint: () => 'Questa istruzione non fa niente: forse volevi scrivere = (assegna) invece di == (confronta)?' },
  { re: /this ['‘’`"](if|else|for|while)['‘’`"] clause does not guard/, hint: (m) => `Senza { } il '${m[1]}' comanda solo la prima riga: aggiungi le graffe` },
  { re: /case label not within a switch/, hint: () => 'case può stare solo dentro uno switch' },
  { re: /break statement not within loop or switch/, hint: () => 'break può stare solo dentro un ciclo o uno switch' },
  { re: /else['‘’`"]? without a previous ['‘’`"]?if/, hint: () => "Questo else non ha un if prima: controlla le graffe e i punti e virgola (niente ; dopo if (...))" }
];

function formatTip(expected: string, got: string): string {
  if (/char \*/.test(expected) && /^int$|^char$/.test(got)) { return "Per un singolo carattere usa %c."; }
  if (/^int \*$|^float \*$|^double \*$|^char \*$/.test(expected) && !/\*/.test(got)) { return 'Con scanf serve la & davanti alla variabile (es. &x).'; }
  if (/double|float/.test(expected) && /int/.test(got)) { return 'Per gli interi usa %d.'; }
  if (/int/.test(expected) && /double|float/.test(got)) { return 'Per i numeri con la virgola usa %f.'; }
  if (/^double \*$/.test(expected) && /float \*/.test(got)) { return 'Con scanf un float si legge con %f, un double con %lf.'; }
  if (/^float \*$/.test(expected) && /double \*/.test(got)) { return 'Con scanf un double si legge con %lf.'; }
  if (/int/.test(expected) && /char \*/.test(got)) { return 'Per le stringhe usa %s.'; }
  return '';
}

/** Spiegazione in italiano di un messaggio di gcc. */
export function explain(message: string): { hint: string; code?: string } | undefined {
  // gcc a volte suggerisce il nome giusto: "...; did you mean 'printf'?"
  const guess = new RegExp(`did you mean ${Q}([A-Za-z_]\\w*)${Q}`).exec(message)?.[1];
  for (const rule of RULES) {
    const m = rule.re.exec(message);
    if (m) {
      const code = rule.code ? rule.code(m) : undefined;
      if (guess && !code?.startsWith('include:')) {
        // un errore di battitura: il prototipo non c'entra
        const name = m.slice(1).find((g) => g && /^[A-Za-z_]\w*$/.test(g)) ?? 'questo nome';
        return { hint: `'${name}' non esiste: forse volevi scrivere '${guess}'? (attenzione a maiuscole e lettere scambiate)` };
      }
      return { hint: rule.hint(m).trim(), code };
    }
  }
  return guess ? { hint: `Forse volevi scrivere '${guess}'?` } : undefined;
}
