import type { Defect, RuleDefinition } from './types';

/**
 * Single source of truth for every rule the checker supports.
 * Used by both the checkers (to construct defects consistently) and the UI "Rules" tab.
 */
export const RULES: RuleDefinition[] = [
  // 1. Syntax and Compilation
  {
    id: 'SYN01',
    category: 'Syntax',
    severity: 'HIGH',
    title: 'Missing semicolon',
    description: 'Statements such as declarations, assignments, returns, and calls should end with a semicolon (;).',
  },
  {
    id: 'SYN02',
    category: 'Syntax',
    severity: 'HIGH',
    title: 'Unclosed delimiter',
    description: 'Parentheses (), brackets [], and braces {} must be properly paired and closed.',
  },
  {
    id: 'SYN03',
    category: 'Syntax',
    severity: 'HIGH',
    title: 'Unclosed quote or block comment',
    description: 'String literals ("), character literals (\'), and block comments (/* ... */) must be closed.',
  },
  {
    id: 'SYN04',
    category: 'Syntax',
    severity: 'HIGH',
    title: 'Invalid declaration',
    description: 'Detects identifiers starting with a digit, methods missing a return type, and reserved words used as names.',
  },
  {
    id: 'SYN05',
    category: 'Syntax',
    severity: 'HIGH',
    title: 'Invalid or unrecognized syntax',
    description: 'Lines containing plain text or statements that are not valid Java syntax.',
  },

  // 2. Variable and Data Handling
  {
    id: 'VAR01',
    category: 'Variables',
    severity: 'MEDIUM',
    title: 'Unused local variable',
    description: 'Local variables that are declared inside a method but never read afterward.',
  },
  {
    id: 'VAR02',
    category: 'Variables',
    severity: 'HIGH',
    title: 'Undefined variable',
    description: 'Lowercase identifiers used without a matching declaration, field, parameter, keyword, or class name.',
  },
  {
    id: 'VAR03',
    category: 'Variables',
    severity: 'HIGH',
    title: 'Uninitialized variable',
    description: 'Local variables declared without an initial value and read before being assigned.',
  },
  {
    id: 'VAR04',
    category: 'Variables',
    severity: 'LOW',
    title: 'Unused field or parameter',
    description: 'Private class fields or method parameters that are declared but never used.',
  },
  {
    id: 'VAR05',
    category: 'Variables',
    severity: 'HIGH',
    title: 'Incorrect variable type',
    description: 'Assigning an incompatible literal type (e.g., String to int, int to String, number to boolean).',
  },
  {
    id: 'VAR06',
    category: 'Variables',
    severity: 'MEDIUM',
    title: 'Unsafe type conversion',
    description: 'Narrowing conversions that may lose precision (double/long to int, floating literal to int, explicit narrowing cast).',
  },

  // 3. Logic and Programming
  {
    id: 'LOG01',
    category: 'Logic',
    severity: 'HIGH',
    title: 'Incorrect conditional expression',
    description: 'Assignment (=) inside if/while, comparing Strings with ==/!=, constant conditions like if (true), or self-comparison like x == x.',
  },
  {
    id: 'LOG02',
    category: 'Logic',
    severity: 'MEDIUM',
    title: 'Dead code',
    description: 'Unreachable statements placed immediately after return, break, continue, or throw inside the same block.',
  },
  {
    id: 'LOG03',
    category: 'Logic',
    severity: 'MEDIUM',
    title: 'Empty conditional branch or loop',
    description: 'Empty if/else/while/for bodies such as if (x) {}, if (x);, or empty else blocks.',
  },
  {
    id: 'LOG04',
    category: 'Logic',
    severity: 'HIGH',
    title: 'Infinite loop',
    description: 'Loops like while (true) or for (;;) that contain no break, return, or throw statement.',
  },
  {
    id: 'LOG05',
    category: 'Logic',
    severity: 'HIGH',
    title: 'Missing return statement',
    description: 'Non-void methods whose body does not contain a return statement.',
  },
  {
    id: 'LOG06',
    category: 'Logic',
    severity: 'HIGH',
    title: 'Incorrect loop condition',
    description: 'Off-by-one loop bounds such as i <= arr.length or inverted conditions like for (int i = 0; i > 10; i++).',
  },
  {
    id: 'LOG07',
    category: 'Logic',
    severity: 'HIGH',
    title: 'Possible division by zero',
    description: 'Division (/) or modulo (%) by literal 0 or by a variable assigned 0.',
  },

  // 4. Code Quality and Maintainability
  {
    id: 'QUA01',
    category: 'Quality',
    severity: 'LOW',
    title: 'Duplicate code block',
    description: 'The same sequence of 4 or more consecutive non-blank lines appears more than once.',
  },
  {
    id: 'QUA02',
    category: 'Quality',
    severity: 'LOW',
    title: 'Missing or insufficient comments',
    description: 'Public classes or methods without a preceding comment, or overall comment ratio below threshold.',
  },
  {
    id: 'QUA03',
    category: 'Quality',
    severity: 'LOW',
    title: 'Poor naming convention',
    description: 'Classes should be PascalCase, methods/variables camelCase, constants UPPER_SNAKE_CASE, and avoid single-letter names except i, j, k.',
  },
  {
    id: 'QUA04',
    category: 'Quality',
    severity: 'MEDIUM',
    title: 'Excessive nested conditions',
    description: 'Conditional blocks nested deeper than the allowed limit (3 levels).',
  },
  {
    id: 'QUA05',
    category: 'Quality',
    severity: 'MEDIUM',
    title: 'Function too long',
    description: 'Methods exceeding the maximum recommended length (30 lines).',
  },
  {
    id: 'QUA06',
    category: 'Quality',
    severity: 'MEDIUM',
    title: 'Too many function parameters',
    description: 'Methods declaring more than the maximum recommended parameters (5).',
  },
];

const RULE_MAP = new Map<string, RuleDefinition>(RULES.map((r) => [r.id, r]));

export function getRule(ruleId: string): RuleDefinition {
  const rule = RULE_MAP.get(ruleId);
  if (!rule) {
    throw new Error(`Unknown rule ID: ${ruleId}`);
  }
  return rule;
}

/**
 * Helper to create a Defect object using metadata from the rule catalog.
 */
export function makeDefect(
  ruleId: string,
  line: number,
  message: string,
  rawLines: string[],
  suggestion: string,
): Defect {
  const rule = getRule(ruleId);
  const snippet = (rawLines[line - 1] ?? '').trim();
  return {
    ruleId: rule.id,
    category: rule.category,
    severity: rule.severity,
    line: Math.max(1, line),
    message,
    snippet,
    suggestion,
  };
}
