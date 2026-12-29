import assert from "node:assert/strict";
import { audit, build, metaParameters, previewMeta, campaignName } from "@neilangelomartinez/utmkit";
const link = build("https://example.org/?keep=1#sale", {
  source: "C++ & café", medium: "social", campaign: "Launch",
});
assert.equal(new URL(link).searchParams.get("utm_source"), "C++ & café");
assert.equal(new URL(link).hash, "#sale");
assert.equal(new URL(link).searchParams.get("keep"), "1");
assert.ok(audit(link.replace("utm_source", "utm_sorce")).issues.length);
assert.throws(() => build(link.replace("#sale", "&utm_source=second"), {}));
assert.match(metaParameters(), /{{campaign.name}}/);
assert.doesNotMatch(previewMeta("https://example.org/?" + metaParameters()), /{{/);
assert.equal(campaignName("{region}_{item}", {region:"PH",item:"Gift Box"}), "PH_Gift_Box");
