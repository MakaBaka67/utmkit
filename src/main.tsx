import { t as tr, useLanguage } from "./i18n";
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
  X,
} from "lucide-react";
import QR from "qrcode";
import { build, inspect, keys, required, type Style, type Key } from "./utm";
import { csv } from "./bulk";
import Guide from "./Guide";
import {
  Naming,
  NameStyle,
  Batch,
  TemplateExchange,
  download,
} from "./workflows";
import { audit, metaParameters, metaFields, previewMeta } from "./utm";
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
function App() {
  useLanguage();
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
  const validation = audit(check),
    destination = audit(form.url);
  const warnings = [...destination.issues, ...destination.warnings].filter(
    (issue) => !issue.startsWith("Missing"),
  );
  let output = "",
    problem = "";
  try {
    output = build(form.url, form, style);
  } catch (e) {
    problem = (e as Error).message;
  }
  const dynamic = keys.some((k) => form[k].includes("{{"));
  const parameters = output && dynamic ? metaParameters(form, style) : "";
  const example = output && dynamic ? previewMeta(output) : "";
  useEffect(() => {
    let active = true;
    setQr("");
    if (output && !dynamic)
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
  }, [output, dynamic]);
  function log(url: string) {
    if (!remember) return;
    const next = [url, ...records.filter((x) => x !== url)].slice(0, 50);
    setRecords(next);
    save("history", next);
  }
  async function copy(url: string, paramsOnly = false) {
    try {
      await navigator.clipboard.writeText(url);
      say(paramsOnly ? "Parameters copied" : "Link copied");
      if (!paramsOnly) log(url);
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
        {tr(
          key === "campaign"
            ? tr("Campaign name")
            : key === "id"
              ? "Campaign ID"
              : key[0].toUpperCase() + key.slice(1),
        )}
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
          <nav aria-label={tr("Tools")}>
            {pages.map((p, i) => {
              const Icon = icons[i];
              return (
                <button
                  aria-current={page === i ? "page" : undefined}
                  key={p}
                  onClick={() => setPage(i)}
                >
                  <Icon />
                  {tr(p)}
                </button>
              );
            })}
          </nav>
          <div className="actions">
            <button
              aria-label={dark ? tr("Light mode") : tr("Dark mode")}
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
      <Guide />
      <main className="shell">
        <div className="heading bar">
          <div>
            <h1>{tr(titles[page])}</h1>
            <p>{tr(captions[page])}</p>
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
                {tr("Clear")}
              </button>
              <button onClick={() => dialog.current?.showModal()}>
                <Bookmark />
                {tr("Templates")}
                <ChevronDown />
              </button>
            </div>
          )}
        </div>
        {page === 0 && (
          <div className="layout">
            <section className="panel stack">
              <label>
                {tr("Destination URL")}
                <span className="required"> *</span>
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
                    {tr("The form replaces existing campaign tags.")}{" "}
                    <button onClick={() => load(form.url)}>
                      {warnings.some((x) => x.startsWith("Duplicate "))
                        ? "Import first values"
                        : tr("Import tags")}
                    </button>
                  </p>
                )}
              {destination.base && warnings.length > 0 && (
                <p role="alert">{warnings.join(" · ")}</p>
              )}
              <div>
                <div className="bar">
                  <h2 className="small">{tr("Channel presets")}</h2>
                  <button
                    className="macro"
                    onClick={() => {
                      setForm({ ...blank, url: form.url, ...metaFields });
                      setStyle("Original");
                    }}
                  >
                    Meta dynamic
                  </button>
                </div>
                <div className="chips">
                  {presets.map(([label, source, medium], i) => (
                    <button
                      aria-pressed={
                        form.source === source && form.medium === medium
                      }
                      key={label}
                      onClick={() =>
                        setForm({
                          ...(dynamic ? { ...blank, url: form.url } : form),
                          source,
                          medium,
                        })
                      }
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
                <h2>{tr("Campaign details")}</h2>
                <NameStyle value={style} change={setStyle} />
              </div>
              <div className="fields">
                {field("source")}
                {field("medium")}
                <div className="col-span-full">{field("campaign")}</div>
                {field("content")}
                {field("term")}
              </div>
              <Naming apply={(campaign) => setForm({ ...form, campaign })} />
              <details>
                <summary>{tr("Campaign ID (optional)")}</summary>
                {field("id")}
              </details>
            </section>
            <aside className="stack">
              <section className="panel preview stack">
                <div className="bar">
                  <h2>
                    {dynamic ? tr("Meta URL parameters") : tr("Link preview")}
                  </h2>
                  <span className="pill">
                    {output ? (
                      <>
                        <CheckCircle2 />
                        {tr("Ready")}
                      </>
                    ) : (
                      "Incomplete"
                    )}
                  </span>
                </div>
                <div className="code mono" aria-live="polite">
                  {output && dynamic ? (
                    parameters
                  ) : output ? (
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
                  <span>
                    {(output && dynamic ? parameters : output).length}{" "}
                    {tr("characters")}
                  </span>
                  <button
                    className="quiet"
                    disabled={!output}
                    onClick={() => {
                      setCheck(example || output);
                      setPage(1);
                    }}
                  >
                    {tr("Validate")}
                    <ArrowUpRight />
                  </button>
                </div>
                <div className="actions">
                  <button
                    className="primary grow"
                    disabled={!output}
                    onClick={() =>
                      dynamic ? copy(parameters, true) : copy(output)
                    }
                  >
                    <Copy />
                    {dynamic ? tr("Copy parameters") : tr("Copy URL")}
                  </button>
                  <button
                    disabled={!output}
                    onClick={() => {
                      download(
                        csv(
                          dynamic
                            ? [{ parameters, preview: example }]
                            : [{ campaign_url: output }],
                        ),
                        "utmkit-link.csv",
                      );
                      if (!dynamic) log(output);
                    }}
                  >
                    <Download />
                    CSV
                  </button>
                </div>
                {output && (
                  <details className="compare">
                    <summary>{tr("Compare links")}</summary>
                    <p>{tr("Original destination")}</p>
                    <div className="mono">{form.url}</div>
                    <p>
                      {dynamic
                        ? tr("Example after substitution")
                        : tr("Tagged URL")}
                    </p>
                    <div className="mono">{example || output}</div>
                  </details>
                )}
              </section>
              {dynamic ? (
                <section className="panel stack">
                  <h2>{tr("Example click")}</h2>
                  <p>
                    {tr(
                      "Paste the parameters into Meta Ads Manager’s URL parameters field. Use your untagged destination for the website URL.",
                    )}
                  </p>
                  {example && <div className="mono">{example}</div>}
                  <p>
                    {tr(
                      "Fictional data only. Validate checks this example. Select another preset to reset dynamic fields.",
                    )}
                  </p>
                </section>
              ) : (
                <section className="panel qr">
                  <div className="qrbox">
                    {ready ? (
                      <img src={qr} alt={tr("QR code for the generated URL")} />
                    ) : (
                      <QrCode />
                    )}
                  </div>
                  <div>
                    <h2>QR code</h2>
                    <p>
                      {qr === "failed"
                        ? tr("Link too long for a QR code.")
                        : tr("Scan to open on mobile.")}
                    </p>
                    <button
                      disabled={!ready}
                      onClick={() => {
                        download(qr, "utmkit-qr.png");
                        if (!dynamic) log(output);
                      }}
                    >
                      <Download />
                      {tr("Download PNG")}
                    </button>
                  </div>
                </section>
              )}
              <p className="privacy">
                <LockKeyhole />
                {tr("Links stay in this browser.")}{" "}
                <button className="quiet" onClick={() => setPage(3)}>
                  {tr("Manage history")}
                </button>
              </p>
            </aside>
          </div>
        )}
        {page === 1 && (
          <section className="panel stack">
            <label>
              {tr("Campaign URL")}
              <textarea
                rows={4}
                placeholder={tr("Paste a link with UTM parameters")}
                value={check}
                onChange={(e) => setCheck(e.target.value)}
              />
            </label>
            {check && (
              <>
                <h2 role="status">
                  {validation.issues.length || validation.warnings.length
                    ? tr("Review these issues")
                    : tr("All required tags are present")}
                </h2>
                {[...validation.issues, ...validation.warnings].map((v, i) => (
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
                  {tr("Edit in builder")}
                </button>
                <p>
                  {tr(
                    "When a standard campaign tag repeats, the builder uses its first value.",
                  )}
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
                {tr("Remember links")}
              </label>
              <button
                disabled={!records.length}
                onClick={() => {
                  if (confirm(tr("Clear all saved link history?"))) {
                    setRecords([]);
                    save("history", []);
                  }
                }}
              >
                <Trash2 />
                {tr("Clear all")}
              </button>
            </div>
            {!records.length && <p>{tr("No links saved yet.")}</p>}
            {records.map((url) => (
              <div className="bar divider" key={url}>
                <span className="mono grow">{url}</span>
                <div className="actions">
                  <button onClick={() => load(url)}>{tr("Edit")}</button>
                  <button onClick={() => copy(url)}>
                    <Copy />
                    {tr("Copy")}
                  </button>
                  <button
                    aria-label={tr("Remove link")}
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
            <h2 id="templates">{tr("Templates")}</h2>
            <button
              aria-label={tr("Close")}
              onClick={() => dialog.current?.close()}
            >
              <X />
            </button>
          </div>
          <p>
            {tr(
              "Save the current form on this browser, including the destination URL.",
            )}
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
              aria-label={tr("Template name")}
              placeholder={tr("Template name")}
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
              {tr("Save")}
            </button>
          </form>
          <TemplateExchange
            templates={templates}
            update={(next) => {
              setTemplates(next);
              save("templates", next);
            }}
          />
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
