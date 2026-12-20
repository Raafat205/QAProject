import type { Report } from '../core/types';
import { escapeHtml, triggerDownload } from '../utils/dom';
import { CATEGORIES, CATEGORY_LABELS, getScoreMeta, groupDefectsByCategory } from '../utils/scoring';

function safeBaseName(fileName: string): string {
  return fileName.replace(/\.java$/i, '').replace(/[^a-zA-Z0-9_-]/g, '_') || 'report';
}

/**
 * Builds a structured, self-contained HTML report string from a Report object.
 * Includes executive KPIs, category breakdown bars, and defects grouped by category.
 */
export function buildHtmlReport(report: Report): string {
  const { summary } = report;
  const meta = getScoreMeta(summary.qualityScore);
  const total = summary.totalDefects;

  const breakdownRows = CATEGORIES.map((category) => {
    const count = summary.byCategory[category];
    const pct = total > 0 ? Math.round((count / total) * 100) : 0;
    return `
      <tr>
        <td><strong>${escapeHtml(CATEGORY_LABELS[category])}</strong></td>
        <td style="width:80px">${count}</td>
        <td style="width:80px">${pct}%</td>
        <td>
          <div class="bar-bg"><div class="bar-fill cat-${category.toLowerCase()}" style="width:${pct}%"></div></div>
        </td>
      </tr>`;
  }).join('');

  const groupedSections = groupDefectsByCategory(report.defects)
    .map((group) => {
      const rows = group.items
        .map(
          (d) => `
          <tr>
            <td><code>${escapeHtml(d.ruleId)}</code></td>
            <td><span class="badge ${d.severity.toLowerCase()}">${d.severity}</span></td>
            <td>${d.line}</td>
            <td>${escapeHtml(d.message)}${d.snippet ? `<pre>${escapeHtml(d.snippet)}</pre>` : ''}</td>
            <td>${escapeHtml(d.suggestion)}</td>
          </tr>`,
        )
        .join('');

      return `
      <section class="group">
        <div class="group-header">
          <h2>${escapeHtml(group.label)}</h2>
          <span class="pill">${group.items.length} ${group.items.length === 1 ? 'issue' : 'issues'}</span>
        </div>
        <table>
          <thead><tr><th>Rule</th><th>Severity</th><th>Line</th><th>Message</th><th>Suggestion</th></tr></thead>
          <tbody>${rows}</tbody>
        </table>
      </section>`;
    })
    .join('');

  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <title>Code Quality Report — ${escapeHtml(report.fileName)}</title>
  <style>
    body { font-family: system-ui, -apple-system, Segoe UI, Roboto, sans-serif; margin: 28px auto; max-width: 1120px; padding: 0 20px; color: #0f172a; background: #f8fafc; line-height: 1.45; }
    header { display: flex; justify-content: space-between; align-items: flex-start; gap: 16px; flex-wrap: wrap; margin-bottom: 20px; }
    h1 { margin: 0 0 4px; font-size: 24px; }
    h2 { margin: 0; font-size: 16px; }
    .meta { color: #64748b; font-size: 13px; }
    .grade { display: inline-block; padding: 6px 14px; border-radius: 999px; font-size: 13px; font-weight: 700; color: #fff; background: ${meta.color}; }
    .cards { display: grid; grid-template-columns: repeat(auto-fit, minmax(150px, 1fr)); gap: 12px; margin-bottom: 20px; }
    .card { background: #fff; border: 1px solid #e2e8f0; border-radius: 10px; padding: 14px 16px; }
    .card .label { font-size: 12px; color: #64748b; }
    .card .val { font-size: 26px; font-weight: 700; margin-top: 4px; }
    .section { background: #fff; border: 1px solid #e2e8f0; border-radius: 10px; padding: 16px; margin-bottom: 18px; }
    .group { background: #fff; border: 1px solid #e2e8f0; border-radius: 10px; overflow: hidden; margin-bottom: 16px; }
    .group-header { display: flex; justify-content: space-between; align-items: center; padding: 12px 16px; background: #f1f5f9; border-bottom: 1px solid #e2e8f0; }
    .pill { font-size: 12px; font-weight: 600; color: #334155; background: #e2e8f0; padding: 2px 10px; border-radius: 999px; }
    table { width: 100%; border-collapse: collapse; font-size: 13px; }
    th, td { padding: 10px 14px; border-bottom: 1px solid #e2e8f0; text-align: left; vertical-align: top; }
    tr:last-child td { border-bottom: none; }
    th { background: #f8fafc; font-weight: 600; color: #334155; }
    code { background: #f1f5f9; padding: 1px 6px; border-radius: 4px; font-size: 12px; }
    pre { margin: 6px 0 0; padding: 6px 8px; background: #f8fafc; border: 1px solid #e2e8f0; border-radius: 6px; font-size: 12px; overflow-x: auto; }
    .bar-bg { height: 8px; background: #e2e8f0; border-radius: 999px; overflow: hidden; margin-top: 6px; }
    .bar-fill { height: 100%; border-radius: 999px; }
    .cat-syntax { background: #dc2626; }
    .cat-variables { background: #7c3aed; }
    .cat-logic { background: #d97706; }
    .cat-quality { background: #2563eb; }
    .badge { display: inline-block; padding: 2px 8px; border-radius: 999px; font-size: 11px; font-weight: 700; color: #fff; }
    .badge.high { background: #dc2626; }
    .badge.medium { background: #d97706; }
    .badge.low { background: #2563eb; }
    .empty { padding: 24px; text-align: center; color: #16a34a; font-weight: 600; background: #fff; border: 1px solid #e2e8f0; border-radius: 10px; }
  </style>
</head>
<body>
  <header>
    <div>
      <h1>Automated Code Quality Report</h1>
      <div class="meta">File: <strong>${escapeHtml(report.fileName)}</strong> &middot; Lines: ${report.totalLines} &middot; Generated: ${escapeHtml(new Date(report.timestamp).toLocaleString())}</div>
    </div>
    <span class="grade">${escapeHtml(meta.label)} (${summary.qualityScore}/100)</span>
  </header>

  <div class="cards">
    <div class="card"><div class="label">Quality Score</div><div class="val" style="color:${meta.color}">${summary.qualityScore}/100</div></div>
    <div class="card"><div class="label">Total Defects</div><div class="val">${summary.totalDefects}</div></div>
    <div class="card"><div class="label">HIGH (-5 pts)</div><div class="val" style="color:#dc2626">${summary.bySeverity.HIGH}</div></div>
    <div class="card"><div class="label">MEDIUM (-3 pts)</div><div class="val" style="color:#d97706">${summary.bySeverity.MEDIUM}</div></div>
    <div class="card"><div class="label">LOW (-1 pt)</div><div class="val" style="color:#2563eb">${summary.bySeverity.LOW}</div></div>
  </div>

  <section class="section">
    <h2 style="margin-bottom:10px">Category Breakdown</h2>
    <table>
      <thead><tr><th>Category</th><th>Count</th><th>Share</th><th>Distribution</th></tr></thead>
      <tbody>${breakdownRows}</tbody>
    </table>
  </section>

  ${groupedSections || '<div class="empty">No defects detected! Clean code.</div>'}
</body>
</html>`;
}

export function downloadHtmlReport(report: Report): void {
  const html = buildHtmlReport(report);
  triggerDownload(html, `${safeBaseName(report.fileName)}-report.html`, 'text/html;charset=utf-8');
}

export function downloadJsonReport(report: Report): void {
  const json = JSON.stringify(report, null, 2);
  triggerDownload(json, `${safeBaseName(report.fileName)}-report.json`, 'application/json;charset=utf-8');
}
