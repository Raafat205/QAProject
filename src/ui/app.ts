import { analyze } from '../core/analyzer';
import type { AnalysisStatus, Category, Defect, DefectViewMode } from '../core/types';
import { SAMPLE_ENTRIES, SAMPLES } from '../data/samples';
import { debounce } from '../utils/dom';
import { splitLines } from '../utils/javaHelpers';
import { highlightCodeLine, renderCodeView } from './codeView';
import { renderDefectsView } from './defectsView';
import { getCategoryFilterValue, queryElements } from './elements';
import { downloadHtmlReport, downloadJsonReport } from './reportExport';
import { renderRulesTab } from './rulesView';
import { createInitialState } from './state';
import { renderCategoryBreakdown, renderSummary } from './summaryView';

/**
 * Bootstraps the interactive browser UI, connecting state, views, and DOM events.
 */
export function initApp(): void {
  const elements = queryElements();
  const state = createInitialState();
  let debouncedAnalyze = buildDebouncedAnalyzer();

  function buildDebouncedAnalyzer(): () => void {
    const raw = Number(elements.debounceDelayInput.value);
    const delay = Number.isFinite(raw) && raw >= 100 ? raw : 600;
    return debounce(runAnalysis, delay);
  }

  function populateSamples(): void {
    const options = SAMPLE_ENTRIES.map((sample) => {
      const option = document.createElement('option');
      option.value = sample.id;
      option.textContent = sample.label;
      return option;
    });
    elements.sampleSelect.append(...options);
  }

  function setStatus(text: string, status: AnalysisStatus): void {
    elements.statusText.textContent = text;
    elements.statusText.className = `status ${status}`;
  }

  function updateLineCount(): void {
    const text = elements.codeInput.value;
    const count = text.length === 0 ? 0 : splitLines(text).length;
    elements.lineCountText.textContent = `${count} ${count === 1 ? 'line' : 'lines'}`;
  }

  function clearResults(): void {
    state.currentReport = null;
    state.selectedDefectKey = null;
    state.highlightedLine = null;
    elements.resultsSection.classList.add('hidden');
    setStatus('Ready — paste Java code, upload a file, or pick a sample.', 'idle');
  }

  function getFilteredDefects(): Defect[] {
    if (!state.currentReport) return [];
    const cat = elements.categoryFilter.value;
    const sev = elements.severityFilter.value;
    const query = elements.searchFilter.value.trim().toLowerCase();

    return state.currentReport.defects.filter((d) => {
      if (cat !== 'ALL' && d.category !== cat) return false;
      if (sev !== 'ALL' && d.severity !== sev) return false;
      if (query) {
        const haystack = `${d.ruleId} ${d.category} ${d.message} ${d.suggestion} ${d.snippet}`.toLowerCase();
        if (!haystack.includes(query)) return false;
      }
      return true;
    });
  }

  function applyCategorySelection(category: Category | 'ALL'): void {
    elements.categoryFilter.value = category;
    refreshDefectsAndBreakdown();
  }

  function refreshDefectsAndBreakdown(): void {
    if (!state.currentReport) return;
    renderCategoryBreakdown(
      elements,
      state.currentReport,
      elements.categoryFilter.value,
      applyCategorySelection,
    );
    renderDefectsView(
      elements,
      state.currentReport.defects,
      getFilteredDefects(),
      state.viewMode,
      state.selectedDefectKey,
      ({ key, defect }) => {
        state.selectedDefectKey = key;
        state.highlightedLine = defect.line;
        highlightCodeLine(elements, defect.line, defect.ruleId);
      },
    );
  }

  function runAnalysis(): void {
    const code = elements.codeInput.value;
    if (!code.trim()) {
      clearResults();
      return;
    }

    setStatus('Analyzing...', 'analyzing');
    const report = analyze(code, state.currentFileName);
    state.currentReport = report;
    state.selectedDefectKey = null;
    state.highlightedLine = null;

    renderSummary(elements, report, elements.categoryFilter.value, applyCategorySelection);
    refreshDefectsAndBreakdown();
    renderCodeView(elements, code, report.defects, state.highlightedLine);

    const timeStr = new Date().toLocaleTimeString([], {
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
    });
    setStatus(`Up to date (${timeStr})`, 'done');
  }

  function refreshRulesTab(category: Category | 'ALL' = 'ALL'): void {
    state.activeRulesCategory = category;
    renderRulesTab(elements, state.activeRulesCategory, refreshRulesTab);
  }

  // --- Event wiring ---

  // Tabs
  elements.tabs.forEach((btn) => {
    btn.addEventListener('click', () => {
      const target = btn.dataset.tab;
      elements.tabs.forEach((t) => {
        t.classList.toggle('active', t === btn);
        t.setAttribute('aria-selected', String(t === btn));
      });
      elements.tabPanels.forEach((panel) => {
        panel.classList.toggle('active', panel.id === `tab-${target}`);
      });
    });
  });

  // View mode toggle (table | category | severity)
  elements.viewModeButtons.forEach((btn) => {
    btn.addEventListener('click', () => {
      const mode = btn.dataset.viewMode as DefectViewMode;
      state.viewMode = mode;
      elements.viewModeButtons.forEach((b) => {
        const isActive = b === btn;
        b.classList.toggle('active', isActive);
        b.setAttribute('aria-pressed', String(isActive));
      });
      refreshDefectsAndBreakdown();
    });
  });

  // Typing with debounce
  elements.codeInput.addEventListener('input', () => {
    updateLineCount();
    if (!elements.codeInput.value.trim()) {
      clearResults();
      return;
    }
    if (elements.autoAnalyzeToggle.checked) {
      setStatus('Typing...', 'typing');
      debouncedAnalyze();
    } else {
      setStatus('Auto-analyze is off — click Analyze to refresh.', 'idle');
    }
  });

  elements.debounceDelayInput.addEventListener('change', () => {
    debouncedAnalyze = buildDebouncedAnalyzer();
  });

  elements.analyzeBtn.addEventListener('click', runAnalysis);

  elements.clearBtn.addEventListener('click', () => {
    elements.codeInput.value = '';
    elements.sampleSelect.value = '';
    state.currentFileName = 'Untitled.java';
    elements.fileNameLabel.textContent = state.currentFileName;
    updateLineCount();
    clearResults();
  });

  // File upload
  elements.fileInput.addEventListener('change', () => {
    const file = elements.fileInput.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      state.currentFileName = file.name;
      elements.fileNameLabel.textContent = state.currentFileName;
      elements.sampleSelect.value = '';
      elements.codeInput.value = typeof reader.result === 'string' ? reader.result : '';
      updateLineCount();
      runAnalysis();
    };
    reader.readAsText(file);
    elements.fileInput.value = '';
  });

  // Sample dropdown
  elements.sampleSelect.addEventListener('change', () => {
    const key = elements.sampleSelect.value;
    if (!key || !(key in SAMPLES)) return;
    state.currentFileName = `${key}.java`;
    elements.fileNameLabel.textContent = state.currentFileName;
    elements.codeInput.value = SAMPLES[key];
    updateLineCount();
    runAnalysis();
  });

  // Filters
  elements.categoryFilter.addEventListener('change', () => {
    elements.categoryFilter.value = getCategoryFilterValue(elements.categoryFilter.value);
    refreshDefectsAndBreakdown();
  });
  elements.severityFilter.addEventListener('change', refreshDefectsAndBreakdown);
  elements.searchFilter.addEventListener('input', refreshDefectsAndBreakdown);

  elements.resetFiltersBtn.addEventListener('click', () => {
    elements.categoryFilter.value = 'ALL';
    elements.severityFilter.value = 'ALL';
    elements.searchFilter.value = '';
    refreshDefectsAndBreakdown();
  });

  // Exports
  elements.exportHtmlBtn.addEventListener('click', () => {
    if (state.currentReport) downloadHtmlReport(state.currentReport);
  });
  elements.exportJsonBtn.addEventListener('click', () => {
    if (state.currentReport) downloadJsonReport(state.currentReport);
  });

  // Initial setup
  populateSamples();
  refreshRulesTab('ALL');
  updateLineCount();
}
