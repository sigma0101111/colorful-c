import { codeOnly, findFunctions, findTypedefNames, findVariables, maskCode } from './cparser';

interface HeaderInfo {
  /** funzioni: contano solo se usate come chiamata, es. printf( */
  functions: string[];
  /** tipi e costanti: contano come parola */
  words: string[];
}

export const HEADERS: Record<string, HeaderInfo> = {
  'stdio.h': {
    functions: ['printf', 'scanf', 'puts', 'gets', 'fgets', 'getchar', 'putchar', 'fprintf', 'fscanf', 'sprintf',
      'snprintf', 'sscanf', 'fopen', 'fclose', 'fread', 'fwrite', 'fseek', 'ftell', 'rewind', 'perror',
      'fflush', 'remove', 'rename', 'fputs', 'fgetc', 'fputc', 'feof', 'getc', 'putc', 'ungetc', 'setbuf'],
    words: ['FILE', 'EOF', 'stdin', 'stdout', 'stderr', 'SEEK_SET', 'SEEK_CUR', 'SEEK_END']
  },
  'stdlib.h': {
    functions: ['malloc', 'calloc', 'realloc', 'free', 'exit', 'atoi', 'atof', 'atol', 'strtol', 'strtoul',
      'strtod', 'rand', 'srand', 'abs', 'labs', 'qsort', 'bsearch', 'system', 'getenv', 'div', 'abort'],
    words: ['EXIT_SUCCESS', 'EXIT_FAILURE', 'RAND_MAX']
  },
  'string.h': {
    functions: ['strlen', 'strcpy', 'strncpy', 'strcat', 'strncat', 'strcmp', 'strncmp', 'strchr', 'strrchr',
      'strstr', 'strtok', 'memset', 'memcpy', 'memmove', 'memcmp', 'strdup', 'strspn', 'strcspn', 'strpbrk'],
    words: []
  },
  'math.h': {
    functions: ['sqrt', 'pow', 'fabs', 'sin', 'cos', 'tan', 'asin', 'acos', 'atan', 'atan2', 'exp', 'log',
      'log10', 'log2', 'floor', 'ceil', 'round', 'fmod', 'trunc', 'cbrt', 'hypot', 'sqrtf', 'powf', 'fmin', 'fmax'],
    words: ['M_PI', 'M_E', 'INFINITY', 'NAN', 'HUGE_VAL']
  },
  'ctype.h': {
    functions: ['isalpha', 'isdigit', 'isalnum', 'isspace', 'isupper', 'islower', 'ispunct', 'toupper', 'tolower',
      'isxdigit', 'isprint', 'iscntrl'],
    words: []
  },
  'stdbool.h': {
    functions: [],
    words: ['bool', 'true', 'false']
  },
  'time.h': {
    functions: ['time', 'clock', 'difftime', 'localtime', 'gmtime', 'strftime', 'mktime', 'ctime'],
    words: ['CLOCKS_PER_SEC', 'time_t', 'clock_t']
  },
  'limits.h': {
    functions: [],
    words: ['INT_MAX', 'INT_MIN', 'CHAR_MAX', 'CHAR_MIN', 'UINT_MAX', 'LONG_MAX', 'LONG_MIN', 'SHRT_MAX', 'LLONG_MAX', 'LLONG_MIN']
  },
  'stdint.h': {
    functions: [],
    words: ['int8_t', 'uint8_t', 'int16_t', 'uint16_t', 'int32_t', 'uint32_t', 'int64_t', 'uint64_t', 'intptr_t', 'uintptr_t']
  },
  'float.h': {
    functions: [],
    words: ['FLT_MAX', 'FLT_MIN', 'DBL_MAX', 'DBL_MIN', 'FLT_EPSILON', 'DBL_EPSILON']
  },
  // Windows: console colorata, pause, tasti, finestre di messaggio...
  'windows.h': {
    functions: ['Sleep', 'Beep', 'GetStdHandle', 'SetConsoleTextAttribute', 'SetConsoleCursorPosition',
      'GetConsoleScreenBufferInfo', 'SetConsoleCursorInfo', 'GetConsoleCursorInfo', 'SetConsoleOutputCP', 'SetConsoleCP',
      'SetConsoleTitle', 'SetConsoleTitleA', 'SetConsoleTitleW', 'FillConsoleOutputCharacter', 'FillConsoleOutputCharacterA',
      'FillConsoleOutputAttribute', 'GetTickCount', 'GetTickCount64', 'GetAsyncKeyState', 'GetKeyState',
      'MessageBox', 'MessageBoxA', 'MessageBoxW', 'GetLocalTime', 'GetSystemTime', 'CreateThread', 'WaitForSingleObject',
      'CloseHandle', 'ExitProcess', 'GetLastError', 'CreateDirectory', 'CreateDirectoryA', 'GetCurrentDirectory',
      'GetCurrentDirectoryA', 'QueryPerformanceCounter', 'QueryPerformanceFrequency', 'ShellExecute', 'ShellExecuteA'],
    words: ['HANDLE', 'DWORD', 'HWND', 'COORD', 'SYSTEMTIME', 'LARGE_INTEGER', 'CONSOLE_SCREEN_BUFFER_INFO',
      'CONSOLE_CURSOR_INFO', 'STD_OUTPUT_HANDLE', 'STD_INPUT_HANDLE', 'STD_ERROR_HANDLE', 'INVALID_HANDLE_VALUE',
      'FOREGROUND_RED', 'FOREGROUND_GREEN', 'FOREGROUND_BLUE', 'FOREGROUND_INTENSITY',
      'BACKGROUND_RED', 'BACKGROUND_GREEN', 'BACKGROUND_BLUE', 'BACKGROUND_INTENSITY', 'CP_UTF8', 'INFINITE',
      'MB_OK', 'MB_OKCANCEL', 'MB_YESNO', 'MB_ICONINFORMATION', 'MB_ICONWARNING', 'MB_ICONERROR', 'MB_ICONQUESTION',
      'IDOK', 'IDYES', 'IDNO', 'IDCANCEL', 'VK_UP', 'VK_DOWN', 'VK_LEFT', 'VK_RIGHT', 'VK_ESCAPE', 'VK_SPACE',
      'VK_RETURN', 'VK_SHIFT', 'VK_CONTROL']
  },
  // Windows (MinGW): tasti premuti senza Invio
  'conio.h': {
    functions: ['getch', 'getche', 'kbhit', '_getch', '_getche', '_kbhit', 'putch', '_putch'],
    words: []
  },
  // POSIX (Linux, macOS, e anche MinGW): sleep in secondi
  'unistd.h': {
    functions: ['sleep', 'usleep', 'getpid', 'access', 'isatty'],
    words: []
  }
};

/** In quale header si trova una funzione o costante della libreria standard (o di Windows). */
export function headerFor(symbol: string): string | undefined {
  for (const [header, info] of Object.entries(HEADERS)) {
    if (info.functions.includes(symbol) || info.words.includes(symbol)) { return header; }
  }
  return undefined;
}

/**
 * Gli header gia' inclusi, normalizzati in minuscolo con le barre dritte:
 * su Windows <Windows.h> e <windows.h> sono lo stesso file.
 */
export function existingIncludes(src: string): Set<string> {
  const set = new Set<string>();
  const re = /^[ \t]*#[ \t]*include[ \t]*[<"]([^>"\n]+)[>"]/gm;
  let m: RegExpExecArray | null;
  while ((m = re.exec(src)) !== null) { set.add(normalizeHeader(m[1])); }
  return set;
}

export function normalizeHeader(h: string): string {
  return h.trim().replace(/\\/g, '/').toLowerCase();
}

/** Vero se il sorgente include gia' `header` (senza badare a maiuscole e virgolette). */
export function hasInclude(src: string, header: string): boolean {
  return existingIncludes(src).has(normalizeHeader(header));
}

export interface MissingInclude {
  header: string;
  symbols: string[];
}

/** Gli header standard che servono ma non sono inclusi. */
export function findMissingIncludes(src: string): MissingInclude[] {
  const masked = maskCode(src);
  const code = codeOnly(masked);
  const have = existingIncludes(src);
  // nomi definiti dall'utente: non vanno confusi con la libreria
  const own = new Set<string>([
    ...findFunctions(code).map((f) => f.name),
    ...findVariables(code).map((v) => v.name),
    ...findTypedefNames(code)
  ]);
  const defineRe = /^[ \t]*#[ \t]*define[ \t]+([A-Za-z_]\w*)/gm;
  let d: RegExpExecArray | null;
  while ((d = defineRe.exec(src)) !== null) { own.add(d[1]); }

  const result: MissingInclude[] = [];
  for (const [header, info] of Object.entries(HEADERS)) {
    if (have.has(header)) { continue; }
    const used: string[] = [];
    for (const fn of info.functions) {
      if (!own.has(fn) && new RegExp(`(?<![\\w.>])${fn}\\s*\\(`).test(code)) { used.push(fn); }
    }
    for (const w of info.words) {
      if (!own.has(w) && new RegExp(`(?<![\\w.>])${w}(?!\\w)`).test(code)) { used.push(w); }
    }
    if (used.length) { result.push({ header, symbols: used }); }
  }
  return result;
}

/**
 * Dove inserire nuovi #include: dopo l'ultimo #include esistente,
 * altrimenti dopo il commento iniziale del file. Restituisce il numero di riga.
 */
export function includeInsertLine(src: string): number {
  const lines = src.split(/\r?\n/);
  let lastInclude = -1;
  for (let i = 0; i < lines.length; i++) {
    if (/^[ \t]*#[ \t]*include\b/.test(lines[i])) { lastInclude = i; }
  }
  if (lastInclude >= 0) { return lastInclude + 1; }
  let i = 0;
  let inBlock = false;
  for (; i < lines.length; i++) {
    const t = lines[i].trim();
    if (inBlock) {
      if (t.includes('*/')) { inBlock = false; }
      continue;
    }
    if (t.startsWith('/*')) {
      if (!t.includes('*/')) { inBlock = true; }
      continue;
    }
    if (t.startsWith('//')) { continue; }
    break;
  }
  return i;
}
