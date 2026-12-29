/** Standalone, browser and Node compatible UTM helpers. */
export const keys = [
  "source",
  "medium",
  "campaign",
  "content",
  "term",
  "id",
] as const;
export type Key = (typeof keys)[number];
export type Campaign = Partial<Record<Key, string>>;
export type Style = "Original" | "snake_case" | "kebab-case";
export const required: Key[] = ["source", "medium", "campaign"];

export function normalize(value: string, style: Style = "Original") {
  const clean = value.trim();
  if (clean.includes("{{") || clean.includes("}}")) {
    const rest = clean.replace(/\{\{([a-z_.]+)\}\}/g, (raw, k) =>
      Object.hasOwn(examples, k) ? "" : raw,
    );
    if (/[{}]/.test(rest))
      throw Error(
        "Unsupported Meta parameter. Use the dynamic preset or check your braces.",
      );
    return clean;
  }
  return style === "Original"
    ? clean
    : clean
        .toLowerCase()
        .replace(/[\s_-]+/gu, style === "snake_case" ? "_" : "-");
}

function parse(input: string) {
  if (!/^https?:\/\/[^/\s]/i.test(input.trim()) || /[\r\n\t]/.test(input))
    throw new Error("Enter a full http:// or https:// URL.");
  const url = new URL(input.trim());
  if (url.username || url.password)
    throw new Error("Remove login credentials from the URL.");
  return url;
}

const extras = ["source_platform", "creative_format", "marketing_tactic"];
function near(a: string, b: string) {
  if (Math.abs(a.length - b.length) > 1) return false;
  if (a.length < b.length) return near(b, a);
  for (let i = 0; i < a.length; i++) {
    if (a[i] === b[i]) continue;
    if (a.length > b.length) return a.slice(i + 1) === b.slice(i);
    return (
      a.slice(i + 1) === b.slice(i + 1) ||
      (a[i] === b[i + 1] &&
        b[i] === a[i + 1] &&
        a.slice(i + 2) === b.slice(i + 2))
    );
  }
  return true;
}

export function suggestKey(label: string) {
  const folded = label.toLowerCase().replace(/[- ]/g, "_");
  if (!folded.startsWith("utm_")) return;
  const suffix = folded.slice(4);
  const matches = [...keys, ...extras];
  if (matches.includes(suffix))
    return folded !== label.toLowerCase() ? folded : undefined;
  const similar = matches.find((key) => near(key, suffix));
  if (similar) return "utm_" + similar;
}

export function inspect(input: string) {
  const { base, fields, issues } = audit(input);
  return { base, fields, issues };
}

export function audit(input: string) {
  const warnings: string[] = [];
  const issues: string[] = [];
  const fields: Campaign = {};
  let base = "";
  try {
    const url = parse(input);
    try {
      decodeURIComponent(url.search);
    } catch {
      issues.push("Invalid query encoding. Check percent escapes and UTF-8.");
    }
    const seen = new Set<string>();
    for (const [name, value] of [...url.searchParams]) {
      const label = name.toLowerCase();
      const suggestion = suggestKey(label);
      if (suggestion)
        issues.push("Check " + name + ". Did you mean " + suggestion + "?");
      if (!label.startsWith("utm_")) continue;
      if (seen.has(label)) issues.push("Duplicate " + label);
      if (label !== name) issues.push("Use lowercase " + label);
      const key = label.slice(4) as Key;
      if (keys.includes(key)) {
        if (!seen.has(label)) fields[key] = value;
        url.searchParams.delete(name);
      } else if (!suggestion && !extras.includes(key))
        warnings.push("Unexpected tracking parameter " + name);
      if (value !== value.trim()) warnings.push("Extra spaces in " + name);
      if (!value.trim() && !required.includes(key))
        warnings.push("Empty " + name);
      if (value.includes("_") && value.includes("-"))
        warnings.push("Mixed naming separators in " + name);
      if (/%[0-9a-f]{2}/i.test(value))
        warnings.push("Possible double encoding in " + name);
      seen.add(label);
    }
    base = url.href;
    for (const key of required)
      if (!fields[key]?.trim()) issues.push("Missing utm_" + key);
  } catch (e) {
    issues.push((e as Error).message);
  }
  return { base, fields, issues, warnings };
}

/** Explicit values override existing UTM parameters, including empty strings. */
export function build(
  input: string,
  fields: Campaign,
  style: Style = "Original",
) {
  const original = inspect(input);
  if (!original.base) throw new Error(original.issues[0]);
  const blocking = original.issues.find(
    (issue) =>
      !issue.startsWith("Missing ") && !issue.startsWith("Use lowercase "),
  );
  if (blocking) throw new Error(blocking);
  const url = parse(original.base);
  for (const key of keys) {
    const value = normalize(fields[key] ?? original.fields[key] ?? "", style);
    if (required.includes(key) && !value) throw new Error("Missing utm_" + key);
    if (value) url.searchParams.set("utm_" + key, value);
  }
  return url.href;
}

export const metaFields = {
  source: "{{site_source_name}}",
  medium: "paid_social",
  campaign: "{{campaign.name}}",
  content: "{{ad.name}}",
  term: "{{adset.name}}",
} as const;
const examples: Record<string, string> = {
  site_source_name: "ig",
  "campaign.name": "summer_launch",
  "ad.name": "beach_video",
  "adset.name": "returning_shoppers",
  "campaign.id": "10001",
  "ad.id": "10002",
  "adset.id": "10003",
  placement: "Instagram_Feed",
};
export function metaParameters(
  fields: Campaign = metaFields,
  style: Style = "Original",
) {
  const params = new URLSearchParams();
  for (const k of keys) {
    const v = normalize(fields[k] ?? "", style);
    if (v) params.set("utm_" + k, v);
  }
  return params
    .toString()
    .replace(/%7B%7B([a-z_.]+)%7D%7D/g, (raw, k) =>
      Object.hasOwn(examples, k) ? "{{" + k + "}}" : raw,
    );
}
export function previewMeta(input: string) {
  const url = parse(input);
  return url.href.replace(
    /(?:%7B%7B|\{\{)([a-z_.]+)(?:%7D%7D|\}\})/gi,
    (raw, k) => (Object.hasOwn(examples, k) ? examples[k] : raw),
  );
}
export function campaignName(pattern: string, values: Record<string, string>) {
  if (!pattern.trim() || pattern.length > 200)
    throw new Error("Use a pattern of 1 to 200 characters.");
  const name = pattern
    .trim()
    .replace(/\{([a-zA-Z][a-zA-Z0-9_]*)\}/g, (_, key) => {
      if (!Object.hasOwn(values, key) || !values[key].trim())
        throw new Error("Enter a value for " + key);
      return values[key].trim().replace(/\s+/g, "_");
    });
  if (/[{}]/.test(name))
    throw new Error("Use single braces around each field name.");
  return name;
}
