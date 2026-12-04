/**
 * Spiegazioni in italiano da mostrare passando col mouse sul codice:
 * funzioni della libreria, segnaposto di printf/scanf (%d, %.2f...) e sequenze come \n.
 * Nessuna dipendenza da VS Code.
 */

export interface FunctionDoc {
  signature: string;
  text: string;
  example?: string;
}

export const FUNCTION_DOCS: Record<string, FunctionDoc> = {
  // stdio.h
  printf: { signature: 'int printf(const char *formato, ...)', text: 'Stampa sullo schermo un testo, sostituendo i segnaposto (%d, %f, %s...) con i valori che seguono.', example: 'printf("Hai %d anni\\n", eta);' },
  scanf: { signature: 'int scanf(const char *formato, ...)', text: 'Legge dalla tastiera e mette i valori nelle variabili. Ai numeri e ai char serve la & davanti; alle stringhe no. Restituisce quanti valori ha letto.', example: 'scanf("%d", &eta);' },
  puts: { signature: 'int puts(const char *s)', text: 'Stampa una stringa e va a capo da sola.', example: 'puts("Ciao!");' },
  gets: { signature: 'char *gets(char *s)', text: '⚠️ Pericolosa e tolta dal C11: non controlla la lunghezza. Usa fgets(s, sizeof s, stdin).' },
  fgets: { signature: 'char *fgets(char *s, int n, FILE *f)', text: 'Legge una riga intera (spazi compresi), al massimo n-1 caratteri. Tiene anche l\'a capo \\n finale.', example: 'fgets(nome, sizeof nome, stdin);' },
  getchar: { signature: 'int getchar(void)', text: 'Legge un carattere dalla tastiera (anche lo spazio o l\'Invio).', example: 'char c = getchar();' },
  putchar: { signature: 'int putchar(int c)', text: 'Stampa un solo carattere.', example: "putchar('*');" },
  fprintf: { signature: 'int fprintf(FILE *f, const char *formato, ...)', text: 'Come printf, ma scrive in un file (o in stderr).', example: 'fprintf(f, "%d\\n", x);' },
  fscanf: { signature: 'int fscanf(FILE *f, const char *formato, ...)', text: 'Come scanf, ma legge da un file.', example: 'fscanf(f, "%d", &x);' },
  sprintf: { signature: 'int sprintf(char *s, const char *formato, ...)', text: 'Come printf, ma scrive dentro una stringa. Meglio snprintf, che controlla la lunghezza.' },
  snprintf: { signature: 'int snprintf(char *s, size_t n, const char *formato, ...)', text: 'Come printf, ma scrive dentro una stringa senza superare n caratteri.', example: 'snprintf(msg, sizeof msg, "Voto: %d", v);' },
  sscanf: { signature: 'int sscanf(const char *s, const char *formato, ...)', text: 'Come scanf, ma legge da una stringa invece che dalla tastiera.' },
  fopen: { signature: 'FILE *fopen(const char *nome, const char *modo)', text: 'Apre un file. Modo: "r" leggere, "w" scrivere (cancella), "a" aggiungere in fondo. Se fallisce restituisce NULL: controllalo sempre.', example: 'FILE *f = fopen("dati.txt", "r");' },
  fclose: { signature: 'int fclose(FILE *f)', text: 'Chiude un file aperto con fopen.' },
  fread: { signature: 'size_t fread(void *dest, size_t dim, size_t quanti, FILE *f)', text: 'Legge dati binari da un file.' },
  fwrite: { signature: 'size_t fwrite(const void *src, size_t dim, size_t quanti, FILE *f)', text: 'Scrive dati binari in un file.' },
  feof: { signature: 'int feof(FILE *f)', text: 'Vero se si è arrivati alla fine del file (dopo una lettura fallita).' },
  fgetc: { signature: 'int fgetc(FILE *f)', text: 'Legge un carattere da un file; restituisce EOF alla fine.' },
  fputc: { signature: 'int fputc(int c, FILE *f)', text: 'Scrive un carattere in un file.' },
  fputs: { signature: 'int fputs(const char *s, FILE *f)', text: 'Scrive una stringa in un file (senza andare a capo).' },
  fflush: { signature: 'int fflush(FILE *f)', text: 'Forza la scrittura di quello che è in attesa, es. fflush(stdout).' },
  perror: { signature: 'void perror(const char *s)', text: 'Stampa il messaggio dell\'ultimo errore di sistema, es. dopo un fopen fallito.' },
  // stdlib.h
  malloc: { signature: 'void *malloc(size_t byte)', text: 'Chiede memoria al sistema. Restituisce NULL se non c\'è. Ricordati di liberarla con free.', example: 'int *v = malloc(n * sizeof(int));' },
  calloc: { signature: 'void *calloc(size_t quanti, size_t dim)', text: 'Come malloc, ma la memoria parte tutta a zero.', example: 'int *v = calloc(n, sizeof(int));' },
  realloc: { signature: 'void *realloc(void *p, size_t byte)', text: 'Cambia la dimensione di un blocco di memoria (può spostarlo).' },
  free: { signature: 'void free(void *p)', text: 'Restituisce la memoria presa con malloc/calloc/realloc.' },
  exit: { signature: 'void exit(int codice)', text: 'Termina subito il programma. 0 (EXIT_SUCCESS) = tutto ok.' },
  atoi: { signature: 'int atoi(const char *s)', text: 'Converte un testo in numero intero: "42" → 42.' },
  atof: { signature: 'double atof(const char *s)', text: 'Converte un testo in numero con la virgola: "3.5" → 3.5.' },
  strtol: { signature: 'long strtol(const char *s, char **fine, int base)', text: 'Converte un testo in long, con controllo degli errori.' },
  rand: { signature: 'int rand(void)', text: 'Un numero (pseudo)casuale tra 0 e RAND_MAX. Per un numero da 1 a N: rand() % N + 1. Chiama srand una volta all\'inizio.', example: 'int dado = rand() % 6 + 1;' },
  srand: { signature: 'void srand(unsigned seme)', text: 'Inizializza i numeri casuali. Di solito una volta sola, all\'inizio del main.', example: 'srand(time(NULL));' },
  abs: { signature: 'int abs(int x)', text: 'Valore assoluto di un intero (per i double usa fabs).' },
  qsort: { signature: 'void qsort(void *v, size_t n, size_t dim, int (*confronta)(const void *, const void *))', text: 'Ordina un array usando una funzione di confronto scritta da te.' },
  system: { signature: 'int system(const char *comando)', text: 'Esegue un comando del sistema, es. system("cls") per pulire lo schermo su Windows ("clear" su Linux/macOS).' },
  // string.h
  strlen: { signature: 'size_t strlen(const char *s)', text: 'Quanti caratteri ha la stringa (senza contare il \\0 finale).', example: 'int n = strlen(nome);' },
  strcpy: { signature: 'char *strcpy(char *dest, const char *src)', text: 'Copia src dentro dest (le stringhe non si copiano con =). dest deve essere abbastanza grande.', example: 'strcpy(nome, "Anna");' },
  strncpy: { signature: 'char *strncpy(char *dest, const char *src, size_t n)', text: 'Copia al massimo n caratteri. Attenzione: se src è lunga, non mette il \\0.' },
  strcat: { signature: 'char *strcat(char *dest, const char *src)', text: 'Attacca src in fondo a dest.', example: 'strcat(saluto, nome);' },
  strncat: { signature: 'char *strncat(char *dest, const char *src, size_t n)', text: 'Attacca al massimo n caratteri di src in fondo a dest.' },
  strcmp: { signature: 'int strcmp(const char *a, const char *b)', text: 'Confronta due stringhe: 0 se sono uguali, <0 se a viene prima, >0 se viene dopo. Le stringhe non si confrontano con ==.', example: 'if (strcmp(risposta, "si") == 0) { ... }' },
  strncmp: { signature: 'int strncmp(const char *a, const char *b, size_t n)', text: 'Come strcmp, ma confronta solo i primi n caratteri.' },
  strchr: { signature: 'char *strchr(const char *s, int c)', text: 'Cerca un carattere nella stringa: restituisce dove l\'ha trovato o NULL.' },
  strstr: { signature: 'char *strstr(const char *s, const char *cerca)', text: 'Cerca un pezzo di testo nella stringa: restituisce dove l\'ha trovato o NULL.' },
  strtok: { signature: 'char *strtok(char *s, const char *separatori)', text: 'Divide una stringa in pezzi. La prima volta passi la stringa, poi NULL.' },
  memset: { signature: 'void *memset(void *p, int valore, size_t byte)', text: 'Riempie un blocco di memoria con lo stesso byte, es. per azzerare un array.', example: 'memset(v, 0, sizeof v);' },
  memcpy: { signature: 'void *memcpy(void *dest, const void *src, size_t byte)', text: 'Copia byte da un blocco di memoria a un altro.' },
  // math.h
  sqrt: { signature: 'double sqrt(double x)', text: 'Radice quadrata.', example: 'double r = sqrt(16.0); // 4.0' },
  pow: { signature: 'double pow(double base, double esponente)', text: 'Potenza: pow(2, 3) = 8. In C ^ non è la potenza!' },
  fabs: { signature: 'double fabs(double x)', text: 'Valore assoluto di un numero con la virgola.' },
  floor: { signature: 'double floor(double x)', text: 'Arrotonda per difetto: floor(2.7) = 2.0.' },
  ceil: { signature: 'double ceil(double x)', text: 'Arrotonda per eccesso: ceil(2.1) = 3.0.' },
  round: { signature: 'double round(double x)', text: 'Arrotonda all\'intero più vicino: round(2.5) = 3.0.' },
  sin: { signature: 'double sin(double x)', text: 'Seno di x (x in radianti, non in gradi).' },
  cos: { signature: 'double cos(double x)', text: 'Coseno di x (x in radianti, non in gradi).' },
  tan: { signature: 'double tan(double x)', text: 'Tangente di x (x in radianti).' },
  log: { signature: 'double log(double x)', text: 'Logaritmo naturale (base e). Per la base 10 usa log10.' },
  exp: { signature: 'double exp(double x)', text: 'e elevato alla x.' },
  fmod: { signature: 'double fmod(double a, double b)', text: 'Resto della divisione tra numeri con la virgola (% funziona solo con gli interi).' },
  // ctype.h
  isalpha: { signature: 'int isalpha(int c)', text: 'Vero se c è una lettera.' },
  isdigit: { signature: 'int isdigit(int c)', text: "Vero se c è una cifra da '0' a '9'." },
  isalnum: { signature: 'int isalnum(int c)', text: 'Vero se c è una lettera o una cifra.' },
  isspace: { signature: 'int isspace(int c)', text: 'Vero se c è uno spazio, un tab o un a capo.' },
  isupper: { signature: 'int isupper(int c)', text: 'Vero se c è una lettera maiuscola.' },
  islower: { signature: 'int islower(int c)', text: 'Vero se c è una lettera minuscola.' },
  toupper: { signature: 'int toupper(int c)', text: "Restituisce la versione maiuscola: toupper('a') = 'A'." },
  tolower: { signature: 'int tolower(int c)', text: "Restituisce la versione minuscola: tolower('A') = 'a'." },
  // time.h
  time: { signature: 'time_t time(time_t *t)', text: 'I secondi passati dal 1° gennaio 1970. time(NULL) si usa spesso con srand.' },
  clock: { signature: 'clock_t clock(void)', text: 'Tempo di CPU usato dal programma. Dividi per CLOCKS_PER_SEC per avere i secondi.' },
  // windows.h
  Sleep: { signature: 'void Sleep(DWORD millisecondi)', text: 'Mette in pausa il programma. Su Windows, in millisecondi: Sleep(1000) = 1 secondo. Si trova in <windows.h>.', example: 'Sleep(500);' },
  Beep: { signature: 'BOOL Beep(DWORD frequenza, DWORD durata)', text: 'Fa un suono: frequenza in Hz, durata in millisecondi.', example: 'Beep(440, 300);' },
  GetStdHandle: { signature: 'HANDLE GetStdHandle(DWORD quale)', text: 'Il "manico" della console, da passare alle altre funzioni della console.', example: 'HANDLE h = GetStdHandle(STD_OUTPUT_HANDLE);' },
  SetConsoleTextAttribute: { signature: 'BOOL SetConsoleTextAttribute(HANDLE h, WORD colore)', text: 'Cambia il colore del testo nella console. Colori da 0 a 15 (es. 10 verde, 12 rosso, 14 giallo, 7 normale).', example: 'SetConsoleTextAttribute(h, 10);' },
  SetConsoleCursorPosition: { signature: 'BOOL SetConsoleCursorPosition(HANDLE h, COORD pos)', text: 'Sposta il cursore della console nella colonna X e riga Y.', example: 'SetConsoleCursorPosition(h, (COORD){ 10, 5 });' },
  SetConsoleOutputCP: { signature: 'BOOL SetConsoleOutputCP(UINT codepage)', text: 'Sceglie la codifica della console. Con CP_UTF8 si vedono bene accenti ed emoji.', example: 'SetConsoleOutputCP(CP_UTF8);' },
  GetTickCount: { signature: 'DWORD GetTickCount(void)', text: 'Millisecondi passati dall\'accensione del computer: utile per misurare il tempo.' },
  GetAsyncKeyState: { signature: 'SHORT GetAsyncKeyState(int tasto)', text: 'Dice se un tasto è premuto in questo momento (es. VK_UP). Utile per i giochi in console.', example: 'if (GetAsyncKeyState(VK_LEFT) & 0x8000) { ... }' },
  MessageBox: { signature: 'int MessageBox(HWND finestra, const char *testo, const char *titolo, UINT tipo)', text: 'Mostra una finestrella di Windows con un messaggio.', example: 'MessageBox(NULL, "Ciao!", "Titolo", MB_OK);' },
  // conio.h
  getch: { signature: 'int getch(void)', text: 'Legge un tasto senza aspettare l\'Invio e senza mostrarlo. Solo Windows, in <conio.h>.', example: 'char tasto = getch();' },
  _getch: { signature: 'int _getch(void)', text: 'Legge un tasto senza aspettare l\'Invio e senza mostrarlo. Solo Windows, in <conio.h>.' },
  getche: { signature: 'int getche(void)', text: 'Come getch, ma mostra il tasto premuto. Solo Windows, in <conio.h>.' },
  kbhit: { signature: 'int kbhit(void)', text: 'Vero se è stato premuto un tasto (senza fermare il programma). Solo Windows, in <conio.h>.' },
  _kbhit: { signature: 'int _kbhit(void)', text: 'Vero se è stato premuto un tasto (senza fermare il programma). Solo Windows, in <conio.h>.' },
  // unistd.h
  sleep: { signature: 'unsigned sleep(unsigned secondi)', text: 'Mette in pausa il programma, in secondi. Si trova in <unistd.h>. Su Windows c\'è anche Sleep (con la S maiuscola, in millisecondi).' },
  usleep: { signature: 'int usleep(useconds_t microsecondi)', text: 'Pausa in microsecondi (1 secondo = 1000000). In <unistd.h>.' }
};

// ------------------------------------------------------------------ segnaposto di printf/scanf

export type FormatMode = 'printf' | 'scanf';

export const PRINTF_FAMILY = new Set(['printf', 'fprintf', 'sprintf', 'snprintf', 'dprintf', 'printf_s', 'fprintf_s', 'sprintf_s']);
export const SCANF_FAMILY = new Set(['scanf', 'fscanf', 'sscanf', 'scanf_s', 'fscanf_s', 'sscanf_s']);

/** Un segnaposto dentro una stringa: posizione (relativa al testo) e testo. */
export interface FormatSpec {
  start: number;
  end: number;
  text: string;
}

const SPEC_RE = /%(?:%|[-+ #0]*(?:\*|\d+)?(?:\.(?:\*|\d+))?(?:hh|h|ll|l|L|z|j|t)?(?:\[\^?\]?[^\]]*\]|[diouxXeEfFgGaAcspn]))/g;

export function findFormatSpecs(text: string): FormatSpec[] {
  const out: FormatSpec[] = [];
  let m: RegExpExecArray | null;
  SPEC_RE.lastIndex = 0;
  while ((m = SPEC_RE.exec(text)) !== null) {
    out.push({ start: m.index, end: m.index + m[0].length, text: m[0] });
  }
  return out;
}

const CONV: Record<string, { what: string; type: string }> = {
  d: { what: 'un numero intero', type: 'int' },
  i: { what: 'un numero intero', type: 'int' },
  u: { what: 'un intero senza segno (mai negativo)', type: 'unsigned int' },
  o: { what: 'un intero in base 8 (ottale)', type: 'unsigned int' },
  x: { what: 'un intero in esadecimale, lettere minuscole (ff)', type: 'unsigned int' },
  X: { what: 'un intero in esadecimale, lettere maiuscole (FF)', type: 'unsigned int' },
  f: { what: 'un numero con la virgola', type: 'double' },
  F: { what: 'un numero con la virgola', type: 'double' },
  e: { what: 'un numero in notazione scientifica (1.5e+03)', type: 'double' },
  E: { what: 'un numero in notazione scientifica (1.5E+03)', type: 'double' },
  g: { what: 'un numero con la virgola, nella forma più corta tra %f e %e', type: 'double' },
  G: { what: 'un numero con la virgola, nella forma più corta tra %F e %E', type: 'double' },
  a: { what: 'un numero con la virgola in esadecimale', type: 'double' },
  A: { what: 'un numero con la virgola in esadecimale', type: 'double' },
  c: { what: 'un carattere', type: 'char' },
  s: { what: 'un testo (stringa)', type: 'char *' },
  p: { what: 'un indirizzo di memoria (puntatore)', type: 'void *' },
  n: { what: 'niente: salva quanti caratteri sono stati scritti finora', type: 'int *' }
};

const LENGTH_TYPE: Record<string, Record<string, string>> = {
  hh: { int: 'signed char', 'unsigned int': 'unsigned char' },
  h: { int: 'short', 'unsigned int': 'unsigned short' },
  l: { int: 'long', 'unsigned int': 'unsigned long', double: 'double', char: 'wint_t', 'char *': 'wchar_t *' },
  ll: { int: 'long long', 'unsigned int': 'unsigned long long' },
  L: { double: 'long double' },
  z: { int: 'size_t', 'unsigned int': 'size_t' },
  j: { int: 'intmax_t', 'unsigned int': 'uintmax_t' },
  t: { int: 'ptrdiff_t', 'unsigned int': 'ptrdiff_t' }
};

/** Spiega un segnaposto, es. "%.2f" in printf o "%lf" in scanf. Restituisce Markdown. */
export function explainFormat(spec: string, mode: FormatMode): string | undefined {
  if (spec === '%%') { return '`%%` stampa il simbolo **%**.'; }
  const m = /^%([-+ #0]*)(\*|\d+)?(?:\.(\*|\d+))?(hh|h|ll|l|L|z|j|t)?(\[.*\]|[a-zA-Z])$/.exec(spec);
  if (!m) { return undefined; }
  const [, flags, width, precision, length, conv] = m;
  const lines: string[] = [];

  if (conv.startsWith('[')) {
    if (mode !== 'scanf') { return undefined; }
    const neg = conv.startsWith('[^');
    const set = conv.slice(neg ? 2 : 1, -1);
    const shown = set.replace(/\\n/g, '↵').replace(/\n/g, '↵');
    lines.push(`\`${spec}\` legge un testo fatto ${neg ? `di tutti i caratteri **tranne** \`${shown}\`` : `solo dei caratteri \`${shown}\``}.`);
    if (neg && /\\n|\n/.test(set)) { lines.push('Così si legge una riga intera, spazi compresi. Va in un array di char, senza &.'); }
    if (width) { lines.push(`Al massimo **${width}** caratteri (lascia spazio per il \\0).`); }
    return lines.join('\n\n');
  }

  const base = CONV[conv];
  if (!base) { return undefined; }
  let type = base.type;
  if (length) {
    const mapped = LENGTH_TYPE[length]?.[base.type];
    if (mapped) { type = mapped; }
  }

  if (mode === 'printf') {
    let what = base.what;
    if (conv === 'f' || conv === 'F' || conv === 'e' || conv === 'E') {
      what += precision !== undefined ? ` con **${precision === '*' ? 'tanti' : precision}** ${precision === '1' ? 'cifra' : 'cifre'} dopo la virgola` : ' (6 cifre dopo la virgola, se non dici quante)';
    } else if (conv === 's' && precision !== undefined) {
      what += `, ma al massimo **${precision}** caratteri`;
    } else if (precision !== undefined && 'diouxX'.includes(conv)) {
      what += `, con almeno **${precision}** cifre`;
    }
    lines.push(`\`${spec}\` stampa ${what}.`);
    if (conv !== 'n') { lines.push(`Vuole un valore di tipo \`${type === 'double' && !length ? 'double (va bene anche un float)' : type}\`.`); }
    if (width) {
      const side = flags.includes('-') ? 'allineato a sinistra' : 'allineato a destra';
      const fill = flags.includes('0') && !flags.includes('-') ? ', riempiendo con degli 0' : '';
      lines.push(`Occupa almeno **${width === '*' ? 'n (dato come argomento)' : width}** spazi, ${side}${fill}.`);
    }
    if (flags.includes('+')) { lines.push('Il `+` mostra sempre il segno, anche per i positivi.'); }
    if (conv === 'c') { lines.push("Passa un char, es. `'a'` (apici singoli)."); }
    if (conv === 's') { lines.push('Passa il nome dell\'array di char, senza &.'); }
  } else {
    let what = base.what;
    if (conv === 'f' || conv === 'e' || conv === 'g' || conv === 'F' || conv === 'E' || conv === 'G') {
      what = length === 'l' ? 'un numero con la virgola in una variabile **double**' : length === 'L' ? 'un numero con la virgola in un long double' : 'un numero con la virgola in una variabile **float** (per un double usa %lf)';
    }
    if (conv === 's') { what = 'una parola: si ferma al primo spazio (per una riga intera usa fgets oppure %[^\\n])'; }
    if (conv === 'c') { what = "un carattere, anche uno spazio o l'Invio rimasto da prima (metti uno spazio prima: \" %c\")"; }
    lines.push(`\`${spec}\` legge ${what}.`);
    if (conv === 's' || conv.startsWith('[')) {
      lines.push('Va in un array di char, **senza &**.');
    } else if (conv !== 'n') {
      lines.push(`Va in una variabile di tipo \`${type}\`: passala con la **&** davanti (es. \`&x\`).`);
    }
    if (width) { lines.push(`Legge al massimo **${width}** caratteri${conv === 's' ? ' (lascia spazio per il \\0)' : ''}.`); }
  }
  return lines.join('\n\n');
}

// ------------------------------------------------------------------ sequenze di escape

export const ESCAPES: Record<string, string> = {
  n: 'va a capo',
  t: 'una tabulazione (salta alla colonna successiva, utile per allineare)',
  '\\': 'la barra rovesciata \\',
  '"': 'le virgolette "',
  "'": "l'apice '",
  '0': 'il carattere di fine stringa (\\0)',
  r: 'torna all\'inizio della riga (senza andare a capo)',
  a: 'un beep',
  b: 'cancella il carattere prima (backspace)',
  '?': 'il punto di domanda ?'
};

/** Le sequenze \n, \t... dentro il testo di una stringa. */
export function findEscapes(text: string): { start: number; end: number; char: string }[] {
  const out: { start: number; end: number; char: string }[] = [];
  for (let i = 0; i < text.length - 1; i++) {
    if (text[i] === '\\') {
      const c = text[i + 1];
      if (ESCAPES[c]) { out.push({ start: i, end: i + 2, char: c }); }
      i++;
    }
  }
  return out;
}

// ------------------------------------------------------------------ stringhe nel sorgente

export interface StringLiteral {
  /** offset della " di apertura */
  start: number;
  /** offset subito dopo la " di chiusura */
  end: number;
}

/** Tutte le stringhe "..." del sorgente (non quelle nei commenti). */
export function findStringLiterals(src: string): StringLiteral[] {
  const out: StringLiteral[] = [];
  const n = src.length;
  let i = 0;
  while (i < n) {
    const c = src[i];
    const next = src[i + 1];
    if (c === '/' && next === '/') {
      while (i < n && src[i] !== '\n') { i++; }
      continue;
    }
    if (c === '/' && next === '*') {
      const close = src.indexOf('*/', i + 2);
      i = close < 0 ? n : close + 2;
      continue;
    }
    if (c === '"' || c === '\'') {
      const start = i;
      i++;
      while (i < n && src[i] !== c && src[i] !== '\n') {
        if (src[i] === '\\') { i++; }
        i++;
      }
      if (i < n && src[i] === c) { i++; }
      if (c === '"') { out.push({ start, end: i }); }
      continue;
    }
    if (c === '#' && /^#[ \t]*include[ \t]*</.test(src.slice(i, i + 40))) {
      while (i < n && src[i] !== '\n') { i++; }
      continue;
    }
    i++;
  }
  return out;
}

/**
 * La funzione a cui viene passata la stringa che inizia in `stringStart`
 * (es. "printf" per printf("...", x)). Usa il codice mascherato.
 */
export function callNameBefore(masked: string, stringStart: number): string | undefined {
  let depth = 0;
  for (let i = stringStart - 1; i >= 0; i--) {
    const c = masked[i];
    if (c === ')') { depth++; } else if (c === '(') {
      if (depth === 0) {
        const m = /([A-Za-z_]\w*)\s*$/.exec(masked.slice(Math.max(0, i - 60), i));
        return m?.[1];
      }
      depth--;
    } else if (c === ';' || c === '{' || c === '}') {
      return undefined;
    }
  }
  return undefined;
}
