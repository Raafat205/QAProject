import { makeDefect } from '../core/rules';
import type { CleanedCode, Defect } from '../core/types';
import { baseType, countChar, JAVA_IDENTIFIER_KEYWORDS as KEYWORDS } from '../utils/javaHelpers';
import { checkTypeAndConversion, NUMERIC_TYPES, type VarInfo } from './variableTypeChecks';

/**
 * Checks variable and data handling defects: VAR01–VAR06.
 * Uses brace-depth tracking and regexes (no AST) to keep the logic clear.
 */
export function check(cleaned: CleanedCode): Defect[] {
  const { cleanLines, rawLines } = cleaned;
  const defects: Defect[] = [];

  const fields = new Map<string, VarInfo>();
  const methodNames = new Set<string>();

  // Pass 1: collect class fields and method names so forward references work.
  collectClassMembers(cleanLines, fields, methodNames);

  // Pass 2: walk lines, track method scopes, check VAR01–VAR06.
  let depth = 0;
  let inMethod = false;
  let methodDepth = 0;
  let currentMethodName = '';
  let locals = new Map<string, VarInfo>();
  let params = new Map<string, VarInfo>();
  let reportedUndefined = new Set<string>();
  let pendingHeaderParams: VarInfo[] = [];

  for (let i = 0; i < cleanLines.length; i++) {
    const line = cleanLines[i];
    const trimmed = line.trim();
    const lineNum = i + 1;

    if (!trimmed || trimmed.startsWith('package ') || trimmed.startsWith('import ') || trimmed.startsWith('@')) {
      depth += countChar(line, '{') - countChar(line, '}');
      continue;
    }

    // Class-level field declaration: record line number & check VAR05/VAR06
    if (depth === 1 && !trimmed.includes('(')) {
      const fMatch = trimmed.match(
        /^(?:(?:public|private|protected)\s+)?(?:static\s+)?(?:final\s+)?([A-Za-z_][\w<>\[\]]*)\s+([A-Za-z_]\w*)\s*(?:=\s*(.+?))?;/,
      );
      if (fMatch && fields.has(fMatch[2])) {
        const info = fields.get(fMatch[2])!;
        info.line = lineNum;
        if (fMatch[3]) {
          checkTypeAndConversion(fMatch[2], info.type, fMatch[3].trim(), lineNum, rawLines, fields, new Map(), defects);
        }
        depth += countChar(line, '{') - countChar(line, '}');
        continue;
      }
    }

    // Method declaration at class body depth (depth === 1)
    if (depth === 1 && isMethodHeader(trimmed)) {
      const nameMatch = trimmed.match(/([A-Za-z_]\w*)\s*\(([^)]*)\)/);
      if (nameMatch) {
        currentMethodName = nameMatch[1];
        pendingHeaderParams = parseParameters(nameMatch[2], lineNum);
        const opensHere = countChar(line, '{') > 0;
        if (opensHere) {
          inMethod = true;
          methodDepth = depth + 1;
          locals = new Map();
          params = new Map();
          reportedUndefined = new Set();
          for (const p of pendingHeaderParams) {
            params.set(p.name, p);
          }
          pendingHeaderParams = [];
        }
      }
      depth += countChar(line, '{') - countChar(line, '}');
      continue;
    }

    // Handle opening brace of a method whose header was on the previous line
    if (!inMethod && pendingHeaderParams.length > 0 && trimmed.startsWith('{')) {
      inMethod = true;
      methodDepth = depth + 1;
      locals = new Map();
      params = new Map();
      reportedUndefined = new Set();
      for (const p of pendingHeaderParams) {
        params.set(p.name, p);
      }
      pendingHeaderParams = [];
    }

    if (inMethod) {
      // Collect declarations on this line and check VAR05 / VAR06
      const declaredOnLine = collectDeclarationsAndCheckTypes(
        trimmed,
        lineNum,
        rawLines,
        locals,
        params,
        fields,
        defects,
      );

      // Check assignment to an existing variable for VAR05 / VAR06
      checkReassignment(trimmed, lineNum, rawLines, locals, params, fields, defects);

      // Check usages on this line for VAR01, VAR02, VAR03, VAR04
      checkUsagesOnLine(
        trimmed,
        lineNum,
        rawLines,
        declaredOnLine,
        locals,
        params,
        fields,
        methodNames,
        reportedUndefined,
        defects,
      );

      // Update initialization after processing RHS so `x = x + 1` still catches uninitialized `x`
      markAssigned(trimmed, locals, params, fields);
    }

    depth += countChar(line, '{') - countChar(line, '}');

    // Leaving the current method body -> report VAR01 (unused locals) and VAR04 (unused params)
    if (inMethod && depth < methodDepth) {
      reportUnusedMethodVars(currentMethodName, locals, params, rawLines, defects);
      inMethod = false;
      currentMethodName = '';
      locals = new Map();
      params = new Map();
    }
  }

  // After EOF: report VAR04 for unused private fields
  for (const field of fields.values()) {
    if (field.isPrivate && !field.used && field.line > 0) {
      defects.push(
        makeDefect(
          'VAR04',
          field.line,
          `Private field '${field.name}' is declared but never used.`,
          rawLines,
          `Use '${field.name}' inside the class or remove the field.`,
        ),
      );
    }
  }

  return defects;
}

function collectClassMembers(
  cleanLines: string[],
  fields: Map<string, VarInfo>,
  methodNames: Set<string>,
): void {
  let pass1Depth = 0;
  for (const line of cleanLines) {
    const trimmed = line.trim();
    if (trimmed && pass1Depth === 1) {
      const mMatch = trimmed.match(
        /^(?:(?:public|private|protected|static|final|abstract|synchronized)\s+)*[\w<>\[\]]+\s+([a-zA-Z_]\w*)\s*\(/,
      );
      if (mMatch && !KEYWORDS.has(mMatch[1])) {
        methodNames.add(mMatch[1]);
      } else {
        const fMatch = trimmed.match(
          /^(?:(public|private|protected)\s+)?(?:static\s+)?(?:final\s+)?([A-Za-z_][\w<>\[\]]*)\s+([A-Za-z_]\w*)\s*(?:=[^;]*)?;/,
        );
        if (fMatch && !KEYWORDS.has(fMatch[3]) && !trimmed.startsWith('return ')) {
          const info: VarInfo = {
            name: fMatch[3],
            type: baseType(fMatch[2]),
            line: 0,
            initialized: trimmed.includes('='),
            used: false,
            kind: 'field',
            isPrivate: fMatch[1] === 'private',
          };
          fields.set(info.name, info);
        }
      }
    }
    pass1Depth += countChar(line, '{') - countChar(line, '}');
  }
}

function reportUnusedMethodVars(
  methodName: string,
  locals: Map<string, VarInfo>,
  params: Map<string, VarInfo>,
  rawLines: string[],
  defects: Defect[],
): void {
  for (const info of locals.values()) {
    if (!info.used) {
      defects.push(
        makeDefect(
          'VAR01',
          info.line,
          `Local variable '${info.name}' is declared but never used.`,
          rawLines,
          `Use '${info.name}' or remove the unused declaration.`,
        ),
      );
    }
  }
  for (const info of params.values()) {
    const isMainArgs = methodName === 'main' && info.name === 'args';
    if (!info.used && !isMainArgs) {
      defects.push(
        makeDefect(
          'VAR04',
          info.line,
          `Parameter '${info.name}' is declared but never used.`,
          rawLines,
          `Use parameter '${info.name}' or remove it from the method signature.`,
        ),
      );
    }
  }
}

function isMethodHeader(trimmed: string): boolean {
  if (/^(?:if|for|while|switch|catch|class|interface|enum)\b/.test(trimmed)) return false;
  if (trimmed.endsWith(';')) return false;
  return /^(?:(?:public|private|protected|static|final|abstract|synchronized)\s+)*[\w<>\[\]]*\s*[A-Za-z_]\w*\s*\([^)]*\)\s*(?:throws\s+[\w,\s]+)?\{?$/.test(
    trimmed,
  );
}

function parseParameters(paramList: string, lineNum: number): VarInfo[] {
  const result: VarInfo[] = [];
  const trimmed = paramList.trim();
  if (!trimmed) return result;

  for (const part of trimmed.split(',')) {
    const clean = part.replace(/\bfinal\b/g, '').trim();
    const match = clean.match(/^([A-Za-z_][\w<>\[\].]*)\s+([A-Za-z_]\w*)$/);
    if (match && !KEYWORDS.has(match[2])) {
      result.push({
        name: match[2],
        type: baseType(match[1]),
        line: lineNum,
        initialized: true,
        used: false,
        kind: 'param',
      });
    }
  }
  return result;
}

function collectDeclarationsAndCheckTypes(
  trimmed: string,
  lineNum: number,
  rawLines: string[],
  locals: Map<string, VarInfo>,
  params: Map<string, VarInfo>,
  fields: Map<string, VarInfo>,
  defects: Defect[],
): Set<string> {
  const declaredHere = new Set<string>();

  // Skip return/throw/package/import lines
  if (/^(?:return|throw|new|case)\b/.test(trimmed)) return declaredHere;

  // Catch clause parameter: catch (Exception e)
  const catchMatch = trimmed.match(/\bcatch\s*\(\s*[\w.|]+\s+([A-Za-z_]\w*)\s*\)/);
  if (catchMatch) {
    locals.set(catchMatch[1], {
      name: catchMatch[1],
      type: 'Exception',
      line: lineNum,
      initialized: true,
      used: true, // avoid noisy unused-catch warnings
      kind: 'local',
    });
    declaredHere.add(catchMatch[1]);
    return declaredHere;
  }

  // Enhanced for-loop: for (String item : items)
  const forEachMatch = trimmed.match(/^for\s*\(\s*(?:final\s+)?([A-Za-z_][\w<>\[\]]*)\s+([A-Za-z_]\w*)\s*:/);
  if (forEachMatch && !KEYWORDS.has(forEachMatch[2])) {
    locals.set(forEachMatch[2], {
      name: forEachMatch[2],
      type: baseType(forEachMatch[1]),
      line: lineNum,
      initialized: true,
      used: false,
      kind: 'local',
    });
    declaredHere.add(forEachMatch[2]);
    return declaredHere;
  }

  // Standard for-loop header: for (int i = 0; ...)
  const forInitMatch = trimmed.match(/^for\s*\(\s*([A-Za-z_][\w<>\[\]]*)\s+([A-Za-z_]\w*)\s*=\s*([^;]+)/);
  if (forInitMatch && !KEYWORDS.has(forInitMatch[2])) {
    const type = baseType(forInitMatch[1]);
    locals.set(forInitMatch[2], {
      name: forInitMatch[2],
      type,
      line: lineNum,
      initialized: true,
      used: false,
      kind: 'local',
    });
    declaredHere.add(forInitMatch[2]);
    checkTypeAndConversion(forInitMatch[2], type, forInitMatch[3].trim(), lineNum, rawLines, fields, mergeMaps(locals, params), defects);
    return declaredHere;
  }

  // Local variable declaration: [final] Type name [= expr];
  const declMatch = trimmed.match(
    /^(?:final\s+)?([A-Za-z_][\w<>\[\]]*)\s+([A-Za-z_]\w*)\s*(?:=\s*(.+))?;?$/,
  );
  if (declMatch) {
    const type = baseType(declMatch[1]);
    const name = declMatch[2];
    const rhs = declMatch[3]?.trim().replace(/;$/, '');

    if (!KEYWORDS.has(name) && (NUMERIC_TYPES.has(type) || ['boolean', 'char', 'String', 'var'].includes(type) || /^[A-Z]/.test(type))) {
      locals.set(name, {
        name,
        type,
        line: lineNum,
        initialized: rhs !== undefined,
        used: false,
        kind: 'local',
      });
      declaredHere.add(name);
      if (rhs !== undefined) {
        checkTypeAndConversion(name, type, rhs, lineNum, rawLines, fields, mergeMaps(locals, params), defects);
      }
      return declaredHere;
    }
  }

  // Multi-variable uninitialized declaration: int a, b;
  const multiMatch = trimmed.match(/^(?:final\s+)?(int|double|float|long|short|byte|char|boolean|String)\s+([A-Za-z_]\w*(?:\s*,\s*[A-Za-z_]\w*)+);$/);
  if (multiMatch) {
    const type = baseType(multiMatch[1]);
    for (const part of multiMatch[2].split(',')) {
      const name = part.trim();
      if (!KEYWORDS.has(name)) {
        locals.set(name, {
          name,
          type,
          line: lineNum,
          initialized: false,
          used: false,
          kind: 'local',
        });
        declaredHere.add(name);
      }
    }
  }

  return declaredHere;
}

function checkReassignment(
  trimmed: string,
  lineNum: number,
  rawLines: string[],
  locals: Map<string, VarInfo>,
  params: Map<string, VarInfo>,
  fields: Map<string, VarInfo>,
  defects: Defect[],
): void {
  // Match simple assignment `name = expr;` (not `==`, `!=`, `<=`, `>=`)
  const match = trimmed.match(/^([A-Za-z_]\w*)\s*=\s*([^=].*?);$/);
  if (!match) return;
  const name = match[1];
  const rhs = match[2].trim();
  const info = locals.get(name) ?? params.get(name) ?? fields.get(name);
  if (!info) return;

  checkTypeAndConversion(name, info.type, rhs, lineNum, rawLines, fields, mergeMaps(locals, params), defects);
}

function checkUsagesOnLine(
  trimmed: string,
  lineNum: number,
  rawLines: string[],
  declaredOnLine: Set<string>,
  locals: Map<string, VarInfo>,
  params: Map<string, VarInfo>,
  fields: Map<string, VarInfo>,
  methodNames: Set<string>,
  reportedUndefined: Set<string>,
  defects: Defect[],
): void {
  // Check if line is a pure assignment like `x = expr;` so LHS `x` counts as written, not read
  const assignMatch = trimmed.match(/^(?:this\.)?([A-Za-z_]\w*)\s*=(?!=)\s*(.*)$/);
  const declAssignMatch = trimmed.match(/^(?:final\s+)?[A-Za-z_][\w<>\[\]]*\s+([A-Za-z_]\w*)\s*=(?!=)\s*(.*)$/);

  // Determine the portion of the line to scan for reads
  let exprToScan = trimmed;
  let lhsWriteName = '';

  if (declAssignMatch && declaredOnLine.has(declAssignMatch[1])) {
    exprToScan = declAssignMatch[2];
  } else if (assignMatch) {
    lhsWriteName = assignMatch[1];
    exprToScan = assignMatch[2];
  } else if (declaredOnLine.size > 0 && !trimmed.startsWith('for')) {
    // Pure declaration without initializer (e.g. `int x;`) has no reads to scan
    return;
  }

  // Strip explicit type casts like (int) or (double) before scanning identifiers
  const withoutCasts = exprToScan.replace(/\(\s*(?:byte|short|int|long|float|double|char|boolean)\s*\)/g, ' ');

  // Scan every identifier occurrence
  const regex = /\b([A-Za-z_]\w*)\b/g;
  let match: RegExpExecArray | null;
  while ((match = regex.exec(withoutCasts)) !== null) {
    const id = match[1];
    const start = match.index;
    const end = start + id.length;

    // Skip keywords and identifiers after '.'
    if (KEYWORDS.has(id)) continue;
    const prevChar = start > 0 ? withoutCasts[start - 1] : '';
    const nextChar = end < withoutCasts.length ? withoutCasts[end] : '';
    if (prevChar === '.') continue;
    // Skip method calls like foo(...)
    if (nextChar === '(' || /^\s*\(/.test(withoutCasts.slice(end))) continue;
    // Skip method names
    if (methodNames.has(id)) continue;

    // Look up variable/field/constant in local -> param -> field order
    const info = locals.get(id) ?? params.get(id) ?? fields.get(id);
    if (info) {
      if (info.kind === 'local' && !info.initialized && !info.reportedUninit && !declaredOnLine.has(id)) {
        info.reportedUninit = true;
        defects.push(
          makeDefect(
            'VAR03',
            lineNum,
            `Variable '${id}' may be used before it is initialized.`,
            rawLines,
            `Initialize '${id}' with a default value when declaring it.`,
          ),
        );
      }
      info.used = true;
    } else if (!/^[A-Z]/.test(id) && !declaredOnLine.has(id) && !reportedUndefined.has(id)) {
      reportedUndefined.add(id);
      defects.push(
        makeDefect(
          'VAR02',
          lineNum,
          `Variable '${id}' is used without being declared.`,
          rawLines,
          `Declare '${id}' before using it or fix a typo in its name.`,
        ),
      );
    }
  }

  // If the LHS of an assignment is an unknown variable, flag VAR02 too
  if (lhsWriteName && !KEYWORDS.has(lhsWriteName) && !/^[A-Z]/.test(lhsWriteName)) {
    const info = locals.get(lhsWriteName) ?? params.get(lhsWriteName) ?? fields.get(lhsWriteName);
    if (!info && !declaredOnLine.has(lhsWriteName) && !reportedUndefined.has(lhsWriteName)) {
      reportedUndefined.add(lhsWriteName);
      defects.push(
        makeDefect(
          'VAR02',
          lineNum,
          `Variable '${lhsWriteName}' is assigned without being declared.`,
          rawLines,
          `Declare '${lhsWriteName}' with a type before assigning to it.`,
        ),
      );
    } else if (info && info.kind === 'field') {
      info.used = true;
    }
  }
}

function markAssigned(
  trimmed: string,
  locals: Map<string, VarInfo>,
  params: Map<string, VarInfo>,
  fields: Map<string, VarInfo>,
): void {
  const match = trimmed.match(/^(?:this\.)?([A-Za-z_]\w*)\s*(?:=|\+=|-=|\*=|\/=|%=)/);
  if (!match) return;
  const info = locals.get(match[1]) ?? params.get(match[1]) ?? fields.get(match[1]);
  if (info) {
    info.initialized = true;
  }
}

function mergeMaps(a: Map<string, VarInfo>, b: Map<string, VarInfo>): Map<string, VarInfo> {
  return new Map([...b, ...a]);
}
