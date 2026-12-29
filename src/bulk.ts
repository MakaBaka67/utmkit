import Papa from "papaparse";
import { build, inspect, keys, type Style } from "./utm";
export const sample =
  "url,utm_source,utm_medium,utm_campaign,utm_content,utm_term,utm_id\nhttps://example.org/shop,google,cpc,spring_launch,banner,shoes,\n";
export function bulk(raw: string, style: Style) {
  const data = Papa.parse<Record<string, string>>(raw, {
    header: true,
    skipEmptyLines: "greedy",
    transformHeader: (h) => h.trim().toLowerCase(),
  });
  const headers = data.meta.fields ?? [];
  if (data.errors.length || Object.keys(data.meta.renamedHeaders ?? {}).length)
    throw new Error(
      "Check for duplicate headers, missing columns or broken CSV quoting.",
    );
  if (!headers.includes("url") || !data.data.length)
    throw new Error("Include a url column and at least one data row.");
  if (data.data.length > 5000)
    throw new Error("Choose a file with at most 5,000 rows.");
  return data.data.map((row, i) => {
    const item = { row: i + 1, url: row.url, campaign_url: "", error: "" };
    try {
      const fields = Object.fromEntries(
        keys
          .filter((k) => row["utm_" + k] !== undefined || row[k] !== undefined)
          .map((k) => [k, row["utm_" + k] ?? row[k]]),
      );
      item.campaign_url = build(row.url, fields, style);
      item.error = inspect(item.campaign_url).issues.join(", ");
      if (item.error) item.campaign_url = "";
    } catch (e) {
      item.error = (e as Error).message;
    }
    return item;
  });
}
export const csv = (rows: object[]) =>
  Papa.unparse(rows, { escapeFormulae: true });
