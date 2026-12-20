import type { Category, Defect, Severity } from '../core/types';

export const CATEGORIES: readonly Category[] = ['Syntax', 'Variables', 'Logic', 'Quality'];

export const SEVERITIES: readonly Severity[] = ['HIGH', 'MEDIUM', 'LOW'];

export const CATEGORY_LABELS: Record<Category, string> = {
  Syntax: 'Syntax & Compilation',
  Variables: 'Variable & Data Handling',
  Logic: 'Logic & Programming',
  Quality: 'Code Quality & Maintainability',
};

export const SEVERITY_PENALTY: Record<Severity, number> = {
  HIGH: 5,
  MEDIUM: 3,
  LOW: 1,
};

export const SEVERITY_ORDER: Record<Severity, number> = {
  HIGH: 0,
  MEDIUM: 1,
  LOW: 2,
};

export interface ScoreMeta {
  label: string;
  color: string;
  level: 'good' | 'fair' | 'poor';
}

export function getScoreMeta(score: number): ScoreMeta {
  if (score >= 85) {
    return { label: 'Excellent', color: '#16a34a', level: 'good' };
  }
  if (score >= 70) {
    return { label: 'Good', color: '#16a34a', level: 'good' };
  }
  if (score >= 50) {
    return { label: 'Fair', color: '#d97706', level: 'fair' };
  }
  return { label: 'Needs Work', color: '#dc2626', level: 'poor' };
}

/** Sorts defects by line number, then severity (HIGH first), then rule ID. */
export function sortDefects(defects: Defect[]): Defect[] {
  return [...defects].sort((a, b) => {
    if (a.line !== b.line) return a.line - b.line;
    if (SEVERITY_ORDER[a.severity] !== SEVERITY_ORDER[b.severity]) {
      return SEVERITY_ORDER[a.severity] - SEVERITY_ORDER[b.severity];
    }
    return a.ruleId.localeCompare(b.ruleId);
  });
}

export function groupDefectsByCategory(defects: Defect[]): Array<{ key: Category; label: string; items: Defect[] }> {
  return CATEGORIES.map((category) => ({
    key: category,
    label: CATEGORY_LABELS[category],
    items: defects.filter((d) => d.category === category),
  })).filter((group) => group.items.length > 0);
}

export function groupDefectsBySeverity(defects: Defect[]): Array<{ key: Severity; label: string; items: Defect[] }> {
  const labels: Record<Severity, string> = {
    HIGH: 'High Severity (-5 pts each)',
    MEDIUM: 'Medium Severity (-3 pts each)',
    LOW: 'Low Severity (-1 pt each)',
  };
  return SEVERITIES.map((severity) => ({
    key: severity,
    label: labels[severity],
    items: defects.filter((d) => d.severity === severity),
  })).filter((group) => group.items.length > 0);
}
