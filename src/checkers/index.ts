import type { Checker } from '../core/types';
import { check as checkLogic } from './logicChecker';
import { check as checkQuality } from './qualityChecker';
import { check as checkSyntax } from './syntaxChecker';
import { check as checkVariables } from './variableChecker';

/**
 * Ordered registry of all static analysis checkers run by `analyze()`.
 */
export const CHECKERS: readonly Checker[] = [
  { id: 'Syntax', check: checkSyntax },
  { id: 'Variables', check: checkVariables },
  { id: 'Logic', check: checkLogic },
  { id: 'Quality', check: checkQuality },
];
