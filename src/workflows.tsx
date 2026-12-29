import { t as tr } from "./i18n";
import { useMemo, useState, useRef } from "react";
import { Download, Upload } from "lucide-react";
import { campaignName, keys, type Style } from "./utm";
import { parseBatch, evaluateRow, type SourceRow, csv, sample } from "./bulk";

export function download(data: string, name: string) {
  const link = document.createElement("a");
  link.href = data.startsWith("data:image/png;")
    ? data
    : URL.createObjectURL(
        new Blob([data], {
          type: name.endsWith(".json")
            ? "application/json"
            : "text/csv;charset=utf-8",
        }),
      );
  link.download = name;
  link.click();
  if (link.href.startsWith("blob:"))
    setTimeout(() => URL.revokeObjectURL(link.href), 5000);
}
export function NameStyle({
  value,
  change,
}: {
  value: Style;
  change: (style: Style) => void;
}) {
  return (
    <label className="inline">
      {tr("Naming")}
      <select value={value} onChange={(e) => change(e.target.value as Style)}>
        {["Original", "snake_case", "kebab-case"].map((v) => (
          <option key={v} value={v}>
            {v}
          </option>
        ))}
      </select>
    </label>
  );
}
const defaultPattern = "{country}_{product}_{objective}_{audience}_{date}";
const initialParts: Record<string, string> = {
  country: "PH",
  product: "GIFT",
  objective: "SALES",
  audience: "BROAD",
  date: "20270101",
};
export function Naming({ apply }: { apply: (name: string) => void }) {
  const [patterns, setPatterns] = useState<string[]>(() => {
    try {
      const saved = JSON.parse(localStorage.getItem("utmkit:patterns") ?? "[]");
      return Array.isArray(saved)
        ? saved.filter((x) => typeof x === "string" && x.length <= 200)
        : [];
    } catch {
      return [];
    }
  });
  const [feedback, setFeedback] = useState("");
  function remember(next: string[]) {
    setPatterns(next);
    try {
      localStorage.setItem("utmkit:patterns", JSON.stringify(next));
      setFeedback("");
    } catch {
      setFeedback("Browser storage unavailable. Changes are temporary.");
    }
  }
  const [pattern, setPattern] = useState(defaultPattern),
    [values, setValues] = useState(initialParts);
  const fields = [
    ...new Set(
      Array.from(pattern.matchAll(/\{([a-zA-Z][a-zA-Z0-9_]*)\}/g), (m) => m[1]),
    ),
  ];
  let result = "",
    error = "";
  try {
    result = campaignName(pattern, values);
  } catch (e) {
    error = (e as Error).message;
  }
  return (
    <details className="naming">
      <summary>{tr("Campaign naming")}</summary>
      <div className="stack">
        <label>
          {tr("Pattern")}
          <input
            value={pattern}
            maxLength={200}
            onChange={(e) => setPattern(e.target.value)}
          />
        </label>
        <div className="patterns">
          <button
            disabled={!result || patterns.includes(pattern)}
            onClick={() => remember([...patterns, pattern])}
          >
            {tr("Save pattern")}
          </button>
          {!!patterns.length && (
            <select
              aria-label={tr("Load pattern")}
              value=""
              onChange={(e) => setPattern(e.target.value)}
            >
              <option value="" disabled>
                {tr("Load pattern")}
              </option>
              {patterns.map((v) => (
                <option key={v} value={v}>
                  {v}
                </option>
              ))}
            </select>
          )}
          {patterns.includes(pattern) && (
            <button
              onClick={() => remember(patterns.filter((p) => p !== pattern))}
            >
              {tr("Remove pattern")}
            </button>
          )}
        </div>
        {feedback && <p role="status">{feedback}</p>}
        <p>
          {tr("Reorder the fields or add a custom one in braces, like")}{" "}
          {"{region}"}
          {tr(". The naming setting also applies after you use the name.")}
        </p>
        <div className="fields">
          {fields.map((k) => (
            <label key={k}>
              {k}
              <input
                maxLength={100}
                value={Object.hasOwn(values, k) ? values[k] : ""}
                onChange={(e) => setValues({ ...values, [k]: e.target.value })}
              />
            </label>
          ))}
        </div>
        <p className="mono" aria-live="polite">
          {result || error}
        </p>
        <button disabled={!result} onClick={() => apply(result)}>
          {tr("Use campaign name")}
        </button>
      </div>
    </details>
  );
}
export function Batch() {
  const [source, setSource] = useState<SourceRow[]>([]),
    [name, setName] = useState(""),
    [style, setStyle] = useState<Style>("Original"),
    [error, setError] = useState(""),
    [page, setPage] = useState(0),
    [onlyErrors, setOnlyErrors] = useState(false);
  const [edit, setEdit] = useState<{ index: number; draft: SourceRow } | null>(
    null,
  );
  const upload = useRef(0);
  const rows = useMemo(
    () => source.map((row, i) => evaluateRow(row, i, style)),
    [source, style],
  );
  const filtered = onlyErrors ? rows.filter((r) => r.error || r.warning) : rows;
  const pages = Math.max(1, Math.ceil(filtered.length / 10)),
    active = Math.min(page, pages - 1);
  const needsReview = rows.filter((r) => r.warning || r.error).length;
  return (
    <section className="panel stack">
      <div className="bar">
        <h2>{tr("Import a CSV")}</h2>
        <button onClick={() => download(sample, "utmkit-template.csv")}>
          <Download />
          {tr("Sample CSV")}
        </button>
      </div>
      <p>
        {tr(
          "Include a URL, source, medium and campaign per row. Use the sample headers. Maximum 5,000 rows or 2 MB. Edits last until you leave this tab.",
        )}
      </p>
      <label className="upload">
        <Upload />
        {name || "Choose a CSV file"}
        <input
          type="file"
          accept=".csv,text/csv"
          disabled={!!edit}
          onChange={async (e) => {
            const f = e.target.files?.[0];
            if (!f) return;
            e.target.value = "";
            const id = ++upload.current;
            setName(f.name);
            setPage(0);
            setOnlyErrors(false);
            setSource([]);
            setError("");
            if (f.size > 2000000 || !f.size)
              return setError("Choose a nonempty file under 2 MB.");
            try {
              const text = await f.text();
              if (id === upload.current) setSource(parseBatch(text));
            } catch (e) {
              if (id === upload.current) setError((e as Error).message);
            }
          }}
        />
      </label>
      {error && <p role="alert">{error}</p>}
      <div className="bar">
        <NameStyle value={style} change={setStyle} />
        <button
          className="primary"
          disabled={!rows.length || !!edit}
          onClick={() => download(csv(rows), "utmkit-results.csv")}
        >
          <Download />
          {tr("Export results")}
        </button>
      </div>
      {!!rows.length && (
        <>
          <div className="bar">
            <p role="status">
              {rows.filter((r) => !r.error).length} {tr("of")} {rows.length}{" "}
              {tr("links ready.")} {needsReview} {tr("to review.")}
            </p>
            <label className="line">
              <input
                type="checkbox"
                checked={onlyErrors}
                disabled={!!edit}
                onChange={(e) => {
                  setOnlyErrors(e.target.checked);
                  setPage(0);
                }}
              />
              {tr("Only issues")}
            </label>
          </div>
          {filtered.slice(active * 10, active * 10 + 10).map((row) => (
            <article className="divider stack" key={row.row}>
              <div className="bar">
                <strong>
                  {tr("Row")} {row.row}
                </strong>
                <button
                  disabled={!!edit}
                  onClick={() =>
                    setEdit({ index: row.row - 1, draft: source[row.row - 1] })
                  }
                >
                  {tr("Edit row")}
                </button>
              </div>
              <div className="mono">{row.error || row.campaign_url}</div>
              {row.warning && <p>{row.warning}</p>}
              {edit?.index === row.row - 1 && (
                <form
                  className="stack"
                  onSubmit={(e) => {
                    e.preventDefault();
                    setSource(
                      source.map((old, i) =>
                        i === edit.index ? edit.draft : old,
                      ),
                    );
                    setEdit(null);
                  }}
                >
                  <div className="fields">
                    {(["url", ...keys] as const).map((key) => (
                      <label
                        key={key}
                        className={key === "url" ? "col-span-full" : ""}
                      >
                        {key === "url" ? tr("Destination URL") : "utm_" + key}
                        <input
                          value={edit.draft[key] ?? ""}
                          onChange={(e) =>
                            setEdit({
                              ...edit,
                              draft: { ...edit.draft, [key]: e.target.value },
                            })
                          }
                        />
                      </label>
                    ))}
                  </div>
                  <div className="actions">
                    <button className="primary">{tr("Save row")}</button>
                    <button type="button" onClick={() => setEdit(null)}>
                      {tr("Cancel")}
                    </button>
                  </div>
                </form>
              )}
            </article>
          ))}
          {!filtered.length && <p>{tr("No rows need review.")}</p>}
          {pages > 1 && (
            <div className="bar">
              <button
                disabled={active === 0 || !!edit}
                onClick={() => setPage(active - 1)}
              >
                {tr("Previous")}
              </button>
              <span>
                {active + 1} / {pages}
              </span>
              <button
                disabled={active + 1 >= pages || !!edit}
                onClick={() => setPage(active + 1)}
              >
                {tr("Next")}
              </button>
            </div>
          )}
        </>
      )}
    </section>
  );
}

export type Template = {
  name: string;
  style: Style;
  form: Required<SourceRow>;
};
export function templateFile(raw: string, existing: Template[]): Template[] {
  const parsed: unknown = JSON.parse(raw);
  if (!Array.isArray(parsed) || !parsed.length || parsed.length > 500)
    throw Error("Select a JSON array with 1 to 500 templates.");
  const names = new Set(existing.map((x) => x.name));
  return parsed.map((item) => {
    if (
      typeof item?.name !== "string" ||
      !item.name.trim() ||
      item.name.length > 64 ||
      !["Original", "snake_case", "kebab-case"].includes(item.style)
    )
      throw Error("Check template names and naming settings.");
    const name = item.name.trim();
    if (names.has(name))
      throw Error(
        "Duplicate template name. Rename " + name + " before importing.",
      );
    names.add(name);
    const form = Object.fromEntries(
      ["url", ...keys].map((k) => {
        const value = item.form?.[k];
        if (typeof value !== "string")
          throw Error("Use an exported UTMKit file with all form fields.");
        return [k, value];
      }),
    ) as Required<SourceRow>;
    if (form.url) {
      const url = new URL(form.url);
      if (
        !["http:", "https:"].includes(url.protocol) ||
        url.username ||
        url.password
      )
        throw Error("Use HTTP or HTTPS destinations without credentials.");
    }
    return { name, style: item.style, form };
  });
}
export function TemplateExchange({
  templates,
  update,
}: {
  templates: Template[];
  update: (value: Template[]) => void;
}) {
  const [status, setStatus] = useState("");
  const file = useRef<HTMLInputElement>(null);
  return (
    <div className="exchange">
      <div className="actions">
        <button
          disabled={!templates.length}
          onClick={() =>
            download(
              JSON.stringify(templates, null, 2),
              "utmkit-templates.json",
            )
          }
        >
          <Download />
          {tr("Export JSON")}
        </button>
        <button onClick={() => file.current?.click()}>
          <Upload />
          {tr("Import JSON")}
        </button>
        <input
          ref={file}
          type="file"
          accept=".json,application/json"
          hidden
          onChange={async (e) => {
            const selected = e.target.files?.[0];
            e.target.value = "";
            if (!selected) return;
            try {
              if (selected.size > 2000000)
                throw Error("Choose a file under 2 MB.");
              const additions = templateFile(await selected.text(), templates);
              update([...additions, ...templates]);
              setStatus("Imported " + additions.length + " templates.");
            } catch (e) {
              setStatus(
                e instanceof SyntaxError
                  ? "Invalid JSON file."
                  : (e as Error).message,
              );
            }
          }}
        />
      </div>
      <p role="status">{status}</p>
    </div>
  );
}
