import { codeOnly, findFunctions, findVariables, FunctionInfo, groupVariables, maskCode, VariableGroup } from './cparser';

export interface FileStats {
  functions: FunctionInfo[];
  variables: VariableGroup[];
  lines: number;
  codeLines: number;
  commentLines: number;
  blankLines: number;
}

export function computeStats(src: string): FileStats {
  const masked = maskCode(src);
  const code = codeOnly(masked);
  const functions = findFunctions(code);
  const variables = groupVariables(masked, findVariables(code).filter((v) => v.kind !== 'campo'));
  const srcLines = src.split(/\r?\n/);
  const maskedLines = masked.split(/\r?\n/);
  let codeLines = 0;
  let commentLines = 0;
  let blankLines = 0;
  srcLines.forEach((line, i) => {
    if (line.trim() === '') { blankLines++; return; }
    if ((maskedLines[i] ?? '').trim() === '') {
      // non e' vuota ma senza codice: e' un commento (o una stringa su piu' righe)
      commentLines++;
    } else {
      codeLines++;
    }
  });
  if (src.endsWith('\n') && srcLines[srcLines.length - 1] === '') {
    blankLines--; // l'ultima riga vuota dopo l'a capo finale non conta
  }
  return {
    functions,
    variables,
    lines: srcLines.length - (src.endsWith('\n') ? 1 : 0),
    codeLines,
    commentLines,
    blankLines: Math.max(0, blankLines)
  };
}
