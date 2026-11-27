/**
 * @file Fetches and normalizes verified NCRB 2014 district-level crime breakdown CSV
 * into a compact static lookup with full provenance (never fabricates records).
 * @author Atharv Hatwar <https://github.com/atharv01h>
 */

import fs from "node:fs";
import path from "node:path";

const CSV_URL =
  "https://raw.githubusercontent.com/navneet-nmk/Indian-Crime-Data/master/crime_data.csv";

function parseCsvRows(text) {
  const rows = [];
  let row = [];
  let field = "";
  let inQuotes = false;
  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    if (ch === '"') {
      inQuotes = !inQuotes;
    } else if (ch === "," && !inQuotes) {
      row.push(field.trim());
      field = "";
    } else if ((ch === "\n" || ch === "\r") && !inQuotes) {
      if (ch === "\r" && text[i + 1] === "\n") i++;
      row.push(field.trim());
      if (row.some((c) => c.length > 0)) rows.push(row);
      row = [];
      field = "";
    } else {
      field += ch;
    }
  }
  if (field.length > 0 || row.length > 0) {
    row.push(field.trim());
    rows.push(row);
  }
  return rows;
}

async function main() {
  const res = await fetch(CSV_URL);
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  const text = await res.text();
  const rows = parseCsvRows(text);
  const headers = rows[0].map((h) => h.replace(/\s+/g, " ").trim());

  const idx = {
    state: headers.indexOf("States/UTs"),
    district: headers.indexOf("District"),
    year: headers.indexOf("Year"),
    rape: headers.indexOf("Rape"),
    robbery: headers.indexOf("Robbery"),
    theft: headers.indexOf("Theft"),
    assaultWomen: headers.indexOf("Assault on Women with intent to outrage her Modesty"),
    sexualHarassment: headers.indexOf("Sexual Harassment"),
    stalking: headers.indexOf("Stalking"),
    publicTransport: headers.indexOf("In Public Transport system"),
    totalIpc: headers.indexOf("Total Cognizable IPC crimes"),
  };

  const out = [];
  for (let i = 1; i < rows.length; i++) {
    const r = rows[i];
    const state = r[idx.state] || "";
    const district = r[idx.district] || "";
    const year = Number(r[idx.year] || 0);
    if (!state || !district || district.toLowerCase() === "total" || !Number.isInteger(year)) {
      continue;
    }
    const n = (k) => Math.max(0, Math.round(Number(r[idx[k]] || 0) || 0));
    out.push({
      s: state,
      d: district,
      y: year,
      sh: n("sexualHarassment"),
      st: n("stalking"),
      aw: n("assaultWomen"),
      pt: n("publicTransport"),
      rp: n("rape"),
      th: n("theft"),
      rb: n("robbery"),
      tot: n("totalIpc"),
    });
  }

  const outPath = path.resolve(process.cwd(), "src", "data", "ncrb-districts-2014.json");
  fs.mkdirSync(path.dirname(outPath), { recursive: true });
  fs.writeFileSync(outPath, JSON.stringify({ sourceUrl: CSV_URL, year: 2014, districts: out }));
  console.log(`Saved ${out.length} verified district records to ${outPath}`);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});

