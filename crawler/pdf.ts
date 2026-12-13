import { getDocumentProxy } from 'unpdf';

export interface Cell {
  x: number;
  text: string;
}

export interface Row {
  /** Distance from the bottom of the page (PDF coordinates). */
  y: number;
  /** Cells sorted by x. */
  cells: Cell[];
}

/**
 * Reads the text of a PDF as rows per page. Text items whose baselines are at most `tolerance` apart form one row
 * (bold numbers in the WSV lists sit a pixel lower than the names next to them). Rows run top to bottom.
 */
export async function pdfRows(bytes: Uint8Array, tolerance = 3): Promise<Row[][]> {
  const pdf = await getDocumentProxy(bytes, { verbosity: 0 });
  const pages: Row[][] = [];
  for (let p = 1; p <= pdf.numPages; p++) {
    const page = await pdf.getPage(p);
    const { items } = await page.getTextContent();
    const cells = items
      .flatMap((it) => ('str' in it && it.str.trim() ? [{ x: it.transform[4] as number, y: it.transform[5] as number, text: it.str.trim() }] : []))
      .sort((a, b) => b.y - a.y || a.x - b.x);
    const rows: Row[] = [];
    for (const c of cells) {
      const row = rows[rows.length - 1];
      if (row && row.y - c.y <= tolerance) row.cells.push({ x: c.x, text: c.text });
      else rows.push({ y: c.y, cells: [{ x: c.x, text: c.text }] });
    }
    for (const row of rows) row.cells.sort((a, b) => a.x - b.x);
    pages.push(rows);
  }
  return pages;
}
