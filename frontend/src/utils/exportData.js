import * as XLSX from 'xlsx';
import { jsPDF } from 'jspdf';
import autoTable from 'jspdf-autotable';

function formatCsvCell(value) {
  if (value == null) return '';
  const str = String(value);
  if (/[",\n\r]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

/**
 * Exporte des données tabulaires au format CSV téléchargeable.
 */
export function exportToCsv(filename, headers, rows) {
  const csvLines = [
    headers.map(formatCsvCell).join(','),
    ...rows.map((row) => row.map(formatCsvCell).join(',')),
  ];
  const blob = new Blob([csvLines.join('\n')], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  link.click();
  URL.revokeObjectURL(url);
}

/**
 * Exporte des données tabulaires au format Excel (.xlsx) avec largeurs de colonnes ajustées.
 */
export function exportToExcel(filename, sheetName, headers, rows) {
  const sheetData = [headers, ...rows];
  const worksheet = XLSX.utils.aoa_to_sheet(sheetData);
  worksheet['!cols'] = headers.map((header, colIndex) => {
    const maxLen = sheetData.reduce((acc, row) => {
      const len = row[colIndex] == null ? 0 : String(row[colIndex]).length;
      return Math.max(acc, len);
    }, String(header).length);
    return { wch: Math.min(Math.max(maxLen + 2, 10), 40) };
  });

  const workbook = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(workbook, worksheet, sheetName);
  XLSX.writeFile(workbook, filename);
}

/**
 * Exporte des données tabulaires au format PDF avec tableau mis en forme.
 */
export function exportToPdf(filename, title, headers, rows) {
  const doc = new jsPDF({ orientation: headers.length > 5 ? 'landscape' : 'portrait' });
  doc.setFontSize(13);
  doc.text(title, 14, 15);
  doc.setFontSize(9);
  doc.setTextColor(100);
  doc.text(`Généré le ${new Date().toLocaleString('fr-FR')} — ${rows.length} ligne(s)`, 14, 21);

  autoTable(doc, {
    head: [headers],
    body: rows.map((row) => row.map((cell) => (cell == null ? '' : String(cell)))),
    startY: 26,
    styles: { fontSize: 8, cellPadding: 2.5 },
    headStyles: { fillColor: [37, 99, 235], textColor: 255, fontStyle: 'bold' },
    alternateRowStyles: { fillColor: [248, 250, 252] },
  });

  doc.save(filename);
}
