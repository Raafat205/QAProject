/**
 * Shared Java language constants and line/brace scanning helpers
 * used across the syntax, variable, logic, and quality checkers.
 */

export const JAVA_KEYWORDS = new Set([
  'abstract', 'assert', 'boolean', 'break', 'byte', 'case', 'catch', 'char',
  'class', 'const', 'continue', 'default', 'do', 'double', 'else', 'enum',
  'extends', 'final', 'finally', 'float', 'for', 'goto', 'if', 'implements',
  'import', 'instanceof', 'int', 'interface', 'long', 'native', 'new', 'package',
  'private', 'protected', 'public', 'return', 'short', 'static', 'strictfp',
  'super', 'switch', 'synchronized', 'this', 'throw', 'throws', 'transient',
  'try', 'void', 'volatile', 'while', 'true', 'false', 'null',
]);

/** Extends JAVA_KEYWORDS with contextual keywords treated as non-identifiers in variable checks. */
export const JAVA_IDENTIFIER_KEYWORDS = new Set([...JAVA_KEYWORDS, 'var', 'record']);

/** Normalizes CRLF/CR line endings to LF and splits into lines. */
export function splitLines(source: string): string[] {
  return source.replace(/\r\n?/g, '\n').split('\n');
}

/** Counts occurrences of a single character in a line. */
export function countChar(line: string, target: string): number {
  let count = 0;
  for (const ch of line) {
    if (ch === target) count++;
  }
  return count;
}

/** Returns the trimmed text of the next non-empty line starting at `start`, or ''. */
export function findNextNonEmptyLine(lines: string[], start: number): string {
  for (let i = start; i < lines.length; i++) {
    const trimmed = lines[i].trim();
    if (trimmed) return trimmed;
  }
  return '';
}

/**
 * Finds the 0-based index of the closing '}' matching the first '{' on or after `startLine`.
 * Falls back to the last line index if no closing brace is found.
 */
export function findBlockEnd(lines: string[], startLine: number): number {
  let depth = 0;
  let opened = false;
  for (let i = startLine; i < lines.length; i++) {
    const opens = countChar(lines[i], '{');
    const closes = countChar(lines[i], '}');
    if (opens > 0) opened = true;
    depth += opens - closes;
    if (opened && depth <= 0) return i;
  }
  return lines.length - 1;
}

/** Strips generic parameters and array brackets from a Java type name. */
export function baseType(rawType: string): string {
  return rawType.replace(/<.*>/, '').replace(/\[\]/g, '').trim();
}
