import { RULES } from '../core/rules';
import type { Category } from '../core/types';
import { escapeHtml } from '../utils/dom';
import { CATEGORIES, CATEGORY_LABELS } from '../utils/scoring';
import type { AppElements } from './elements';

export function renderRulesTab(
  elements: AppElements,
  activeCategory: string,
  onSelectCategory: (category: Category | 'ALL') => void,
): void {
  elements.ruleCount.textContent = String(RULES.length);

  // Summary / filter strip
  const allChip = `
    <button type="button" class="rule-filter-chip ${activeCategory === 'ALL' ? 'active' : ''}" data-rule-cat="ALL">
      All rules <strong>${RULES.length}</strong>
    </button>
  `;
  const catChips = CATEGORIES.map((category) => {
    const count = RULES.filter((r) => r.category === category).length;
    const active = activeCategory === category ? 'active' : '';
    return `
      <button type="button" class="rule-filter-chip ${active}" data-rule-cat="${category}">
        ${escapeHtml(category)} <strong>${count}</strong>
      </button>
    `;
  }).join('');

  elements.rulesSummaryStrip.innerHTML = allChip + catChips;
  elements.rulesSummaryStrip.querySelectorAll<HTMLButtonElement>('[data-rule-cat]').forEach((btn) => {
    btn.addEventListener('click', () => {
      onSelectCategory((btn.dataset.ruleCat as Category | 'ALL') || 'ALL');
    });
  });

  // Grouped rule sections
  const visibleCategories =
    activeCategory === 'ALL' ? CATEGORIES : CATEGORIES.filter((cat) => cat === activeCategory);

  elements.rulesSections.innerHTML = visibleCategories
    .map((category) => {
      const catRules = RULES.filter((r) => r.category === category);
      const rows = catRules
        .map(
          (r) => `
          <tr>
            <td><code>${escapeHtml(r.id)}</code></td>
            <td><span class="badge ${r.severity.toLowerCase()}">${r.severity}</span></td>
            <td><strong>${escapeHtml(r.title)}</strong></td>
            <td>${escapeHtml(r.description)}</td>
          </tr>
        `,
        )
        .join('');

      return `
        <section class="panel rules-group">
          <div class="panel-header">
            <h3>${escapeHtml(CATEGORY_LABELS[category])}</h3>
            <span class="group-pill">${catRules.length} ${catRules.length === 1 ? 'rule' : 'rules'}</span>
          </div>
          <div class="table-wrap rules-table-wrap">
            <table>
              <thead>
                <tr>
                  <th>Rule ID</th>
                  <th>Severity</th>
                  <th>Title</th>
                  <th>Description</th>
                </tr>
              </thead>
              <tbody>${rows}</tbody>
            </table>
          </div>
        </section>
      `;
    })
    .join('');
}
