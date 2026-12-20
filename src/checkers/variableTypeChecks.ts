import { makeDefect } from '../core/rules';
import type { Defect } from '../core/types';

export const INT_TYPES = new Set(['byte', 'short', 'int']);
export const WHOLE_TYPES = new Set(['byte', 'short', 'int', 'long']);
export const FLOAT_TYPES = new Set(['float', 'double']);
export const NUMERIC_TYPES = new Set(['byte', 'short', 'int', 'long', 'float', 'double']);

export interface VarInfo {
  name: string;
  type: string;
  line: number;
  initialized: boolean;
  used: boolean;
  kind: 'local' | 'param' | 'field';
  isPrivate?: boolean;
  reportedUninit?: boolean;
}

/**
 * VAR05 (incorrect variable type) and VAR06 (unsafe type conversion).
 */
export function checkTypeAndConversion(
  name: string,
  targetType: string,
  rhs: string,
  lineNum: number,
  rawLines: string[],
  fields: Map<string, VarInfo>,
  scopedVars: Map<string, VarInfo>,
  defects: Defect[],
): void {
  // Check explicit narrowing cast anywhere on the RHS: (int) d, (short) x, (byte) x, (float) d
  const castMatch = rhs.match(/\(\s*(int|short|byte|float)\s*\)\s*([A-Za-z_]\w*|\d+\.\d+[fFdD]?|\d+[lL])/);
  if (castMatch) {
    const castType = castMatch[1];
    const operand = castMatch[2];
    const opInfo = scopedVars.get(operand) ?? fields.get(operand);
    const isNarrowingLiteral =
      (INT_TYPES.has(castType) && (/\./.test(operand) || /[lL]$/.test(operand))) ||
      (castType === 'float' && /\.\d+[dD]?$/.test(operand));
    const isNarrowingVar =
      opInfo !== undefined &&
      ((INT_TYPES.has(castType) && (FLOAT_TYPES.has(opInfo.type) || opInfo.type === 'long')) ||
        (castType === 'float' && opInfo.type === 'double'));

    if (isNarrowingLiteral || isNarrowingVar) {
      defects.push(
        makeDefect(
          'VAR06',
          lineNum,
          `Explicit narrowing cast '(${castType}) ${operand}' may lose precision or overflow.`,
          rawLines,
          `Use a wider target type or verify that '${operand}' fits in '${castType}'.`,
        ),
      );
      return;
    }
  }

  // Literal checks for VAR05 (incompatible type)
  if (NUMERIC_TYPES.has(targetType)) {
    if (/^""$/.test(rhs) || /^(?:true|false)$/.test(rhs)) {
      defects.push(
        makeDefect(
          'VAR05',
          lineNum,
          `Incompatible assignment: cannot assign ${rhs === '""' ? 'String' : 'boolean'} literal to '${targetType} ${name}'.`,
          rawLines,
          `Assign a numeric value compatible with '${targetType}' or change the variable type.`,
        ),
      );
      return;
    }
  }

  if (targetType === 'String') {
    if (/^-?\d+(?:\.\d+)?[fFdDlL]?$/.test(rhs) || /^(?:true|false)$/.test(rhs) || /^''$/.test(rhs)) {
      defects.push(
        makeDefect(
          'VAR05',
          lineNum,
          `Incompatible assignment: cannot assign non-String literal to 'String ${name}'.`,
          rawLines,
          'Wrap the value in double quotes or use String.valueOf(...).',
        ),
      );
      return;
    }
  }

  if (targetType === 'boolean') {
    if (/^-?\d+(?:\.\d+)?[fFdDlL]?$/.test(rhs) || /^""$/.test(rhs) || /^''$/.test(rhs)) {
      defects.push(
        makeDefect(
          'VAR05',
          lineNum,
          `Incompatible assignment: cannot assign non-boolean literal to 'boolean ${name}'.`,
          rawLines,
          'Assign true, false, or a boolean expression.',
        ),
      );
      return;
    }
  }

  if (targetType === 'char') {
    if (/^""$/.test(rhs) || /^(?:true|false)$/.test(rhs) || /^-?\d+\.\d+/.test(rhs)) {
      defects.push(
        makeDefect(
          'VAR05',
          lineNum,
          `Incompatible assignment: cannot assign this literal to 'char ${name}'.`,
          rawLines,
          "Use a single-quoted character literal such as 'a'.",
        ),
      );
      return;
    }
  }

  // Literal checks for VAR06 (unsafe narrowing conversion)
  if (WHOLE_TYPES.has(targetType) && /^-?\d+\.\d+[fFdD]?$/.test(rhs)) {
    defects.push(
      makeDefect(
        'VAR06',
        lineNum,
        `Unsafe conversion: floating-point literal assigned to '${targetType} ${name}'.`,
        rawLines,
        `Change '${name}' to double/float or use an integer literal.`,
      ),
    );
    return;
  }

  if (INT_TYPES.has(targetType) && /^-?\d+[lL]$/.test(rhs)) {
    defects.push(
      makeDefect(
        'VAR06',
        lineNum,
        `Unsafe conversion: long literal assigned to '${targetType} ${name}'.`,
        rawLines,
        `Change '${name}' to long or remove the L suffix.`,
      ),
    );
    return;
  }

  // Variable-to-variable checks
  const rhsVarMatch = rhs.match(/^([A-Za-z_]\w*)$/);
  if (rhsVarMatch) {
    const rhsInfo = scopedVars.get(rhsVarMatch[1]) ?? fields.get(rhsVarMatch[1]);
    if (rhsInfo) {
      if (
        (NUMERIC_TYPES.has(targetType) && (rhsInfo.type === 'String' || rhsInfo.type === 'boolean')) ||
        (targetType === 'String' && (NUMERIC_TYPES.has(rhsInfo.type) || rhsInfo.type === 'boolean')) ||
        (targetType === 'boolean' && rhsInfo.type !== 'boolean')
      ) {
        defects.push(
          makeDefect(
            'VAR05',
            lineNum,
            `Incompatible assignment: '${rhsInfo.type}' variable '${rhsInfo.name}' assigned to '${targetType} ${name}'.`,
            rawLines,
            `Ensure both sides have compatible types.`,
          ),
        );
      } else if (
        (WHOLE_TYPES.has(targetType) && FLOAT_TYPES.has(rhsInfo.type)) ||
        (INT_TYPES.has(targetType) && rhsInfo.type === 'long') ||
        (targetType === 'float' && rhsInfo.type === 'double')
      ) {
        defects.push(
          makeDefect(
            'VAR06',
            lineNum,
            `Unsafe conversion: '${rhsInfo.type}' variable '${rhsInfo.name}' assigned to narrower '${targetType} ${name}'.`,
            rawLines,
            `Use '${rhsInfo.type}' for '${name}' or explicitly convert after range checks.`,
          ),
        );
      }
    }
  }
}
