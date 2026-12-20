import { makeDefect } from '../core/rules';
import type { CleanedCode, Defect } from '../core/types';
import { countChar, findBlockEnd } from '../utils/javaHelpers';

// Configurable thresholds for code quality checks
export const DUPLICATE_BLOCK_MIN_LINES = 4;
export const MIN_COMMENT_RATIO = 0.1; // 10% of non-blank lines
export const MAX_NESTING_DEPTH = 3;
export const MAX_METHOD_LINES = 30;
export const MAX_METHOD_PARAMS = 5;

const ALLOWED_SINGLE_LETTER_NAMES = new Set(['i', 'j', 'k']);

/**
 * Checks code quality and maintainability defects: QUA01–QUA06.
 */
export function check(cleaned: CleanedCode): Defect[] {
  return [
    ...checkDuplicateBlocks(cleaned), // QUA01
    ...checkComments(cleaned), // QUA02
    ...checkNamingConventions(cleaned), // QUA03
    ...checkExcessiveNesting(cleaned), // QUA04
    ...checkLongMethodsAndParams(cleaned), // QUA05 & QUA06
  ];
}

/**
 * QUA01: Duplicate code blocks — flags sequences of 4+ consecutive non-blank
 * cleaned lines (excluding lone braces) that appear more than once.
 */
function checkDuplicateBlocks({ cleanLines, rawLines }: CleanedCode): Defect[] {
  const defects: Defect[] = [];
  const meaningful: Array<{ text: string; line: number }> = [];

  for (let i = 0; i < cleanLines.length; i++) {
    const trimmed = cleanLines[i].trim();
    if (!trimmed || trimmed === '{' || trimmed === '}' || trimmed.startsWith('import ') || trimmed.startsWith('package ')) {
      continue;
    }
    meaningful.push({ text: trimmed, line: i + 1 });
  }

  const seen = new Map<string, number>();
  const flaggedLines = new Set<number>();

  for (let i = 0; i <= meaningful.length - DUPLICATE_BLOCK_MIN_LINES; i++) {
    const slice = meaningful.slice(i, i + DUPLICATE_BLOCK_MIN_LINES);
    const key = slice.map((item) => item.text).join('\n');
    const firstLine = slice[0].line;

    if (seen.has(key)) {
      // Avoid flagging every sliding window inside the same duplicated block
      if (!flaggedLines.has(firstLine - 1) && !flaggedLines.has(firstLine)) {
        const origLine = seen.get(key)!;
        defects.push(
          makeDefect(
            'QUA01',
            firstLine,
            `Duplicate block of ${DUPLICATE_BLOCK_MIN_LINES}+ lines (matches code starting at line ${origLine}).`,
            rawLines,
            'Extract the repeated logic into a shared helper method.',
          ),
        );
      }
      flaggedLines.add(firstLine);
    } else {
      seen.set(key, firstLine);
    }
  }

  return defects;
}

/**
 * QUA02: Missing or insufficient comments and documentation:
 * - Public class or public method without a preceding comment/Javadoc
 * - Overall comment ratio below MIN_COMMENT_RATIO
 */
function checkComments({ cleanLines, rawLines, commentLines }: CleanedCode): Defect[] {
  const defects: Defect[] = [];

  let nonBlankCount = 0;
  for (const line of rawLines) {
    if (line.trim()) nonBlankCount++;
  }

  if (nonBlankCount >= 10 && commentLines.size / nonBlankCount < MIN_COMMENT_RATIO) {
    const pct = Math.round((commentLines.size / nonBlankCount) * 100);
    defects.push(
      makeDefect(
        'QUA02',
        1,
        `Low comment ratio (${pct}%, minimum recommended is ${Math.round(MIN_COMMENT_RATIO * 100)}%).`,
        rawLines,
        'Add Javadoc comments to public APIs and brief comments explaining non-obvious logic.',
      ),
    );
  }

  for (let i = 0; i < cleanLines.length; i++) {
    const trimmed = cleanLines[i].trim();
    const lineNum = i + 1;

    const isPublicClass = /^public\s+(?:final\s+|abstract\s+)?class\s+\w+/.test(trimmed);
    const isPublicMethod =
      /^public\s+(?:static\s+|final\s+|abstract\s+|synchronized\s+)*[\w<>\[\]]+\s+[A-Za-z_]\w*\s*\([^)]*\)\s*(?:throws\s+[\w,\s]+)?\{?$/.test(
        trimmed,
      ) && !isPublicClass;

    if (isPublicClass || isPublicMethod) {
      if (!hasPrecedingComment(rawLines, commentLines, i)) {
        defects.push(
          makeDefect(
            'QUA02',
            lineNum,
            `Public ${isPublicClass ? 'class' : 'method'} is missing a preceding comment or Javadoc.`,
            rawLines,
            'Add a Javadoc comment (/** ... */) directly above this declaration.',
          ),
        );
      }
    }
  }

  return defects;
}

/**
 * QUA03: Poor naming conventions:
 * - Class names must be PascalCase
 * - Method and variable names must be camelCase
 * - static final constants must be UPPER_SNAKE_CASE
 * - Single-letter variable names are flagged except i, j, k
 */
function checkNamingConventions({ cleanLines, rawLines }: CleanedCode): Defect[] {
  const defects: Defect[] = [];
  let className = '';

  for (let i = 0; i < cleanLines.length; i++) {
    const trimmed = cleanLines[i].trim();
    const lineNum = i + 1;
    if (!trimmed || trimmed.startsWith('package ') || trimmed.startsWith('import ')) continue;

    // 1. Class name must be PascalCase
    const classMatch = trimmed.match(/\b(?:class|enum|interface)\s+([A-Za-z_]\w*)/);
    if (classMatch) {
      className = classMatch[1];
      if (!/^[A-Z][a-zA-Z0-9]*$/.test(className)) {
        defects.push(
          makeDefect(
            'QUA03',
            lineNum,
            `Class name '${className}' should follow PascalCase.`,
            rawLines,
            `Rename '${className}' to start with an uppercase letter with no underscores.`,
          ),
        );
      }
      continue;
    }

    // 2. static final constant must be UPPER_SNAKE_CASE
    const constMatch = trimmed.match(
      /\bstatic\s+final\s+[A-Za-z_][\w<>\[\]]*\s+([A-Za-z_]\w*)\s*=/,
    );
    if (constMatch) {
      const name = constMatch[1];
      if (!/^[A-Z][A-Z0-9_]*$/.test(name)) {
        defects.push(
          makeDefect(
            'QUA03',
            lineNum,
            `Constant '${name}' should follow UPPER_SNAKE_CASE.`,
            rawLines,
            `Rename '${name}' to uppercase letters separated by underscores.`,
          ),
        );
      }
      continue;
    }

    // 3. Method name must be camelCase
    const methodMatch = trimmed.match(
      /^(?:(?:public|private|protected|static|final|abstract|synchronized)\s+)+[\w<>\[\]]+\s+([A-Za-z_]\w*)\s*\(/,
    );
    if (methodMatch) {
      const name = methodMatch[1];
      if (name !== className && !/^[a-z][a-zA-Z0-9]*$/.test(name)) {
        defects.push(
          makeDefect(
            'QUA03',
            lineNum,
            `Method name '${name}' should follow camelCase.`,
            rawLines,
            `Rename '${name}' to start with a lowercase letter with no underscores.`,
          ),
        );
      }
      continue;
    }

    // 4. Local/field variable name must be camelCase and not a single letter (except i, j, k)
    const varMatch = trimmed.match(
      /^(?:(?:public|private|protected|static|final)\s+)*(?:int|double|float|long|short|byte|char|boolean|String)\s+([A-Za-z_]\w*)\s*[=;]/,
    );
    if (varMatch) {
      const name = varMatch[1];
      if (name.length === 1 && !ALLOWED_SINGLE_LETTER_NAMES.has(name)) {
        defects.push(
          makeDefect(
            'QUA03',
            lineNum,
            `Single-letter variable name '${name}' is unclear (only i, j, k are allowed).`,
            rawLines,
            `Rename '${name}' to a descriptive camelCase name.`,
          ),
        );
      } else if (name.length > 1 && !/^[a-z][a-zA-Z0-9]*$/.test(name)) {
        defects.push(
          makeDefect(
            'QUA03',
            lineNum,
            `Variable name '${name}' should follow camelCase.`,
            rawLines,
            `Rename '${name}' to start with a lowercase letter with no underscores.`,
          ),
        );
      }
    }
  }

  return defects;
}

/**
 * QUA04: Excessive nested conditions (if / else if / for / while / switch depth > MAX_NESTING_DEPTH).
 */
function checkExcessiveNesting({ cleanLines, rawLines }: CleanedCode): Defect[] {
  const defects: Defect[] = [];
  const blockStack: boolean[] = []; // true if this '{' belongs to a conditional/loop

  for (let i = 0; i < cleanLines.length; i++) {
    const line = cleanLines[i];
    const trimmed = line.trim();
    const isControl = /^(?:else\s+)?(?:if|for|while|switch)\b/.test(trimmed);

    for (const ch of line) {
      if (ch === '{') {
        blockStack.push(isControl);
        if (isControl) {
          const depth = blockStack.filter(Boolean).length;
          if (depth > MAX_NESTING_DEPTH) {
            defects.push(
              makeDefect(
                'QUA04',
                i + 1,
                `Nested condition depth is ${depth} (maximum allowed is ${MAX_NESTING_DEPTH}).`,
                rawLines,
                'Flatten the logic using guard clauses (early returns) or extract a helper method.',
              ),
            );
          }
        }
      } else if (ch === '}') {
        blockStack.pop();
      }
    }
  }

  return defects;
}

/**
 * QUA05 (function too long) and QUA06 (too many parameters).
 */
function checkLongMethodsAndParams({ cleanLines, rawLines }: CleanedCode): Defect[] {
  const defects: Defect[] = [];
  let depth = 0;
  let className = '';

  for (let i = 0; i < cleanLines.length; i++) {
    const trimmed = cleanLines[i].trim();
    const classMatch = trimmed.match(/\b(?:class|enum|record)\s+([A-Za-z_]\w*)/);
    if (classMatch) className = classMatch[1];

    if (depth === 1) {
      const mMatch = trimmed.match(
        /^(?:(?:public|private|protected|static|final|abstract|synchronized)\s+)*[\w<>\[\]]*\s*([A-Za-z_]\w*)\s*\(([^)]*)\)\s*(?:throws\s+[\w,\s]+)?\{?$/,
      );
      if (mMatch && !/^(?:if|for|while|switch|catch|class|interface|enum)\b/.test(trimmed)) {
        const name = mMatch[1];
        const paramsStr = mMatch[2].trim();

        // QUA06: too many parameters
        if (paramsStr.length > 0) {
          const paramCount = paramsStr.split(',').length;
          if (paramCount > MAX_METHOD_PARAMS) {
            defects.push(
              makeDefect(
                'QUA06',
                i + 1,
                `Method '${name}' has ${paramCount} parameters (maximum allowed is ${MAX_METHOD_PARAMS}).`,
                rawLines,
                'Group related parameters into a parameter object or split the method.',
              ),
            );
          }
        }

        // QUA05: method too long
        if (name !== className || trimmed.includes('{')) {
          const endLine = findBlockEnd(cleanLines, i);
          const length = endLine - i + 1;
          if (length > MAX_METHOD_LINES) {
            defects.push(
              makeDefect(
                'QUA05',
                i + 1,
                `Method '${name}' is ${length} lines long (maximum allowed is ${MAX_METHOD_LINES}).`,
                rawLines,
                'Split this method into smaller, single-responsibility helper methods.',
              ),
            );
          }
        }
      }
    }

    depth += countChar(cleanLines[i], '{') - countChar(cleanLines[i], '}');
  }

  return defects;
}

function hasPrecedingComment(rawLines: string[], commentLines: Set<number>, index: number): boolean {
  let j = index - 1;
  // Skip annotations directly above a class or method
  while (j >= 0 && (rawLines[j].trim() === '' || rawLines[j].trim().startsWith('@'))) {
    if (rawLines[j].trim() === '') return false;
    j--;
  }
  return j >= 0 && commentLines.has(j + 1);
}
