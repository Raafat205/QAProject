import type { DefectViewMode, Report } from '../core/types';

export interface AppState {
  currentFileName: string;
  currentReport: Report | null;
  selectedDefectKey: string | null;
  highlightedLine: number | null;
  viewMode: DefectViewMode;
  activeRulesCategory: string;
}

export function createInitialState(): AppState {
  return {
    currentFileName: 'Untitled.java',
    currentReport: null,
    selectedDefectKey: null,
    highlightedLine: null,
    viewMode: 'table',
    activeRulesCategory: 'ALL',
  };
}
