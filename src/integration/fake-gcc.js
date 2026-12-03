// Finto gcc per i test: se il file contiene "ERRORE" stampa errori nel formato di gcc ed esce con 1.
// Uso: node fake-gcc.js [opzioni...] file.c -o uscita [opzioni...]
const fs = require('fs');
const args = process.argv.slice(2);
const file = args.find((a) => a.endsWith('.c'));
const outIdx = args.indexOf('-o');
const out = outIdx >= 0 ? args[outIdx + 1] : 'a.out';
const src = fs.readFileSync(file, 'utf8');
const lines = src.split(/\r?\n/);
if (src.includes('ERRORE')) {
  const ln = lines.findIndex((l) => l.includes('ERRORE')) + 1;
  process.stderr.write(`${file}: In function 'main':\n`);
  process.stderr.write(`${file}:${ln}:5: error: 'ERRORE' undeclared (first use in this function)\n`);
  process.stderr.write(`${file}:2:5: warning: implicit declaration of function 'printf' [-Wimplicit-function-declaration]\n`);
  process.stderr.write(`${file}:${ln + 1}:1: error: expected ';' before '}' token\n`);
  process.exit(1);
}
fs.writeFileSync(out, 'finto eseguibile');
process.exit(0);
