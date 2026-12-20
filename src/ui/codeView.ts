import type { Defect, Severity } from '../core/types';
import { splitLines } from '../utils/javaHelpers';
import type { AppElements } from './elements';

export function renderCodeView(
  elements: AppElements,
  rawCode: string,
  defects: Defect[],
  highlightedLine: number | null,
): void {
  const lines = splitLines(rawCode);
  const worstByLine = new Map<number, Severity>();
  const rank: Record<Severity, number> = { HIGH: 3, MEDIUM: 2, LOW: 1 };

  for (const defect of defects) {
    const prev = worstByLine.get(defect.line);
    if (!prev || rank[defect.severity] > rank[prev]) {
      worstByLine.set(defect.line, defect.severity);
    }
  }

  elements.codeView.innerHTML = '';
  const fragment = document.createDocumentFragment();

  lines.forEach((lineText, idx) => {
    const lineNum = idx + 1;
    const row = document.createElement('div');
    row.className = 'code-line';
    row.dataset.line = String(lineNum);

    const sev = worstByLine.get(lineNum);
    if (sev) row.classList.add(`has-${sev.toLowerCase()}`);
    if (highlightedLine === lineNum) row.classList.add('highlighted');

    const numSpan = document.createElement('span');
    numSpan.className = 'ln';
    numSpan.textContent = String(lineNum);

    const textSpan = document.createElement('span');
    textSpan.textContent = lineText || ' ';

    row.appendChild(numSpan);
    row.appendChild(textSpan);
    fragment.appendChild(row);
  });

  elements.codeView.appendChild(fragment);
  elements.selectedLineLabel.textContent = 'Click a defect row to highlight its line';
}

export function highlightCodeLine(elements: AppElements, lineNum: number, ruleId: string): void {
  elements.codeView
    .querySelectorAll('.code-line.highlighted')
    .forEach((node) => node.classList.remove('highlighted'));

  const target = elements.codeView.querySelector<HTMLDivElement>(`.code-line[data-line="${lineNum}"]`);
  if (target) {
    target.classList.add('highlighted');
    target.scrollIntoView({ behavior: 'smooth', block: 'center' });
    elements.selectedLineLabel.textContent = `Line ${lineNum} (${ruleId})`;
  }
}
