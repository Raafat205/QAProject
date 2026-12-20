import { makeDefect } from '../core/rules';
import type { CleanedCode, Defect } from '../core/types';
import { countChar, findBlockEnd, findNextNonEmptyLine } from '../utils/javaHelpers';

/**
 * Checks logic and programming defects: LOG01–LOG07.
 */
export function check(cleaned: CleanedCode): Defect[] {
  return [
    ...checkBadConditions(cleaned), // LOG01
    ...checkDeadCode(cleaned), // LOG02
    ...checkEmptyBranches(cleaned), // LOG03
    ...checkInfiniteLoops(cleaned), // LOG04
    ...checkMissingReturns(cleaned), // LOG05
    ...checkBadLoopConditions(cleaned), // LOG06
    ...checkDivisionByZero(cleaned), // LOG07
  ];
}

/**
 * LOG01: Incorrect conditional expressions:
 * - Single '=' assignment inside if(...) or while(...)
 * - Strings compared with '==' or '!=' instead of .equals()
 * - Constant condition like if (true) or if (false)
 * - Self-comparison like x == x or x != x
 */
function checkBadConditions({ cleanLines, rawLines }: CleanedCode): Defect[] {
  const defects: Defect[] = [];
  const stringVars = collectStringVars(cleanLines);

  for (let i = 0; i < cleanLines.length; i++) {
    const trimmed = cleanLines[i].trim();
    const lineNum = i + 1;

    const condMatch = trimmed.match(/^(?:else\s+)?(?:if|while)\s*\((.*)\)\s*\{?\s*;?\s*$/);
    if (!condMatch) continue;
    const cond = condMatch[1].trim();

    // 1. Assignment inside condition (single '=', ignoring '==', '!=', '<=', '>=')
    if (/(?<![=!<>])=(?!=)/.test(cond)) {
      defects.push(
        makeDefect(
          'LOG01',
          lineNum,
          'Assignment (=) used inside a conditional expression.',
          rawLines,
          'Use the equality operator (==) for comparisons instead of assignment (=).',
        ),
      );
      continue;
    }

    // 2. Constant boolean condition
    if (/^(?:true|false)$/.test(cond) && /^if\b|^else\s+if\b/.test(trimmed)) {
      defects.push(
        makeDefect(
          'LOG01',
          lineNum,
          `Constant condition 'if (${cond})' always evaluates the same way.`,
          rawLines,
          'Replace the constant literal with a meaningful boolean expression.',
        ),
      );
      continue;
    }

    // 3. String compared with == or !=
    const strCmpMatch = cond.match(/(\b[A-Za-z_]\w*\b|""|'')\s*(==|!=)\s*(\b[A-Za-z_]\w*\b|""|'')/);
    if (strCmpMatch) {
      const left = strCmpMatch[1];
      const op = strCmpMatch[2];
      const right = strCmpMatch[3];

      if (left === '""' || right === '""' || stringVars.has(left) || stringVars.has(right)) {
        defects.push(
          makeDefect(
            'LOG01',
            lineNum,
            `Strings compared with '${op}' checks reference identity, not content.`,
            rawLines,
            `Use .equals(...) instead of '${op}' to compare String contents.`,
          ),
        );
        continue;
      }

      // 4. Self-comparison (x == x or x != x)
      if (left === right && !/^\d+$/.test(left)) {
        defects.push(
          makeDefect(
            'LOG01',
            lineNum,
            `Self-comparison '${left} ${op} ${right}' is always ${op === '==' ? 'true' : 'false'}.`,
            rawLines,
            'Compare two distinct variables or values.',
          ),
        );
      }
    }
  }

  return defects;
}

/**
 * LOG02: Dead code — statement immediately after return, break, continue, or throw
 * at the same brace block level.
 */
function checkDeadCode({ cleanLines, rawLines }: CleanedCode): Defect[] {
  const defects: Defect[] = [];
  // Tracks whether the current block depth has already exited via return/break/continue/throw
  const exitedAtDepth = new Set<number>();
  let depth = 0;

  for (let i = 0; i < cleanLines.length; i++) {
    const line = cleanLines[i];
    const trimmed = line.trim();
    const lineNum = i + 1;

    if (!trimmed) continue;

    // Closing brace exits the current block; clear its dead-code flag
    if (trimmed.startsWith('}')) {
      exitedAtDepth.delete(depth);
      depth += countChar(line, '{') - countChar(line, '}');
      continue;
    }

    // A new switch case/default makes following statements reachable again
    if (/^(?:case\b|default\s*:)/.test(trimmed)) {
      exitedAtDepth.delete(depth);
      continue;
    }

    if (exitedAtDepth.has(depth)) {
      defects.push(
        makeDefect(
          'LOG02',
          lineNum,
          'Unreachable (dead) code after a return, break, continue, or throw statement.',
          rawLines,
          'Remove the unreachable statement or fix the control flow above it.',
        ),
      );
      exitedAtDepth.delete(depth); // report once per unreachable sequence
    }

    if (/^(?:return\b|break;|continue;|throw\b).*;$/.test(trimmed)) {
      exitedAtDepth.add(depth);
    }

    const delta = countChar(line, '{') - countChar(line, '}');
    if (delta < 0) {
      for (let d = depth; d > depth + delta; d--) {
        exitedAtDepth.delete(d);
      }
    }
    depth += delta;
  }

  return defects;
}

/**
 * LOG03: Empty conditional branches or loops:
 * - if (x) {}  /  else {}  /  while (x) {}  /  for (...) {}
 * - if (x);    /  while (x); / for (...);
 * - Opening brace followed directly by closing brace on the next non-empty line
 */
function checkEmptyBranches({ cleanLines, rawLines }: CleanedCode): Defect[] {
  const defects: Defect[] = [];

  for (let i = 0; i < cleanLines.length; i++) {
    const trimmed = cleanLines[i].trim();
    const lineNum = i + 1;
    if (!trimmed) continue;

    const isBranchOrLoop = /^(?:(?:else\s+)?if|else|while|for)\b/.test(trimmed);
    if (!isBranchOrLoop) continue;

    // Semicolon directly after if(...); / while(...); / for(...);
    if (/^(?:(?:else\s+)?if|while|for)\s*\(.*\)\s*;$/.test(trimmed)) {
      defects.push(
        makeDefect(
          'LOG03',
          lineNum,
          'Empty body caused by a trailing semicolon after the condition/loop header.',
          rawLines,
          'Remove the stray semicolon and provide a proper { ... } block.',
        ),
      );
      continue;
    }

    // Inline empty block: if (x) {} or else {}
    if (/\{\s*\}\s*$/.test(trimmed)) {
      defects.push(
        makeDefect(
          'LOG03',
          lineNum,
          'Empty conditional branch or loop block.',
          rawLines,
          'Add the intended logic inside the block or remove the empty branch.',
        ),
      );
      continue;
    }

    // Multi-line empty block: `if (x) {` followed immediately by `}`
    if (trimmed.endsWith('{')) {
      const next = findNextNonEmptyLine(cleanLines, i + 1);
      if (next === '}') {
        defects.push(
          makeDefect(
            'LOG03',
            lineNum,
            'Empty conditional branch or loop block.',
            rawLines,
            'Add logic inside the block or remove the unnecessary branch.',
          ),
        );
      }
    }
  }

  return defects;
}

/**
 * LOG04: Infinite loops — while (true) or for (;;) whose body contains no
 * break, return, throw, or System.exit.
 */
function checkInfiniteLoops({ cleanLines, rawLines }: CleanedCode): Defect[] {
  const defects: Defect[] = [];

  for (let i = 0; i < cleanLines.length; i++) {
    const trimmed = cleanLines[i].trim();
    const isWhileTrue = /^while\s*\(\s*true\s*\)/.test(trimmed);
    const isForEver = /^for\s*\(\s*;\s*;\s*\)/.test(trimmed);
    if (!isWhileTrue && !isForEver) continue;

    const endLine = findBlockEnd(cleanLines, i);
    const body = cleanLines.slice(i, endLine + 1).join('\n');
    const hasExit = /\b(?:break|return|throw)\b|System\.exit\s*\(/.test(body);

    if (!hasExit) {
      defects.push(
        makeDefect(
          'LOG04',
          i + 1,
          `Potential infinite loop ('${isWhileTrue ? 'while (true)' : 'for (;;)'}') with no exit statement.`,
          rawLines,
          'Add a terminating condition, break, or return inside the loop.',
        ),
      );
    }
  }

  return defects;
}

/**
 * LOG05: Missing return statements in non-void methods.
 */
function checkMissingReturns({ cleanLines, rawLines }: CleanedCode): Defect[] {
  const defects: Defect[] = [];
  let depth = 0;
  let className = '';

  for (let i = 0; i < cleanLines.length; i++) {
    const trimmed = cleanLines[i].trim();
    const classMatch = trimmed.match(/\b(?:class|enum|record)\s+([A-Za-z_]\w*)/);
    if (classMatch) {
      className = classMatch[1];
    }

    if (depth === 1) {
      const mMatch = trimmed.match(
        /^(?:(?:public|private|protected|static|final|synchronized)\s+)*([A-Za-z_][\w<>\[\]]*)\s+([A-Za-z_]\w*)\s*\([^)]*\)\s*(?:throws\s+[\w,\s]+)?\{?$/,
      );
      if (mMatch) {
        const returnType = mMatch[1];
        const methodName = mMatch[2];
        const isModifier = ['public', 'private', 'protected', 'static', 'final', 'synchronized', 'abstract'].includes(returnType);
        const isConstructor = methodName === className;
        const isAbstract = /\babstract\b/.test(trimmed) || trimmed.endsWith(';');
        if (!isModifier && !isConstructor && !isAbstract && returnType !== 'void' && !['if', 'for', 'while', 'switch', 'catch'].includes(methodName)) {
          const endLine = findBlockEnd(cleanLines, i);
          const body = cleanLines.slice(i + 1, endLine + 1).join('\n');
          if (!/\breturn\b/.test(body)) {
            defects.push(
              makeDefect(
                'LOG05',
                i + 1,
                `Non-void method '${methodName}' (returns '${returnType}') is missing a return statement.`,
                rawLines,
                `Add a return statement returning a value of type '${returnType}'.`,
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

/**
 * LOG06: Incorrect loop conditions:
 * - Off-by-one: i <= arr.length or i <= list.size()
 * - Inverted condition: for (int i = 0; i > 10; i++) or for (int i = 10; i < 0; i--)
 */
function checkBadLoopConditions({ cleanLines, rawLines }: CleanedCode): Defect[] {
  const defects: Defect[] = [];

  for (let i = 0; i < cleanLines.length; i++) {
    const trimmed = cleanLines[i].trim();
    const lineNum = i + 1;

    // 1. Off-by-one <= .length or <= .size()
    if (/^for\s*\(.*<=\s*[\w.]+\.(?:length|size\(\))/.test(trimmed)) {
      defects.push(
        makeDefect(
          'LOG06',
          lineNum,
          'Off-by-one loop condition: using <= with .length or .size() risks IndexOutOfBoundsException.',
          rawLines,
          'Use strict < instead of <= for zero-based index loops.',
        ),
      );
      continue;
    }

    // 2. Inverted for-loop bounds: starts small with > and increments, or starts large with < and decrements
    const forMatch = trimmed.match(
      /^for\s*\(\s*(?:int\s+)?([A-Za-z_]\w*)\s*=\s*(-?\d+)\s*;\s*\1\s*(>|<|>=|<=)\s*(-?\d+)\s*;\s*(?:\1(\+\+|--)|(\+\+|--)\1)/,
    );
    if (forMatch) {
      const start = Number(forMatch[2]);
      const op = forMatch[3];
      const limit = Number(forMatch[4]);
      const step = forMatch[5] ?? forMatch[6];

      const wrongInc = step === '++' && (op === '>' || op === '>=') && start < limit;
      const wrongDec = step === '--' && (op === '<' || op === '<=') && start > limit;
      if (wrongInc || wrongDec) {
        defects.push(
          makeDefect(
            'LOG06',
            lineNum,
            `Inverted loop condition: starting at ${start} with '${op} ${limit}' and '${step}' will not run as expected.`,
            rawLines,
            'Flip the comparison operator or the increment/decrement direction.',
          ),
        );
      }
    }
  }

  return defects;
}

/**
 * LOG07: Possible division or modulo by zero:
 * - Literal '/ 0' or '% 0' (not '/ 0.5')
 * - Variable assigned 0 (e.g., int d = 0;) used as divisor in '/ d' or '% d'
 */
function checkDivisionByZero({ cleanLines, rawLines }: CleanedCode): Defect[] {
  const defects: Defect[] = [];
  const zeroVars = new Set<string>();

  for (let i = 0; i < cleanLines.length; i++) {
    const trimmed = cleanLines[i].trim();
    const lineNum = i + 1;

    // Reset tracked zero variables at the start of each method-ish block
    if (/^(?:public|private|protected)\b.*\(/.test(trimmed) && trimmed.includes('{')) {
      zeroVars.clear();
    }

    // Track variables assigned literal 0
    const assignZero = trimmed.match(/^(?:(?:int|double|float|long|short|byte)\s+)?([A-Za-z_]\w*)\s*=\s*0(?:\.0+)?[fFdDlL]?\s*;/);
    if (assignZero) {
      zeroVars.add(assignZero[1]);
      continue;
    }

    // Reassignment to a non-zero literal removes the variable from zeroVars
    const assignNonZero = trimmed.match(/^([A-Za-z_]\w*)\s*=\s*(?!0(?:\.0+)?[fFdDlL]?\s*;)[^;]+;/);
    if (assignNonZero) {
      zeroVars.delete(assignNonZero[1]);
    }

    // Literal division/modulo by 0 (avoid matching 0.5 etc.)
    if (/[/%]\s*0(?![.\d])/.test(trimmed)) {
      defects.push(
        makeDefect(
          'LOG07',
          lineNum,
          'Division or modulo by literal zero.',
          rawLines,
          'Use a non-zero divisor or guard the operation with a zero check.',
        ),
      );
      continue;
    }

    // Variable division/modulo where variable was assigned 0
    const divVarMatch = trimmed.match(/[/%]\s*([A-Za-z_]\w*)\b/);
    if (divVarMatch && zeroVars.has(divVarMatch[1])) {
      defects.push(
        makeDefect(
          'LOG07',
          lineNum,
          `Possible division or modulo by zero: '${divVarMatch[1]}' was assigned 0.`,
          rawLines,
          `Check that '${divVarMatch[1]} != 0' before dividing.`,
        ),
      );
    }
  }

  return defects;
}

function collectStringVars(cleanLines: string[]): Set<string> {
  const vars = new Set<string>();
  const regex = /\bString\s+([A-Za-z_]\w*)\b/g;
  for (const line of cleanLines) {
    let m: RegExpExecArray | null;
    while ((m = regex.exec(line)) !== null) {
      vars.add(m[1]);
    }
  }
  return vars;
}
