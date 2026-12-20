import type { Category } from '../core/types';
import { getById } from '../utils/dom';

export interface AppElements {
  // Input & toolbar
  codeInput: HTMLTextAreaElement;
  fileInput: HTMLInputElement;
  sampleSelect: HTMLSelectElement;
  fileNameLabel: HTMLSpanElement;
  autoAnalyzeToggle: HTMLInputElement;
  debounceDelayInput: HTMLInputElement;
  analyzeBtn: HTMLButtonElement;
  clearBtn: HTMLButtonElement;
  statusText: HTMLSpanElement;
  lineCountText: HTMLSpanElement;

  // Summary
  resultsSection: HTMLElement;
  scoreValue: HTMLSpanElement;
  scoreGrade: HTMLSpanElement;
  scoreBar: HTMLDivElement;
  totalDefects: HTMLDivElement;
  highCount: HTMLDivElement;
  mediumCount: HTMLDivElement;
  lowCount: HTMLDivElement;
  categoryBreakdown: HTMLDivElement;
  reportMeta: HTMLSpanElement;

  // Filters & view controls
  categoryFilter: HTMLSelectElement;
  severityFilter: HTMLSelectElement;
  searchFilter: HTMLInputElement;
  resetFiltersBtn: HTMLButtonElement;
  filteredCount: HTMLSpanElement;
  viewModeButtons: NodeListOf<HTMLButtonElement>;

  // Defects & Code view
  defectsContainer: HTMLDivElement;
  emptyDefects: HTMLDivElement;
  codeView: HTMLDivElement;
  selectedLineLabel: HTMLSpanElement;

  // Export & Rules tab
  exportHtmlBtn: HTMLButtonElement;
  exportJsonBtn: HTMLButtonElement;
  ruleCount: HTMLSpanElement;
  rulesSummaryStrip: HTMLDivElement;
  rulesSections: HTMLDivElement;
  categoryChipButtons: () => NodeListOf<HTMLButtonElement>;
  tabs: NodeListOf<HTMLButtonElement>;
  tabPanels: NodeListOf<HTMLElement>;
}

export function queryElements(): AppElements {
  return {
    codeInput: getById<HTMLTextAreaElement>('codeInput'),
    fileInput: getById<HTMLInputElement>('fileInput'),
    sampleSelect: getById<HTMLSelectElement>('sampleSelect'),
    fileNameLabel: getById<HTMLSpanElement>('fileNameLabel'),
    autoAnalyzeToggle: getById<HTMLInputElement>('autoAnalyze'),
    debounceDelayInput: getById<HTMLInputElement>('debounceDelay'),
    analyzeBtn: getById<HTMLButtonElement>('analyzeBtn'),
    clearBtn: getById<HTMLButtonElement>('clearBtn'),
    statusText: getById<HTMLSpanElement>('statusText'),
    lineCountText: getById<HTMLSpanElement>('lineCountText'),

    resultsSection: getById<HTMLElement>('resultsSection'),
    scoreValue: getById<HTMLSpanElement>('scoreValue'),
    scoreGrade: getById<HTMLSpanElement>('scoreGrade'),
    scoreBar: getById<HTMLDivElement>('scoreBar'),
    totalDefects: getById<HTMLDivElement>('totalDefects'),
    highCount: getById<HTMLDivElement>('highCount'),
    mediumCount: getById<HTMLDivElement>('mediumCount'),
    lowCount: getById<HTMLDivElement>('lowCount'),
    categoryBreakdown: getById<HTMLDivElement>('categoryBreakdown'),
    reportMeta: getById<HTMLSpanElement>('reportMeta'),

    categoryFilter: getById<HTMLSelectElement>('categoryFilter'),
    severityFilter: getById<HTMLSelectElement>('severityFilter'),
    searchFilter: getById<HTMLInputElement>('searchFilter'),
    resetFiltersBtn: getById<HTMLButtonElement>('resetFiltersBtn'),
    filteredCount: getById<HTMLSpanElement>('filteredCount'),
    viewModeButtons: document.querySelectorAll<HTMLButtonElement>('[data-view-mode]'),

    defectsContainer: getById<HTMLDivElement>('defectsContainer'),
    emptyDefects: getById<HTMLDivElement>('emptyDefects'),
    codeView: getById<HTMLDivElement>('codeView'),
    selectedLineLabel: getById<HTMLSpanElement>('selectedLineLabel'),

    exportHtmlBtn: getById<HTMLButtonElement>('exportHtmlBtn'),
    exportJsonBtn: getById<HTMLButtonElement>('exportJsonBtn'),
    ruleCount: getById<HTMLSpanElement>('ruleCount'),
    rulesSummaryStrip: getById<HTMLDivElement>('rulesSummaryStrip'),
    rulesSections: getById<HTMLDivElement>('rulesSections'),
    categoryChipButtons: () => document.querySelectorAll<HTMLButtonElement>('[data-cat-chip]'),
    tabs: document.querySelectorAll<HTMLButtonElement>('.tab'),
    tabPanels: document.querySelectorAll<HTMLElement>('.tab-panel'),
  };
}

export function getCategoryFilterValue(value: string): Category | 'ALL' {
  if (value === 'Syntax' || value === 'Variables' || value === 'Logic' || value === 'Quality') {
    return value;
  }
  return 'ALL';
}
