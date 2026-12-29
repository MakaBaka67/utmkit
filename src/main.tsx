import { useEffect, useRef, useState } from "react";
import { createRoot } from "react-dom/client";
import {
  ArrowUpRight,
  Bookmark,
  Check,
  CheckCircle2,
  ChevronDown,
  ClipboardCheck,
  Copy,
  Download,
  FileSpreadsheet,
  History,
  Link2,
  LockKeyhole,
  Mail,
  Moon,
  Plus,
  QrCode,
  RotateCcw,
  Sun,
  Trash2,
  TriangleAlert,
  Upload,
  X,
} from "lucide-react";
import QR from "qrcode";
import { build, inspect, keys, required, type Style, type Key } from "./utm";
import { bulk, sample, csv } from "./bulk";
import "@fontsource-variable/inter";
import "@fontsource-variable/jetbrains-mono";
import "./styles.css";

const pages = ["Builder", "Validate", "Bulk CSV", "History"];
const icons = [Link2, ClipboardCheck, FileSpreadsheet, History];
const titles = [
  "Campaign URL builder",
  "Validate a URL",
  "Build links in bulk",
  "Link history",
];
const captions = [
  "Create trackable links for your marketing campaigns.",
  "Find duplicate tags and missing campaign details.",
  "Turn a spreadsheet into tagged campaign links.",
  "Your last 50 copied or downloaded links on this browser.",
];
const blank = {
  url: "",
  campaign: "",
  source: "",
  medium: "",
  content: "",
  term: "",
  id: "",
};
const demo = {
  ...blank,
  url: "https://example.com/shop",
  source: "facebook",
  medium: "paid_social",
  campaign: "summer_sale",
};
type Form = typeof demo;
const presets = [
  ["Meta", "facebook", "paid_social"],
  ["Google", "google", "cpc"],
  ["TikTok", "tiktok", "paid_social"],
  ["Email", "newsletter", "email"],
];
const placeholders = {
  campaign: "spring_launch",
  source: "google",
  medium: "cpc",
  content: "hero_banner",
  term: "running shoes",
  id: "12345",
};
function read<T>(key: string, fallback: T): T {
  try {
    return (
      JSON.parse(localStorage.getItem("utmkit:" + key) ?? "null") ?? fallback
    );
  } catch {
    return fallback;
  }
}
function write(key: string, value: unknown) {
  try {
    localStorage.setItem("utmkit:" + key, JSON.stringify(value));
    return true;
  } catch {
    return false;
  }
}
function download(data: string, name: string) {
  const a = document.createElement("a");
  a.href = data.startsWith("data:image/png;")
    ? data
    : URL.createObjectURL(new Blob([data], { type: "text/csv;charset=utf-8" }));
  a.download = name;
  a.click();
  if (a.href.startsWith("blob:"))
    setTimeout(() => URL.revokeObjectURL(a.href), 5000);
}
function NameStyle({
  value,
  change,
}: {
  value: Style;
  change: (s: Style) => void;
}) {
  return (
    <label className="inline">
      Naming
      <select value={value} onChange={(e) => change(e.target.value as Style)}>
        {["Original", "snake_case", "kebab-case"].map((v) => (
          <option key={v}>{v}</option>
        ))}
      </select>
    </label>
  );
}
function Batch() {
  const [raw, setRaw] = useState(""),
    [name, setName] = useState(""),
    [style, setStyle] = useState<Style>("Original"),
    [error, setError] = useState("");
  let rows: ReturnType<typeof bulk> = [];
  let issue = error;
  try {
    if (raw) rows = bulk(raw, style);
  } catch (e) {
    issue = (e as Error).message;
  }
  return (
    <section className="panel stack">
      <div className="bar">
        <h2>Import a CSV</h2>
        <button onClick={() => download(sample, "utmkit-template.csv")}>
          <Download />
          Sample CSV
        </button>
      </div>
      <p>
        Use the sample columns. Include a destination URL, source, medium and
        campaign for each row. Maximum 5,000 rows or 2 MB.
      </p>
      <label className="upload">
        <Upload />
        {name || "Choose a CSV file"}
        <input
          type="file"
          accept=".csv,text/csv"
          onChange={async (e) => {
            const file = e.target.files?.[0];
            if (!file) return;
            setRaw("");
            setName(file.name);
            setError("");
            if (file.size > 2000000 || !file.size)
              return setError("Choose a nonempty file under 2 MB.");
            try {
              setRaw(await file.text());
            } catch {
              setError("Could not open this CSV.");
            }
          }}
        />
      </label>
      {issue && <p role="alert">{issue}</p>}
      <div className="bar">
        <NameStyle value={style} change={setStyle} />
        <button
          className="primary"
          disabled={!rows.length}
          onClick={() => download(csv(rows), "utmkit-results.csv")}
        >
          <Download />
          Export results
        </button>
      </div>
      {!!rows.length && (
        <>
          <p role="status">
            {rows.filter((r) => !r.error).length} of {rows.length} links ready.
            Previewing the first {Math.min(10, rows.length)} rows.
          </p>
          {rows.slice(0, 10).map((row) => (
            <div className="mono" key={row.row}>
              {row.row} · {row.error || row.campaign_url}
            </div>
          ))}
        </>
      )}
    </section>
  );
}
function App() {
  const [page, setPage] = useState(0),
    [form, setForm] = useState<Form>(demo),
    [style, setStyle] = useState<Style>("Original");
  const [dark, setDark] = useState(() => read("dark", true)),
    [qr, setQr] = useState(""),
    [notice, setNotice] = useState("");
  const [records, setRecords] = useState(() => read<string[]>("history", [])),
    [templates, setTemplates] = useState(() =>
      read<{ name: string; form: Form; style: Style }[]>("templates", []),
    );
  const [name, setName] = useState(""),
    [check, setCheck] = useState(""),
    [remember, setRemember] = useState(() => read("remember", true));
  const dialog = useRef<HTMLDialogElement>(null);
  const timer = useRef(0);
  function say(text: string) {
    setNotice(text);
    clearTimeout(timer.current);
    timer.current = window.setTimeout(() => setNotice(""), 3200);
  }
  function save(key: string, value: unknown) {
    if (!write(key, value))
      say("Browser storage unavailable. Changes are temporary.");
  }
  const validation = inspect(check),
    destination = inspect(form.url);
  const warnings = destination.issues.filter(
    (issue) => !issue.startsWith("Missing"),
  );
  let output = "",
    problem = "";
  try {
    output = build(form.url, form, style);
  } catch (e) {
    problem = (e as Error).message;
  }
  useEffect(() => {
    let active = true;
    setQr("");
    if (output)
      QR.toDataURL(output, { width: 600, margin: 4, errorCorrectionLevel: "M" })
        .then((data) => {
          if (active) setQr(data);
        })
        .catch(() => {
          if (active) setQr("failed");
        });
    return () => {
      active = false;
    };
  }, [output]);
  function log(url: string) {
    if (!remember) return;
    const next = [url, ...records.filter((x) => x !== url)].slice(0, 50);
    setRecords(next);
    save("history", next);
  }
  async function copy(url: string) {
    try {
      await navigator.clipboard.writeText(url);
      say("Link copied");
      log(url);
    } catch {
      say("Select and copy the URL manually.");
    }
  }
  function load(url: string) {
    const { base, fields } = inspect(url);
    if (!base) return;
    setForm({ ...blank, ...fields, url: base });
    setStyle("Original");
    setPage(0);
  }
  function field(key: Key) {
    return (
      <label key={key}>
        {key === "campaign"
          ? "Campaign name"
          : key === "id"
            ? "Campaign ID"
            : key[0].toUpperCase() + key.slice(1)}
        {required.includes(key) && <span className="required"> *</span>}
        <input
          required={required.includes(key)}
          name={"utm_" + key}
          value={form[key]}
          placeholder={"e.g. " + placeholders[key]}
          onChange={(e) => setForm({ ...form, [key]: e.target.value })}
        />
      </label>
    );
  }
  const ready = !!qr && qr !== "failed";
  return (
    <div className={dark ? "app" : "app light"}>
      <header>
        <div className="shell header">
          <a className="brand" href="./">
            <img src="./mark.svg" alt="" width={34} height={34} />
            UTMKit
          </a>
          <nav aria-label="Tools">
            {pages.map((p, i) => {
              const Icon = icons[i];
              return (
                <button
                  aria-current={page === i ? "page" : undefined}
                  key={p}
                  onClick={() => setPage(i)}
                >
                  <Icon />
                  {p}
                </button>
              );
            })}
          </nav>
          <div className="actions">
            <button
              aria-label={dark ? "Light mode" : "Dark mode"}
              onClick={() => {
                setDark(!dark);
                save("dark", !dark);
              }}
            >
              {dark ? <Sun /> : <Moon />}
            </button>
            <a
              className="button"
              href="https://github.com/neilangelomartinez/utmkit"
            >
              GitHub
              <ArrowUpRight />
            </a>
          </div>
        </div>
      </header>
      <main className="shell">
        <div className="heading bar">
          <div>
            <h1>{titles[page]}</h1>
            <p>{captions[page]}</p>
          </div>
          {page === 0 && (
            <div className="actions">
              <button
                className="quiet"
                onClick={() => {
                  setForm(blank);
                  setStyle("Original");
                }}
              >
                <RotateCcw />
                Clear
              </button>
              <button onClick={() => dialog.current?.showModal()}>
                <Bookmark />
                Templates
                <ChevronDown />
              </button>
            </div>
          )}
        </div>
        {page === 0 && (
          <div className="layout">
            <section className="panel stack">
              <label>
                Destination URL<span className="required"> *</span>
                <div className="address">
                  <Link2 />
                  <input
                    type="url"
                    required
                    placeholder="https://example.com"
                    value={form.url}
                    onChange={(e) => setForm({ ...form, url: e.target.value })}
                  />
                </div>
              </label>
              {destination.base &&
                Object.keys(destination.fields).length > 0 && (
                  <p className="hint">
                    The form replaces existing campaign tags.{" "}
                    <button onClick={() => load(form.url)}>Import tags</button>
                  </p>
                )}
              {destination.base && warnings.length > 0 && (
                <p role="alert">{warnings.join(" · ")}</p>
              )}
              <div>
                <h2 className="small">Channel presets</h2>
                <div className="chips">
                  {presets.map(([label, source, medium], i) => (
                    <button
                      aria-pressed={
                        form.source === source && form.medium === medium
                      }
                      key={label}
                      onClick={() => setForm({ ...form, source, medium })}
                    >
                      {i === 3 ? (
                        <Mail />
                      ) : (
                        <b className={"symbol brand" + i} aria-hidden>
                          {["∞", "G", "♪"][i]}
                        </b>
                      )}
                      {label}
                    </button>
                  ))}
                </div>
              </div>
              <div className="bar divider">
                <h2>Campaign details</h2>
                <NameStyle value={style} change={setStyle} />
              </div>
              <div className="fields">
                {field("source")}
                {field("medium")}
                <div className="col-span-full">{field("campaign")}</div>
                {field("content")}
                {field("term")}
              </div>
              <details>
                <summary>Campaign ID (optional)</summary>
                {field("id")}
              </details>
            </section>
            <aside className="stack">
              <section className="panel preview stack">
                <div className="bar">
                  <h2>Link preview</h2>
                  <span className="pill">
                    {output ? (
                      <>
                        <CheckCircle2 />
                        Ready
                      </>
                    ) : (
                      "Incomplete"
                    )}
                  </span>
                </div>
                <div className="code mono" aria-live="polite">
                  {output ? (
                    <>
                      {output.split("?")[0]}?<wbr />
                      {output
                        .slice(output.indexOf("?") + 1)
                        .split("&")
                        .map((v, i) => (
                          <span key={i}>
                            {i ? "&" : ""}
                            <wbr />
                            <em>{v.split("=")[0]}</em>
                            {v.slice(v.split("=")[0].length)}
                          </span>
                        ))}
                    </>
                  ) : (
                    problem
                  )}
                </div>
                <div className="bar meta">
                  <span>{output.length} characters</span>
                  <button
                    className="quiet"
                    disabled={!output}
                    onClick={() => {
                      setCheck(output);
                      setPage(1);
                    }}
                  >
                    Validate
                    <ArrowUpRight />
                  </button>
                </div>
                <div className="actions">
                  <button
                    className="primary grow"
                    disabled={!output}
                    onClick={() => copy(output)}
                  >
                    <Copy />
                    Copy URL
                  </button>
                  <button
                    disabled={!output}
                    onClick={() => {
                      download(
                        csv([{ campaign_url: output }]),
                        "utmkit-link.csv",
                      );
                      log(output);
                    }}
                  >
                    <Download />
                    CSV
                  </button>
                </div>
              </section>
              <section className="panel qr">
                <div className="qrbox">
                  {ready ? (
                    <img src={qr} alt="QR code for the generated URL" />
                  ) : (
                    <QrCode />
                  )}
                </div>
                <div>
                  <h2>QR code</h2>
                  <p>
                    {qr === "failed"
                      ? "Link too long for a QR code."
                      : "Scan to open on mobile."}
                  </p>
                  <button
                    disabled={!ready}
                    onClick={() => {
                      download(qr, "utmkit-qr.png");
                      log(output);
                    }}
                  >
                    <Download />
                    Download PNG
                  </button>
                </div>
              </section>
              <p className="privacy">
                <LockKeyhole />
                Links stay in this browser.{" "}
                <button className="quiet" onClick={() => setPage(3)}>
                  Manage history
                </button>
              </p>
            </aside>
          </div>
        )}
        {page === 1 && (
          <section className="panel stack">
            <label>
              Campaign URL
              <textarea
                rows={4}
                placeholder="Paste a link with UTM parameters"
                value={check}
                onChange={(e) => setCheck(e.target.value)}
              />
            </label>
            {check && (
              <>
                <h2 role="status">
                  {validation.issues.length
                    ? "Review these issues"
                    : "All required tags are present"}
                </h2>
                {validation.issues.map((v, i) => (
                  <p className="line" key={i}>
                    <TriangleAlert />
                    {v}
                  </p>
                ))}
                {Object.entries(validation.fields).map(([k, v]) => (
                  <p className="mono" key={k}>
                    utm_{k} = {v}
                  </p>
                ))}
                <button
                  className="primary"
                  disabled={!validation.base}
                  onClick={() => load(check)}
                >
                  Edit in builder
                </button>
                <p>
                  When a standard campaign tag repeats, the builder uses its
                  first value.
                </p>
              </>
            )}
          </section>
        )}
        {page === 2 && <Batch />}
        {page === 3 && (
          <section className="panel stack">
            <div className="bar">
              <label className="line">
                <input
                  type="checkbox"
                  checked={remember}
                  onChange={() => {
                    setRemember(!remember);
                    save("remember", !remember);
                  }}
                />
                Remember links
              </label>
              <button
                disabled={!records.length}
                onClick={() => {
                  if (confirm("Clear all saved link history?")) {
                    setRecords([]);
                    save("history", []);
                  }
                }}
              >
                <Trash2 />
                Clear all
              </button>
            </div>
            {!records.length && <p>No links saved yet.</p>}
            {records.map((url) => (
              <div className="bar divider" key={url}>
                <span className="mono grow">{url}</span>
                <div className="actions">
                  <button onClick={() => load(url)}>Edit</button>
                  <button onClick={() => copy(url)}>
                    <Copy />
                    Copy
                  </button>
                  <button
                    aria-label="Remove link"
                    onClick={() => {
                      const next = records.filter((v) => v !== url);
                      setRecords(next);
                      save("history", next);
                    }}
                  >
                    <Trash2 />
                  </button>
                </div>
              </div>
            ))}
          </section>
        )}
      </main>
      <dialog ref={dialog} aria-labelledby="templates">
        <div className="stack">
          <div className="bar">
            <h2 id="templates">Templates</h2>
            <button aria-label="Close" onClick={() => dialog.current?.close()}>
              <X />
            </button>
          </div>
          <p>
            Save the current form on this browser, including the destination
            URL.
          </p>
          <form
            className="actions"
            onSubmit={(e) => {
              e.preventDefault();
              const next = [{ name: name.trim(), form, style }, ...templates];
              setTemplates(next);
              save("templates", next);
              setName("");
            }}
          >
            <input
              aria-label="Template name"
              placeholder="Template name"
              maxLength={64}
              value={name}
              onChange={(e) => setName(e.target.value)}
            />
            <button
              className="primary"
              disabled={
                !name.trim() || templates.some((t) => t.name === name.trim())
              }
            >
              <Plus />
              Save
            </button>
          </form>
          {templates.map((t) => (
            <div className="bar" key={t.name}>
              <button
                className="grow"
                onClick={() => {
                  setForm(t.form);
                  setStyle(t.style);
                  dialog.current?.close();
                }}
              >
                {t.name}
              </button>
              <button
                aria-label={"Delete " + t.name}
                onClick={() => {
                  const next = templates.filter((v) => v !== t);
                  setTemplates(next);
                  save("templates", next);
                }}
              >
                <Trash2 />
              </button>
            </div>
          ))}
        </div>
      </dialog>
      {notice && (
        <div className="toast" role="status">
          <Check />
          {notice}
        </div>
      )}
    </div>
  );
}
createRoot(document.getElementById("root")!).render(<App />);
