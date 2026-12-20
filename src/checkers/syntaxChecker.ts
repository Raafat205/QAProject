import { makeDefect } from '../core/rules';
import type { CleanedCode, Defect } from '../core/types';
import { countChar, findNextNonEmptyLine, JAVA_KEYWORDS } from '../utils/javaHelpers';

const PRIMITIVE_OR_MODIFIER =
  /\b(?:int|double|float|long|short|byte|char|boolean|String|Object|List|Map|Set|ArrayList|HashMap|HashSet)\b/;

const STATEMENT_START_KEYWORDS = new Set([
  'package', 'import', 'return', 'throw', 'break', 'continue', 'assert', 'yield',
  'int', 'double', 'float', 'long', 'short', 'byte', 'char', 'boolean', 'void', 'var',
  'public', 'private', 'protected', 'static', 'final', 'abstract', 'synchronized', 'volatile', 'transient', 'native', 'strictfp',
  'class', 'interface', 'enum', 'record', 'if', 'else', 'for', 'while', 'switch', 'case', 'default', 'do', 'try', 'catch', 'finally',
  'new', 'super', 'this',
]);

const BARE_TERMINATOR_KEYWORDS = new Set(['return', 'break', 'continue', 'yield']);

const TRAILING_CONTINUATION_RE = /(?:[+\-*/%&|^=<>(\[.,:]|\b(?:extends|implements|throws|permits|return|throw|new))$/;
const SELF_OPEN_CONTINUATION_RE = /[(\[]$/;
const LEADING_CONTINUATION_RE = /^(?:[.+\-*/%&|^=<>?)\],:]|\b(?:extends|implements|throws|permits)\b)/;

/**
 * Checks syntax and compilation defects: SYN01, SYN02, SYN03, SYN04, SYN05.
 */
export function check(cleaned: CleanedCode): Defect[] {
  const lexical = cleaned.lexicalIssues; // SYN03 (from cleaner)
  const delimiters = checkUnclosedDelimiters(cleaned); // SYN02
  const semicolons = checkMissingSemicolons(cleaned); // SYN01
  const declarations = checkInvalidDeclarations(cleaned); // SYN04
  const existing = [...lexical, ...delimiters, ...semicolons, ...declarations];
  const unrecognized = checkUnrecognizedLines(cleaned, existing); // SYN05

  return [...existing, ...unrecognized];
}

/**
 * SYN01: Missing semicolons.
 * Looks for lines that look like complete statements (not blocks, headers, annotations,
 * or multi-line continuations) and do not end with ';', '{', '}', ':', or ','.
 */
function checkMissingSemicolons({ cleanLines, rawLines }: CleanedCode): Defect[] {
  const defects: Defect[] = [];

  for (let i = 0; i < cleanLines.length; i++) {
    const trimmed = cleanLines[i].trim();
    if (!trimmed) continue;

    // Skip lines ending with structural characters
    if (/[{};:,]$/.test(trimmed)) continue;

    // Skip annotations, labels, and control/type headers
    if (trimmed.startsWith('@')) continue;
    if (/^(?:if|else|for|while|switch|try|catch|finally|do|class|interface|enum|record)\b/.test(trimmed)) continue;
    if (/\b(?:class|interface|enum)\s+\w+/.test(trimmed)) continue;
    if (/^(?:public|private|protected|static|final|abstract|synchronized|\s)+\s*[\w<>\[\],]+\s+\w+\s*\([^;]*\)\s*(?:throws\s+[\w,\s]+)?$/.test(trimmed)) continue;

    // Skip multi-line expression continuations (previous or next line continues the expression)
    if (/[+\-*/%&|^=<>!(?.]$/.test(trimmed)) continue;
    const nextTrimmed = findNextNonEmptyLine(cleanLines, i + 1);
    if (nextTrimmed && /^([.{+\-*/%&|^=<>?)])/.test(nextTrimmed)) continue;

    // Skip lines with unclosed parens/brackets (multi-line call or header)
    if (parenBalance(trimmed) !== 0) continue;

    // Only flag lines that strongly resemble Java statements
    const looksLikeStatement =
      /^(?:package|import|return|throw|break|continue)\b/.test(trimmed) ||
      /^(?:final\s+)?(?:int|double|float|long|short|byte|char|boolean|String)\s+\w+/.test(trimmed) ||
      /^(?:final\s+)?[A-Z]\w*(?:<[^>]+>)?(?:\[\])*\s+\w+(?:\s*(?:=|,|$))/.test(trimmed) ||
      /^\w+(?:\.\w+)*\s*(?:=|\+=|-=|\*=|\/=|%=|\+\+|--)/.test(trimmed) ||
      /^(?:System\.out|[\w.]+)\s*\(.*\)$/.test(trimmed) ||
      /^new\s+[A-Z]\w*/.test(trimmed);

    if (looksLikeStatement) {
      defects.push(
        makeDefect(
          'SYN01',
          i + 1,
          'Statement appears to be missing a semicolon.',
          rawLines,
          'Add a semicolon (;) at the end of the statement.',
        ),
      );
    }
  }

  return defects;
}

/**
 * SYN02: Unclosed parentheses, brackets, or braces (stack-based).
 * Reports the line of every unmatched opener and any unmatched closer.
 */
function checkUnclosedDelimiters({ cleanLines, rawLines }: CleanedCode): Defect[] {
  const defects: Defect[] = [];
  const stack: Array<{ char: string; line: number }> = [];
  const matchingOpen: Record<string, string> = { ')': '(', ']': '[', '}': '{' };
  const matchingClose: Record<string, string> = { '(': ')', '[': ']', '{': '}' };

  for (let i = 0; i < cleanLines.length; i++) {
    const line = cleanLines[i];
    const lineNum = i + 1;

    for (const ch of line) {
      if (ch === '(' || ch === '[' || ch === '{') {
        stack.push({ char: ch, line: lineNum });
      } else if (ch === ')' || ch === ']' || ch === '}') {
        const expected = matchingOpen[ch];
        if (stack.length > 0 && stack[stack.length - 1].char === expected) {
          stack.pop();
        } else {
          // If the matching opener is deeper in the stack, pop and flag the skipped ones
          const matchIdx = findLastOpen(stack, expected);
          if (matchIdx !== -1) {
            const unclosed = stack.splice(matchIdx + 1);
            for (const item of unclosed) {
              defects.push(
                makeDefect(
                  'SYN02',
                  item.line,
                  `Unclosed '${item.char}' delimiter.`,
                  rawLines,
                  `Add the matching closing '${matchingClose[item.char]}'.`,
                ),
              );
            }
            stack.pop();
          } else {
            defects.push(
              makeDefect(
                'SYN02',
                lineNum,
                `Unexpected closing '${ch}' with no matching '${expected}'.`,
                rawLines,
                `Remove the extra '${ch}' or add the matching '${expected}'.`,
              ),
            );
          }
        }
      }
    }
  }

  for (const item of stack) {
    defects.push(
      makeDefect(
        'SYN02',
        item.line,
        `Unclosed '${item.char}' delimiter.`,
        rawLines,
        `Add the matching closing '${matchingClose[item.char]}'.`,
      ),
    );
  }

  return defects;
}

/**
 * SYN04: Invalid declarations:
 * - Identifier starting with a digit (e.g., int 2x = 5;)
 * - Reserved word used as variable name (e.g., int class = 5;)
 * - Method declared without a return type (e.g., public compute(int x) {)
 */
function checkInvalidDeclarations({ cleanLines, rawLines }: CleanedCode): Defect[] {
  const defects: Defect[] = [];
  let className = '';

  for (let i = 0; i < cleanLines.length; i++) {
    const trimmed = cleanLines[i].trim();
    const lineNum = i + 1;
    if (!trimmed) continue;

    // Remember class name so constructors are not mistaken for methods missing return types
    const classMatch = trimmed.match(/\b(?:class|enum|record)\s+([A-Za-z_]\w*)/);
    if (classMatch) {
      className = classMatch[1];
      continue;
    }

    // 1. Variable/field identifier starting with a digit (e.g., int 2x = 5;)
    const digitNameMatch = trimmed.match(
      /(?:^|[\s,(])(?:int|double|float|long|short|byte|char|boolean|String|[A-Z]\w*)\s+(\d+[A-Za-z_]\w*)\s*[=;,)]/,
    );
    if (digitNameMatch) {
      defects.push(
        makeDefect(
          'SYN04',
          lineNum,
          `Invalid identifier '${digitNameMatch[1]}' starts with a digit.`,
          rawLines,
          'Rename the identifier so it starts with a letter or underscore.',
        ),
      );
      continue;
    }

    // 2. Reserved keyword used as variable name (e.g., int class = 5; or String return = "";)
    const keywordNameMatch = trimmed.match(
      /^(?:(?:public|private|protected|static|final)\s+)*(?:int|double|float|long|short|byte|char|boolean|String)\s+([a-z]+)\s*[=;]/,
    );
    if (keywordNameMatch && JAVA_KEYWORDS.has(keywordNameMatch[1])) {
      defects.push(
        makeDefect(
          'SYN04',
          lineNum,
          `Reserved Java keyword '${keywordNameMatch[1]}' cannot be used as a variable name.`,
          rawLines,
          'Choose a non-reserved identifier name.',
        ),
      );
      continue;
    }

    // 3. Method with modifier(s) missing a return type (excluding constructors)
    const missingReturnMatch = trimmed.match(
      /^(?:public|private|protected)(?:\s+(?:static|final|abstract|synchronized))*\s+([A-Za-z_]\w*)\s*\(([^)]*)\)\s*(?:throws\s+[\w,\s]+)?\{?$/,
    );
    if (missingReturnMatch) {
      const name = missingReturnMatch[1];
      const looksLikeConstructor = name === className || (className === '' && /^[A-Z]/.test(name));
      if (!looksLikeConstructor && !JAVA_KEYWORDS.has(name) && !PRIMITIVE_OR_MODIFIER.test(name)) {
        defects.push(
          makeDefect(
            'SYN04',
            lineNum,
            `Method '${name}' appears to be missing a return type.`,
            rawLines,
            `Specify a return type (such as void, int, or String) before '${name}'.`,
          ),
        );
      }
    }
  }

  return defects;
}

/**
 * SYN05: Invalid or unrecognized Java syntax.
 * Catches plain text words (e.g., "hi", "hello world"), bare invalid statements
 * (e.g., "hi;", "hello world;"), and other lines that do not match Java syntax.
 */
function checkUnrecognizedLines(cleaned: CleanedCode, existingDefects: Defect[]): Defect[] {
  const { cleanLines, rawLines } = cleaned;
  const defects: Defect[] = [];
  const flaggedLines = new Set(existingDefects.map((d) => d.line));

  let parenDepth = 0;
  let bracketDepth = 0;
  let braceDepth = 0;
  const enumDepths = new Set<number>();
  const arrayInitDepths = new Set<number>();
  let pendingEnum = false;
  let pendingArrayInit = false;
  let prevTrimmed = '';

  for (let i = 0; i < cleanLines.length; i++) {
    const line = cleanLines[i];
    const trimmed = line.trim();
    const lineNum = i + 1;

    const startsInParens = parenDepth > 0;
    const startsInBrackets = bracketDepth > 0;
    const startsInEnum = enumDepths.has(braceDepth);
    const startsInArrayInit = arrayInitDepths.has(braceDepth);
    const nextTrimmed = findNextNonEmptyLine(cleanLines, i + 1);

    if (trimmed && !flaggedLines.has(lineNum)) {
      const invalidTerminated = isInvalidTerminatedStatement(trimmed);
      const isTernaryContinuation =
        (prevTrimmed.endsWith('?') && (trimmed.includes(':') || nextTrimmed.startsWith(':'))) ||
        (trimmed.endsWith('?') &&
          nextTrimmed !== '' &&
          (nextTrimmed.includes(':') || findNextNonEmptyLine(cleanLines, i + 2).startsWith(':')));
      const isContinuation =
        startsInParens ||
        startsInBrackets ||
        startsInEnum ||
        startsInArrayInit ||
        isTernaryContinuation ||
        (prevTrimmed !== '' && TRAILING_CONTINUATION_RE.test(prevTrimmed)) ||
        (nextTrimmed !== '' &&
          (SELF_OPEN_CONTINUATION_RE.test(trimmed) || LEADING_CONTINUATION_RE.test(nextTrimmed)));

      if (invalidTerminated || (!isContinuation && !looksLikeValidJavaLine(trimmed))) {
        const preview = formatSnippetPreview(rawLines[i] ?? trimmed);
        defects.push(
          makeDefect(
            'SYN05',
            lineNum,
            `Line is not valid Java code ('${preview}').`,
            rawLines,
            "Replace this with valid Java syntax (e.g., a class, method, or statement ending with ';').",
          ),
        );
      }
    }

    if (trimmed) {
      if (/\benum\s+[A-Za-z_]\w*/.test(trimmed) && !trimmed.includes('{')) {
        pendingEnum = true;
      }
      if (/=\s*(?:new\s+[\w.<>\[\]]+\s*)?$/.test(trimmed) && !trimmed.includes('{')) {
        pendingArrayInit = true;
      }

      const opens = countChar(line, '{');
      const closes = countChar(line, '}');
      if (opens > 0) {
        if (pendingEnum || (/\benum\s+[A-Za-z_]\w*/.test(trimmed) && trimmed.includes('{'))) {
          enumDepths.add(braceDepth + 1);
          pendingEnum = false;
        }
        if (pendingArrayInit || (/=\s*(?:new\s+[\w.<>\[\]]+\s*)?\{/.test(trimmed))) {
          arrayInitDepths.add(braceDepth + 1);
          pendingArrayInit = false;
        }
      }

      parenDepth = Math.max(0, parenDepth + countChar(line, '(') - countChar(line, ')'));
      bracketDepth = Math.max(0, bracketDepth + countChar(line, '[') - countChar(line, ']'));
      for (let d = 0; d < closes; d++) {
        enumDepths.delete(braceDepth - d);
        arrayInitDepths.delete(braceDepth - d);
      }
      braceDepth = Math.max(0, braceDepth + opens - closes);
      prevTrimmed = trimmed;
    }
  }

  return defects;
}

/**
 * Flags statements ending with ';' that are clearly not valid Java, such as
 * bare identifiers ("hi;") or plain lowercase phrases ("hello world;").
 */
function isInvalidTerminatedStatement(trimmed: string): boolean {
  if (!trimmed.endsWith(';')) return false;
  const body = trimmed.slice(0, -1).trim();
  if (!body) return false; // empty statement ';' is legal in Java

  // Single bare identifier (e.g., "hi;") unless it's a control keyword
  if (/^[A-Za-z_]\w*$/.test(body)) {
    return !BARE_TERMINATOR_KEYWORDS.has(body);
  }

  // Multiple lowercase words with no operators, dots, parens, generics, or arrays (e.g., "hello world;")
  if (/^[a-z_]\w*(?:\s+[a-z_]\w*)+$/.test(body)) {
    const firstWord = body.split(/\s+/)[0];
    return !STATEMENT_START_KEYWORDS.has(firstWord);
  }

  // Sentence-like capitalized phrase with 3+ words and no operators/parens (e.g., "This is a test;")
  if (/^[A-Z]\w*(?:\s+[a-z_]\w*){2,}$/.test(body)) {
    return true;
  }

  return false;
}

/**
 * Returns true if a trimmed, cleaned (comment-stripped, literal-emptied) line
 * matches a recognized Java line structure.
 */
function looksLikeValidJavaLine(trimmed: string): boolean {
  // Structural punctuation only (e.g., '{', '}', '};', '});')
  if (/^[{}()\[\],;:]+$/.test(trimmed)) return true;

  // Statements, blocks, labels, and comma-separated entries
  if (/[{};:,]$/.test(trimmed)) return true;

  // Annotations
  if (trimmed.startsWith('@')) return true;

  // Package / import / switch branch headers
  if (/^(?:package|import|case|default)\b/.test(trimmed)) return true;

  // Control headers requiring parentheses
  if (/^(?:if|while|for|switch|catch|synchronized)\s*\(/.test(trimmed)) return true;

  // Bare control keywords or chained else-if
  if (/^(?:else|do|try|finally)$/.test(trimmed)) return true;
  if (/^else\s+(?:if\s*\(|do\b|try\b)/.test(trimmed)) return true;

  // Class, interface, enum, or record header (with optional modifiers or inheritance clauses)
  if (
    /^(?:(?:public|private|protected|static|final|abstract|sealed|non-sealed)\s+)*(?:class|interface|enum|record)\s+[A-Z_]\w*(?:\s|<|$)/.test(
      trimmed,
    ) ||
    /^(?:(?:public|private|protected|static|final|abstract|sealed|non-sealed)\s+)+(?:class|interface|enum|record)\s+[A-Za-z_]\w*/.test(
      trimmed,
    ) ||
    /\b(?:class|interface|enum|record)\s+[A-Za-z_]\w*\s+(?:extends|implements|permits)\b/.test(trimmed)
  ) {
    return true;
  }

  // Method or constructor declaration header (opening brace on the next line)
  if (
    /^(?:(?:public|private|protected|static|final|abstract|synchronized|native|default)\s+)*(?:[\w<>\[\],.]+\s+)?[A-Za-z_]\w*\s*\([^;]*\)\s*(?:throws\s+[\w.,\s]+)?$/.test(
      trimmed,
    )
  ) {
    return true;
  }

  return false;
}

function formatSnippetPreview(rawLine: string): string {
  const text = rawLine.trim();
  return text.length > 40 ? `${text.slice(0, 37)}...` : text;
}

function parenBalance(line: string): number {
  let bal = 0;
  for (const ch of line) {
    if (ch === '(' || ch === '[') bal++;
    else if (ch === ')' || ch === ']') bal--;
  }
  return bal;
}

function findLastOpen(stack: Array<{ char: string; line: number }>, target: string): number {
  for (let i = stack.length - 1; i >= 0; i--) {
    if (stack[i].char === target) return i;
  }
  return -1;
}
