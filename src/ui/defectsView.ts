import type { Defect, DefectViewMode } from '../core/types';
import { escapeHtml } from '../utils/dom';
import { groupDefectsByCategory, groupDefectsBySeverity } from '../utils/scoring';
import type { AppElements } from './elements';

export interface DefectRowSelection {
  key: string;
  defect: Defect;
}

function defectKey(defect: Defect, idx: number): string {
  return `${defect.ruleId}:${defect.line}:${idx}`;
}

export function renderDefectsView(
  elements: AppElements,
  allDefects: Defect[],
  filteredDefects: Defect[],
  viewMode: DefectViewMode,
  selectedKey: string | null,
  onSelect: (selection: DefectRowSelection) => void,
): void {
  elements.defectsContainer.innerHTML = '';

  const total = allDefects.length;
  elements.filteredCount.textContent =
    total === 0 ? '' : `(showing ${filteredDefects.length} of ${total})`;

  if (filteredDefects.length === 0) {
    elements.emptyDefects.classList.remove('hidden');
    elements.emptyDefects.textContent =
      total === 0
        ? 'No defects detected! Clean code.'
        : 'No defects match the current filters.';
    return;
  }

  elements.emptyDefects.classList.add('hidden');

  if (viewMode === 'table') {
    elements.defectsContainer.appendChild(
      buildDefectsTable(filteredDefects, selectedKey, onSelect, 'all'),
    );
    return;
  }

  const groups =
    viewMode === 'category'
      ? groupDefectsByCategory(filteredDefects)
      : groupDefectsBySeverity(filteredDefects);

  const list = document.createElement('div');
  list.className = 'defect-groups';

  for (const group of groups) {
    const details = document.createElement('details');
    details.className = 'defect-group';
    details.open = true;

    const summary = document.createElement('summary');
    summary.className = 'defect-group-header';
    const badgeClass = viewMode === 'severity' ? `badge ${group.key.toLowerCase()}` : 'group-pill';
    summary.innerHTML = `
      <span class="group-title">${escapeHtml(group.label)}</span>
      <span class="${badgeClass}">${group.items.length} ${group.items.length === 1 ? 'issue' : 'issues'}</span>
    `;

    details.appendChild(summary);
    details.appendChild(buildDefectsTable(group.items, selectedKey, onSelect, group.key));
    list.appendChild(details);
  }

  elements.defectsContainer.appendChild(list);
}

function buildDefectsTable(
  defects: Defect[],
  selectedKey: string | null,
  onSelect: (selection: DefectRowSelection) => void,
  scopeKey: string,
): HTMLTableElement {
  const table = document.createElement('table');
  table.className = 'defects-table';
  table.innerHTML = `
    <thead>
      <tr>
        <th>Rule</th>
        <th>Category</th>
        <th>Severity</th>
        <th>Line</th>
        <th>Message</th>
        <th>Suggestion</th>
      </tr>
    </thead>
  `;

  const tbody = document.createElement('tbody');

  defects.forEach((defect, idx) => {
    const key = `${scopeKey}:${defectKey(defect, idx)}`;
    const tr = document.createElement('tr');
    tr.dataset.defectKey = key;
    if (selectedKey === key) tr.classList.add('selected');

    tr.innerHTML = `
      <td><code>${escapeHtml(defect.ruleId)}</code></td>
      <td>${escapeHtml(defect.category)}</td>
      <td><span class="badge ${defect.severity.toLowerCase()}">${defect.severity}</span></td>
      <td class="line-cell">${defect.line}</td>
      <td>${escapeHtml(defect.message)}</td>
      <td>${escapeHtml(defect.suggestion)}</td>
    `;

    tr.addEventListener('click', () => {
      document
        .querySelectorAll('.defects-table tbody tr.selected')
        .forEach((row) => row.classList.remove('selected'));
      tr.classList.add('selected');
      onSelect({ key, defect });
    });

    tbody.appendChild(tr);
  });

  table.appendChild(tbody);
  return table;
}
