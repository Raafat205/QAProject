import { CHECKERS } from '../checkers';
import { SEVERITY_PENALTY, sortDefects } from '../utils/scoring';
import { cleanCode } from './cleaner';
import type { Category, Defect, Report, Severity } from './types';

/**
 * Pure analysis entry point.
 * Cleans the Java source, runs all registered checkers, sorts defects by line number,
 * computes category/severity counts and quality score (100 - penalties, min 0).
 * Never throws; invalid or empty input returns an empty report.
 */
export function analyze(code: string, fileName = 'Untitled.java'): Report {
  const safeName = typeof fileName === 'string' && fileName.trim() ? fileName.trim() : 'Untitled.java';
  const timestamp = new Date().toISOString();

  if (typeof code !== 'string' || code.trim().length === 0) {
    return buildReport(safeName, timestamp, 0, []);
  }

  try {
    const cleaned = cleanCode(code);
    const rawDefects: Defect[] = CHECKERS.flatMap((checker) => checker.check(cleaned));
    const defects = sortDefects(rawDefects);
    const nonEmptyCodeLines = cleaned.cleanLines.filter((line) => line.trim().length > 0).length;
    const syn05Lines = new Set(defects.filter((d) => d.ruleId === 'SYN05').map((d) => d.line));
    const isEntirelyInvalid = nonEmptyCodeLines > 0 && syn05Lines.size >= nonEmptyCodeLines;
    return buildReport(safeName, timestamp, cleaned.rawLines.length, defects, isEntirelyInvalid);
  } catch {
    return buildReport(safeName, timestamp, 0, [], false);
  }
}

function buildReport(
  fileName: string,
  timestamp: string,
  totalLines: number,
  defects: Defect[],
  isEntirelyInvalid = false,
): Report {
  const byCategory: Record<Category, number> = {
    Syntax: 0,
    Variables: 0,
    Logic: 0,
    Quality: 0,
  };
  const bySeverity: Record<Severity, number> = {
    HIGH: 0,
    MEDIUM: 0,
    LOW: 0,
  };

  let penalty = 0;
  for (const defect of defects) {
    byCategory[defect.category]++;
    bySeverity[defect.severity]++;
    penalty += SEVERITY_PENALTY[defect.severity];
  }

  return {
    fileName,
    timestamp,
    totalLines,
    summary: {
      totalDefects: defects.length,
      byCategory,
      bySeverity,
      qualityScore: isEntirelyInvalid ? 0 : Math.max(0, 100 - penalty),
    },
    defects,
  };
}
