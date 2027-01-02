import { INVOICE_PAPER } from "../../../components/invoice-paper";

const SPACER_ATTR = "data-export-pagebreak-spacer";

function relativeBounds(paper: HTMLElement, el: HTMLElement) {
  const paperRect = paper.getBoundingClientRect();
  const elRect = el.getBoundingClientRect();
  return {
    top: elRect.top - paperRect.top,
    bottom: elRect.bottom - paperRect.top,
    height: elRect.height,
  };
}

/** The Deductions heading counts as one unit with its first row. */
function unitBounds(paper: HTMLElement, unit: HTMLElement) {
  const bounds = relativeBounds(paper, unit);
  const firstRow = unit.nextElementSibling;
  if (
    !unit.hasAttribute("data-invoice-deductions-heading") ||
    !(firstRow instanceof HTMLElement)
  ) {
    return bounds;
  }
  const { bottom } = relativeBounds(paper, firstRow);
  return { top: bounds.top, bottom, height: bottom - bounds.top };
}

function pxPerInch(paper: HTMLElement) {
  return paper.getBoundingClientRect().width / INVOICE_PAPER.widthIn;
}

function collectKeepTogetherUnits(paper: HTMLElement): HTMLElement[] {
  const units: HTMLElement[] = [];

  const table = paper.querySelector<HTMLTableElement>("[data-invoice-table]");
  const headerRow = table?.querySelector<HTMLElement>("thead tr");
  if (headerRow) units.push(headerRow);

  paper
    .querySelectorAll<HTMLElement>("[data-invoice-table-row]")
    .forEach((row) => units.push(row));

  const deductions = paper.querySelector<HTMLElement>(
    "[data-invoice-deductions-heading]",
  );
  if (deductions) units.push(deductions);

  const totals = paper.querySelector<HTMLElement>("[data-invoice-totals]");
  if (totals) units.push(totals);

  const closing = paper.querySelector<HTMLElement>("[data-invoice-closing]");
  if (closing) units.push(closing);

  return units.sort(
    (a, b) => relativeBounds(paper, a).top - relativeBounds(paper, b).top,
  );
}

function insertSpacerBefore(el: HTMLElement, heightPx: number) {
  if (el instanceof HTMLTableRowElement) {
    const spacer = document.createElement("tr");
    spacer.setAttribute(SPACER_ATTR, "true");
    const cell = document.createElement("td");
    cell.colSpan = Math.max(el.cells.length, 1);
    cell.style.height = `${heightPx}px`;
    cell.style.padding = "0";
    cell.style.border = "none";
    cell.style.lineHeight = "0";
    cell.style.fontSize = "0";
    spacer.appendChild(cell);
    el.parentElement?.insertBefore(spacer, el);
    return;
  }

  const spacer = document.createElement("div");
  spacer.setAttribute(SPACER_ATTR, "true");
  spacer.style.height = `${heightPx}px`;
  spacer.style.width = "100%";
  spacer.style.flexShrink = "0";
  el.parentElement?.insertBefore(spacer, el);
}

/** Removes spacers inserted for PDF page-break alignment. */
export function clearExportPageBreaks(paper: HTMLElement) {
  paper
    .querySelectorAll(`[${SPACER_ATTR}]`)
    .forEach((node) => node.parentElement?.removeChild(node));
}

/**
 * Inserts spacers so Letter image slices do not cut through:
 * - individual table body rows (overflowing rows move to the next page)
 * - the Deductions heading and its first row (kept as one unit)
 * - the totals block (kept as one unit)
 * - the closing note + signing block (kept as one unit)
 *
 * Every page keeps the paper's top and bottom margin clear.
 */
export function applyExportPageBreaks(paper: HTMLElement) {
  clearExportPageBreaks(paper);

  const inch = pxPerInch(paper);
  if (inch <= 0) return;

  const pageH = INVOICE_PAPER.heightIn * inch;
  const margin = INVOICE_PAPER.marginYIn * inch;
  const continuationPageCapacity = pageH - margin * 2;
  const maxIterations = 200;

  for (let iteration = 0; iteration < maxIterations; iteration += 1) {
    const units = collectKeepTogetherUnits(paper);
    let inserted = false;

    for (const unit of units) {
      const { top, bottom, height } = unitBounds(paper, unit);
      const pageIndex = Math.floor(top / pageH);
      const pageTop = pageIndex * pageH;
      const pageBottom = pageTop + pageH;
      const minContentTop = pageIndex === 0 ? pageTop : pageTop + margin;

      // Keep content below the continuation-page top margin.
      if (pageIndex > 0 && top < minContentTop - 0.5) {
        const spacerHeight = minContentTop - top;
        if (spacerHeight >= 1) {
          insertSpacerBefore(unit, spacerHeight);
          inserted = true;
          break;
        }
      }

      // Units that cannot fit on a continuation page cannot be kept together.
      if (height > continuationPageCapacity - 1) continue;

      if (bottom > pageBottom - margin + 0.5) {
        const nextContentTop = pageBottom + margin;
        const spacerHeight = nextContentTop - top;
        if (spacerHeight >= 1) {
          insertSpacerBefore(unit, spacerHeight);
          inserted = true;
          break;
        }
      }
    }

    if (!inserted) break;
  }
}
