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

export function inspect(input: string) {
  const issues: string[] = [];
  const fields: Campaign = {};
  let base = "";
  try {
    const url = parse(input);
    const seen = new Set<string>();
    for (const [name, value] of [...url.searchParams]) {
      const label = name.toLowerCase();
      if (!label.startsWith("utm_")) continue;
      if (seen.has(label)) issues.push("Duplicate " + label);
      if (label !== name) issues.push("Use lowercase " + label);
      const key = label.slice(4) as Key;
      if (keys.includes(key)) {
        if (!seen.has(label)) fields[key] = value;
        url.searchParams.delete(name);
      }
      seen.add(label);
    }
    base = url.href;
    for (const key of required)
      if (!fields[key]?.trim()) issues.push("Missing utm_" + key);
  } catch (e) {
    issues.push((e as Error).message);
  }
  return { base, fields, issues };
}

/** Explicit values override existing UTM parameters, including empty strings. */
export function build(
  input: string,
  fields: Campaign,
  style: Style = "Original",
) {
  const original = inspect(input);
  if (!original.base) throw new Error(original.issues[0]);
  const url = parse(original.base);
  for (const key of keys) {
    const value = normalize(fields[key] ?? original.fields[key] ?? "", style);
    if (required.includes(key) && !value) throw new Error("Missing utm_" + key);
    if (value) url.searchParams.set("utm_" + key, value);
  }
  return url.href;
}
