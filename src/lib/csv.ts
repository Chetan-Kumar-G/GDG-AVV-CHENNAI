// Spreadsheets run cells that start with = + - @ as formulas, and these values were typed by
// strangers, so such cells get a leading apostrophe.
function cell(v: string) {
  // A "+91 98765 43210" style phone number is only digits, so it can stay as typed.
  const safe = /^[=+\-@\t\r]/.test(v) && !/^\+\d[\d ]*$/.test(v) ? `'${v}` : v;
  return `"${safe.replace(/"/g, '""')}"`;
}

export const toCsv = (rows: string[][]) => rows.map((r) => r.map(cell).join(",")).join("\r\n");
