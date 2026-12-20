import type { Category, Report } from '../core/types';
import { escapeHtml } from '../utils/dom';
import { CATEGORIES, CATEGORY_LABELS, getScoreMeta } from '../utils/scoring';
import type { AppElements } from './elements';

export function renderSummary(
  elements: AppElements,
  report: Report,
  activeCategory: string,
  onSelectCategory: (category: Category | 'ALL') => void,
): void {
  elements.resultsSection.classList.remove('hidden');

  const { summary } = report;
  const meta = getScoreMeta(summary.qualityScore);

  elements.scoreValue.textContent = String(summary.qualityScore);
  elements.scoreGrade.textContent = meta.label;
  elements.scoreGrade.className = `grade-pill ${meta.level}`;
  elements.scoreBar.style.width = `${summary.qualityScore}%`;
  elements.scoreBar.style.backgroundColor = meta.color;

  elements.totalDefects.textContent = String(summary.totalDefects);
  elements.highCount.textContent = String(summary.bySeverity.HIGH);
  elements.mediumCount.textContent = String(summary.bySeverity.MEDIUM);
  elements.lowCount.textContent = String(summary.bySeverity.LOW);

  const timeStr = new Date(report.timestamp).toLocaleTimeString([], {
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
  });
  elements.reportMeta.textContent = `${report.fileName} · ${report.totalLines} lines · analyzed at ${timeStr}`;

  renderCategoryBreakdown(elements, report, activeCategory, onSelectCategory);
}

export function renderCategoryBreakdown(
  elements: AppElements,
  report: Report,
  activeCategory: string,
  onSelectCategory: (category: Category | 'ALL') => void,
): void {
  const total = report.summary.totalDefects;

  elements.categoryBreakdown.innerHTML = CATEGORIES.map((category) => {
    const count = report.summary.byCategory[category];
    const pct = total > 0 ? Math.round((count / total) * 100) : 0;
    const isActive = activeCategory === category;

    return `
      <button
        type="button"
        class="cat-card ${isActive ? 'active' : ''}"
        data-cat-chip="${escapeHtml(category)}"
        aria-pressed="${String(isActive)}"
        title="Filter defects to ${escapeHtml(CATEGORY_LABELS[category])}"
      >
        <div class="cat-card-top">
          <span class="cat-name">${escapeHtml(category)}</span>
          <strong class="cat-count">${count}</strong>
        </div>
        <div class="cat-bar-bg">
          <div class="cat-bar-fill cat-${category.toLowerCase()}" style="width: ${pct}%"></div>
        </div>
        <div class="cat-pct">${pct}% of defects</div>
      </button>
    `;
  }).join('');

  elements.categoryChipButtons().forEach((btn) => {
    btn.addEventListener('click', () => {
      const cat = btn.dataset.catChip as Category;
      onSelectCategory(activeCategory === cat ? 'ALL' : cat);
    });
  });
}
