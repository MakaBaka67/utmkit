import Papa from "papaparse";
import {
  build,
  audit,
  keys,
  suggestKey,
  type Style,
  type Campaign,
} from "./utm";
export const sample =
  "url,utm_source,utm_medium,utm_campaign,utm_content,utm_term,utm_id\nhttps://example.org/shop,google,cpc,spring_launch,banner,shoes,123\n";
export type SourceRow = { url: string } & Campaign;
export function parseBatch(raw: string): SourceRow[] {
  const data = Papa.parse<string[]>(raw, {
    skipEmptyLines: "greedy",
    delimiter: ",",
  });
  const [first = [], ...rows] = data.data;
  const headers = first.map((h) => h.trim().toLowerCase().replace(/^utm_/, ""));
  if (
    data.errors.length ||
    new Set(headers).size !== headers.length ||
    rows.some((row) => row.length !== headers.length)
  )
    throw new Error(
      "Check for duplicate headers, missing columns or broken CSV quoting.",
    );
  if (!headers.includes("url") || !rows.length)
    throw new Error("Include a url column and at least one data row.");
  if (rows.length > 5000)
    throw new Error("Choose a file with at most 5,000 rows.");
  for (const header of headers)
    if (header !== "url" && !keys.some((k) => k === header)) {
      const suggestion = suggestKey(
        header.startsWith("utm-") ? header : "utm_" + header,
      );
      throw new Error(
        "Unexpected CSV column " +
          header +
          "." +
          (suggestion
            ? " Did you mean " + suggestion + "?"
            : " Use the sample headers."),
      );
    }
  return rows.map(
    (row) =>
      Object.fromEntries(headers.map((k, i) => [k, row[i]])) as SourceRow,
  );
}
export function evaluateRow(row: SourceRow, i: number, style: Style) {
  const item = {
    row: i + 1,
    url: row.url,
    campaign_url: "",
    error: "",
    warning: "",
  };
  try {
    const before = audit(row.url);
    const problems = before.issues.filter((s) => !s.startsWith("Missing "));
    if (problems.length) throw new Error(problems.join(", "));
    item.campaign_url = build(row.url, row, style);
    const after = audit(item.campaign_url);
    item.warning = [...new Set([...before.warnings, ...after.warnings])].join(
      ", ",
    );
  } catch (e) {
    item.error = (e as Error).message;
  }
  return item;
}
export function bulk(raw: string, style: Style) {
  return parseBatch(raw).map((row, i) => evaluateRow(row, i, style));
}
export const csv = (rows: object[]) =>
  Papa.unparse(rows, { escapeFormulae: true });
