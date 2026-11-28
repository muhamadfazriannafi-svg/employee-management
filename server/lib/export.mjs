/**
 * Export serialisation for the employee table.
 *
 * This is the server twin of the former `employee-export.service.ts`: same
 * column order and formatting, but the file is built and streamed by the BFF
 * instead of in the browser.
 */

import { createXlsx } from './xlsx.mjs';

export const EXPORT_COLUMNS = [
  { header: 'Username', value: (row) => row.username, width: 22 },
  { header: 'First Name', value: (row) => row.firstName, width: 18 },
  { header: 'Last Name', value: (row) => row.lastName, width: 18 },
  { header: 'Email', value: (row) => row.email, width: 30 },
  { header: 'Birth Date', value: (row) => row.birthDate, width: 14 },
  { header: 'Basic Salary', value: (row) => row.basicSalary, width: 16, numeric: true },
  { header: 'Status', value: (row) => row.status, width: 12 },
  { header: 'Group', value: (row) => row.group, width: 20 },
  { header: 'Description', value: (row) => row.description, width: 52 },
];

/** RFC 4180 escaping, plus a guard against spreadsheet formula injection. */
function csvValue(value) {
  let text = String(value);

  if (typeof value === 'string' && /^[=+\-@\t\r]/.test(text)) {
    text = `'${text}`;
  }

  if (/[",\r\n]/.test(text)) {
    return `"${text.replace(/"/g, '""')}"`;
  }

  return text;
}

/**
 * Standard comma-separated CSV with a UTF-8 BOM so Excel keeps accented
 * characters intact. Salary stays numeric for calculations.
 */
export function toCsv(rows) {
  const header = EXPORT_COLUMNS.map((column) => csvValue(column.header)).join(',');
  const lines = rows.map((row) =>
    EXPORT_COLUMNS.map((column) => csvValue(column.value(row))).join(','),
  );
  return `\uFEFF${[header, ...lines].join('\r\n')}\r\n`;
}

/** @returns {Uint8Array} */
export function toXlsx(rows, now = new Date()) {
  return createXlsx({ sheetName: 'Employees', columns: EXPORT_COLUMNS, rows }, now);
}

/** `employees-2026-11-28.xlsx` */
export function exportFileName(format, now = new Date()) {
  const month = String(now.getMonth() + 1).padStart(2, '0');
  const day = String(now.getDate()).padStart(2, '0');
  return `employees-${now.getFullYear()}-${month}-${day}.${format}`;
}
