const downloadFile = (content, filename, type = "application/json") => {
  const blob = new Blob([content], { type });
  const link = document.createElement("a");
  link.href = URL.createObjectURL(blob);
  link.download = filename;
  link.click();
  URL.revokeObjectURL(link.href);
};

const exportJSON = (data) => {
  downloadFile(JSON.stringify(data, null, 2), `financeflow-backup-${Date.now()}.json`);
};

const toCsv = (rows) => {
  if (!rows.length) return "";
  const headers = Object.keys(rows[0]);
  const escape = (value) => `"${String(value ?? "").replace(/"/g, '""')}"`;
  const lines = [headers.join(",")];
  rows.forEach((row) => {
    lines.push(headers.map((h) => escape(row[h])).join(","));
  });
  return lines.join("\n");
};

const exportCSV = (type, data) => {
  const content = toCsv(data);
  downloadFile(content, `financeflow-${type}-${Date.now()}.csv`, "text/csv");
};

const parseCsv = (content) => {
  const [headerLine, ...lines] = content.split(/\r?\n/).filter(Boolean);
  const headers = headerLine.split(",").map((h) => h.replace(/"/g, "").trim());
  return lines.map((line) => {
    const values = line.match(/("[^"]*"|[^,]+)/g) || [];
    const obj = {};
    headers.forEach((header, index) => {
      const raw = values[index] || "";
      obj[header] = raw.replace(/^"|"$/g, "").replace(/""/g, '"');
    });
    return obj;
  });
};

const openFile = (accept) =>
  new Promise((resolve) => {
    const input = document.createElement("input");
    input.type = "file";
    input.accept = accept;
    input.onchange = () => resolve(input.files[0]);
    input.click();
  });

export { exportJSON, exportCSV, parseCsv, openFile };
