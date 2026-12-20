import { splitLines } from '../utils/javaHelpers';
import { makeDefect } from './rules';
import type { CleanedCode, Defect } from './types';

/**
 * Splits Java source code into lines, strips comments, and empties string/char
 * contents while keeping line numbers identical (1-to-1 with rawLines).
 *
 * Emptying strings to "" and chars to '' means downstream regex checkers never
 * get fooled by keywords, braces, or variable names inside quotes or comments,
 * while still knowing where a String or char literal appeared.
 */
export function cleanCode(code: string): CleanedCode {
  const rawLines = splitLines(code);
  const cleanLines: string[] = [];
  const commentLines = new Set<number>();
  const lexicalIssues: Defect[] = [];

  let inBlockComment = false;
  let blockCommentStartLine = 0;

  for (let idx = 0; idx < rawLines.length; idx++) {
    const lineNum = idx + 1;
    const raw = rawLines[idx];
    let out = '';
    let i = 0;

    if (inBlockComment) {
      commentLines.add(lineNum);
    }

    while (i < raw.length) {
      const ch = raw[i];
      const next = raw[i + 1];

      // Inside a multi-line /* ... */ block comment
      if (inBlockComment) {
        if (ch === '*' && next === '/') {
          inBlockComment = false;
          i += 2;
        } else {
          i++;
        }
        continue;
      }

      // Single-line // comment: ignore the rest of this line
      if (ch === '/' && next === '/') {
        commentLines.add(lineNum);
        break;
      }

      // Start of a /* ... */ block comment
      if (ch === '/' && next === '*') {
        inBlockComment = true;
        blockCommentStartLine = lineNum;
        commentLines.add(lineNum);
        i += 2;
        continue;
      }

      // String literal "..."
      if (ch === '"') {
        const end = findClosingQuote(raw, i, '"');
        if (end === -1) {
          lexicalIssues.push(
            makeDefect(
              'SYN03',
              lineNum,
              'Unclosed string literal.',
              rawLines,
              'Add the missing closing double quote (") on this line.',
            ),
          );
          out += '""';
          break;
        }
        out += '""';
        i = end + 1;
        continue;
      }

      // Char literal '.'
      if (ch === "'") {
        const end = findClosingQuote(raw, i, "'");
        if (end === -1) {
          lexicalIssues.push(
            makeDefect(
              'SYN03',
              lineNum,
              'Unclosed character literal.',
              rawLines,
              "Add the missing closing single quote (') on this line.",
            ),
          );
          out += "''";
          break;
        }
        out += "''";
        i = end + 1;
        continue;
      }

      out += ch;
      i++;
    }

    cleanLines.push(out);
  }

  // Report unterminated block comment at end of file
  if (inBlockComment) {
    lexicalIssues.push(
      makeDefect(
        'SYN03',
        blockCommentStartLine,
        'Unterminated block comment starting here.',
        rawLines,
        'Close the block comment with "*/".',
      ),
    );
  }

  return { rawLines, cleanLines, commentLines, lexicalIssues };
}

/**
 * Finds the matching closing quote starting at openIndex, respecting backslash escapes.
 * Returns -1 if no closing quote exists on the same line.
 */
function findClosingQuote(line: string, openIndex: number, quote: string): number {
  let i = openIndex + 1;
  while (i < line.length) {
    if (line[i] === '\\') {
      i += 2;
      continue;
    }
    if (line[i] === quote) {
      return i;
    }
    i++;
  }
  return -1;
}
