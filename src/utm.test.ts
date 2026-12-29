import { test, expect } from "vitest";
import { inspect, build, normalize } from "./utm";
import { bulk, sample, csv } from "./bulk";
const input = "https://example.org/path?a=1&a=2&utm_source=old#buy";
const fields = {
  source: "A+ & Café 東京",
  medium: "email",
  campaign: "Summer sale",
};
test("preserves encoded characters, duplicate non-UTMs and hashes", () => {
  const link = build(input, fields);
  expect(inspect(link)).toEqual({
    base: "https://example.org/path?a=1&a=2#buy",
    fields,
    issues: [],
  });
});
test("flags case insensitive duplicate keys and missing required values", () => {
  const result = inspect(input + "&unused");
  expect(result.issues).toEqual(["Missing utm_medium", "Missing utm_campaign"]);
  expect(
    inspect("https://example.org?utm_medium=1&UTM_MEDIUM=2").issues,
  ).toContain("Duplicate utm_medium");
});
test("rejects missing fields and unsafe links", () => {
  expect(() => build(input, {})).toThrow("utm_medium");
  for (const address of [
    "javascript:alert(1)",
    "https://example:pass@host",
    "invalid",
  ])
    expect(() => build(address, fields)).toThrow();
});
test("supports consistent case options", () => {
  expect(normalize(" My Big-CAMPAIGN ", "snake_case")).toBe("my_big_campaign");
  expect(normalize(" My_Big   Campaign ", "kebab-case")).toBe(
    "my-big-campaign",
  );
});
test("retains unknown UTM and clears optional fields", () => {
  const link = build("https://example.org/?utm_term=old&utm_custom=1", fields);
  expect(build(link, { term: "" })).toContain("utm_custom=1");
  expect(build(link, { term: "" })).not.toContain("utm_term=");
});
test("imports quoted CSV and isolates row errors", () => {
  const rows = bulk(
    sample + 'https://x.test/,"A,B",email,sale,,,\nno_url,google,cpc,sale,,,',
    "Original",
  );
  expect(rows[1].campaign_url).toContain("A%2CB");
  expect(rows[2].error).toContain("URL");
  expect(csv([{ name: "=123" }])).toContain("'=123");
});
test("rejects malformed input", () => {
  expect(() => bulk("missing,source\nx,y", "Original")).toThrow();
  expect(() => bulk("url,source\nx,y,z", "Original")).toThrow();
});
