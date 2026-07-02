function escapeCsvValue(value) {
  if (value === null || value === undefined) return '';
  const str = String(value);
  if (/[",\n\r]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

function toCsv(rows, columns) {
  const header = columns.map((col) => escapeCsvValue(col.label)).join(',');
  const lines = rows.map((row) =>
    columns.map((col) => escapeCsvValue(row[col.key])).join(',')
  );
  return [header, ...lines].join('\r\n') + '\r\n';
}

module.exports = { toCsv };
