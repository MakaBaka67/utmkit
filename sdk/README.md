# UTMKit SDK

Zero runtime dependencies. ESM and TypeScript definitions for modern browsers and Node.js 22+.

Install the release archive directly from GitHub.

```sh
npm install https://github.com/neilangelomartinez/utmkit/releases/download/v2.0.0/neilangelomartinez-utmkit-2.0.0.tgz
```

```js
import { audit, build, metaParameters, previewMeta, campaignName } from "@neilangelomartinez/utmkit";

const campaign = campaignName("{region}_{product}", { region: "PH", product: "Gift Box" });
const link = build("https://example.org/shop", {
  source: "newsletter", medium: "email", campaign
});
console.log(audit(link));
const template = metaParameters();
console.log(template, previewMeta("https://example.org/?" + template));
```

Use `audit` for issues and advisory warnings, `inspect` for parsed fields, base and issues. Handle errors from `build` and `campaignName` on invalid input. Meta preview values are fictional. No network access or analytics delivery is involved.

To rebuild from the repository root run `npm ci`, then `cd sdk && npm pack`. The prepack hook builds from the same source as the web app and runs the SDK smoke checks.
