export type Category = 'Syntax' | 'Variables' | 'Logic' | 'Quality';

export type Severity = 'HIGH' | 'MEDIUM' | 'LOW';

export type DefectViewMode = 'table' | 'category' | 'severity';

export type AnalysisStatus = 'idle' | 'typing' | 'analyzing' | 'done';

export interface RuleDefinition {
  id: string;
  category: Category;
  severity: Severity;
  title: string;
  description: string;
}

export interface Defect {
  ruleId: string;
  category: Category;
  severity: Severity;
  line: number;
  message: string;
  snippet: string;
  suggestion: string;
}

export interface ReportSummary {
  totalDefects: number;
  byCategory: Record<Category, number>;
  bySeverity: Record<Severity, number>;
  qualityScore: number;
}

export interface Report {
  fileName: string;
  timestamp: string;
  totalLines: number;
  summary: ReportSummary;
  defects: Defect[];
}

/**
 * Shared context passed to every checker.
 * Keeps original lines (for snippets/comments/types) aligned 1-to-1 with cleaned lines.
 */
export interface CleanedCode {
  /** Original source lines (index 0 = line 1). */
  rawLines: string[];
  /** Lines with comments stripped and string/char contents emptied (line numbers preserved). */
  cleanLines: string[];
  /** Lines where a block comment or Javadoc comment was present. */
  commentLines: Set<number>;
  /** Unclosed string/char quotes and unterminated block comments found while cleaning. */
  lexicalIssues: Defect[];
}

export interface Checker {
  id: Category;
  check: (cleaned: CleanedCode) => Defect[];
}
