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

import { audit, metaParameters, previewMeta, campaignName } from "./utm";
test("rejects ambiguous UTM input before normalization in bulk mode", () => {
  const rows = bulk(
    "url,medium,campaign\nhttps://shop.example/?utm_source=meta&UTM_SOURCE=google,cpc,launch",
    "Original",
  );
  expect(rows[0].error).toContain("Duplicate utm_source");
  expect(rows[0].campaign_url).toBe("");
  expect(() => bulk("url,source,utm_source\nx,a,b", "Original")).toThrow(
    /duplicate/i,
  );
  expect(() => bulk("url,utm_sorce\nx,a", "Original")).toThrow(/utm_source/);
});
test("audits malformed encoding, unknown keys, and transposed names", () => {
  const url =
    "https://example.org/?utm_source=google&utm_campaign=hello&utm_medium=cpc";
  expect(inspect(url + "&utm_sorce=foo").issues.join()).toContain("utm_source");
  expect(inspect(url + "&utm_medimu=foo").issues.join()).toContain(
    "utm_medium",
  );
  expect(audit(url + "&utm_custom=hello").warnings.join()).toContain(
    "utm_custom",
  );
  expect(audit(url + "&utm_content=%FF").issues.join()).toContain("encoding");
  expect(audit(url + "&utm_term=spring_sale-test").warnings.join()).toContain(
    "separator",
  );
  expect(inspect(url + "&utm_source_platform=foo").issues).toEqual([]);
});
test("generates Meta templates with unencoded macros and fictional examples", () => {
  const params = metaParameters();
  expect(params).toContain("utm_source={{site_source_name}}");
  expect(params).toContain("utm_campaign={{campaign.name}}");
  expect(previewMeta("https://example.org/?" + params)).toContain(
    "utm_source=ig",
  );
});
test("formats configurable campaign names and catches missing fields", () => {
  expect(
    campaignName("{country}_{product}-{date}", {
      country: "PH",
      product: "gift box",
      date: "20270101",
    }),
  ).toBe("PH_gift_box-20270101");
  expect(() => campaignName("{country}_{brand}", { country: "PH" })).toThrow(
    /brand/,
  );
});
import { templateFile } from "./workflows";
test("rejects malformed macros without mutating macro names during formatting", () => {
  expect(() => metaParameters({ campaign: "{{ad.copy}}" })).toThrow(
    "Unsupported Meta",
  );
  expect(metaParameters(undefined, "kebab-case")).toContain(
    "{{site_source_name}}",
  );
  expect(metaParameters(undefined, "kebab-case")).toContain(
    "utm_medium=paid-social",
  );
});
test("imports valid JSON templates and rejects duplicate names and invalid fields", () => {
  const valid = {
    name: "Demo",
    style: "Original",
    form: {
      url: "https://example.org",
      ...fields,
      term: "",
      content: "",
      id: "",
    },
  };
  const data = JSON.stringify([valid]);
  expect(templateFile(data, [])).toEqual([valid]);
  expect(() => templateFile(data, templateFile(data, []))).toThrow("Duplicate");
  expect(() =>
    templateFile(
      JSON.stringify([
        { ...valid, form: { ...valid.form, url: "javascript:alert(1)" } },
      ]),
      [],
    ),
  ).toThrow("HTTP");
  expect(() =>
    templateFile(JSON.stringify([{ ...valid, form: {} }]), []),
  ).toThrow("form fields");
});
