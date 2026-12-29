# ApiClay for n8n (n8n-nodes-apiclay): API Gateway, Web Scraping and AI Agent Tool

Connect n8n workflows and AI Agents to 1,500+ APIs, scrape web pages to Markdown or JSON, run bulk Websets, and trigger on auto-managed signed webhooks.

## Why Use ApiClay with n8n

Most n8n workflows that pull external data require separate credentials, fragile HTTP Request nodes, custom pagination, and self-managed proxies or headless browsers. With `n8n-nodes-apiclay`, you configure a single `apiclay_*` key and run marketplace APIs, web extraction jobs, Scheduled Monitors, bulk Websets, Automations, and API spec imports through one consistent node.

- **One API key, 1,500+ APIs**: Discover and call third-party REST APIs, database APIs, and multi-source aggregators through `/v1/api/<vendor>/<path>` and `/v1/mcp`.
- **Automatic refunds on failed calls**: ApiClay uses vendor free trials first, then active plans, then pay-as-you-go credits, and refunds failed calls automatically.
- **Built-in browser rendering, HTML parsing, and binary files**: Convert dynamic web pages into Markdown, Page JSON, DOM JSON, semantic trees, links, screenshots (PNG), or PDFs without maintaining Playwright or Puppeteer servers. Binary responses are attached as n8n binary data automatically.
- **Dynamic resource dropdowns**: Pick existing Scheduled Monitors, Websets, Automations, and Client Apps directly from live dropdown menus inside n8n.
- **Native n8n AI Agent tool support**: The `ApiClay` node sets `usableAsTool: true`, so LLM agents in n8n can search the catalog, read schemas, call routes, run background async calls, and extract URLs directly.

## Key Features

- **ApiClay API Credentials (`apiClayApi`)**: Stores your `apiclay_*` buyer API key, optional Gateway Base URL (`https://api.apiclay.com`), and optional own-proxy host, username, and password. Connection testing runs a free `POST /v1/mcp` `ping` check.
- **ApiClay Action and AI Agent Node (`ApiClay`)**:
  - **Catalog and Calling (`searchApis`, `describeApi`, `callRoute`)**: Searches and describes APIs for free, calls any route with key-value query parameters and headers, supports `screenshot`/`screenshot_full`/`pdf` binary file attachments, background async runs, and optional own-proxy routing from your credential.
  - **URL Extraction (`extractUrl`, `extractUrlMcp`)**: Extracts a single URL or batches up to 20 URLs (parsing NDJSON results) with metered proxy pools or your credential's own proxy. Supports `markdown`, `page_json`, `json`, `semantic_tree`, `text`, `links`, and `xhr_json`.
  - **Client Apps Lifecycle (`listClientApps`, `createClientApp`, `addClientApp`, `updateClientApp`, `callAsClientApp`)**: Lists apps with pagination, creates public `app_*` web/iOS/Android apps with SDK snippets, adds routes or `https://` origins, pauses/resumes or updates limits, and test-calls routes.
  - **Scheduled Monitors (`listMonitors`, `getMonitor`, `createMonitor`, `updateMonitor`, `deleteMonitor`, `runMonitor`, `getMonitorDeliveries`)**: Full CRUD with quick Active/Paused toggle on `updateMonitor`, automatic 32-byte webhook secret generation on `createMonitor`, on-demand runs, and delivery logs with ISO 8601 timestamps.
  - **Bulk Websets (`listWebsets`, `createWebset`, `getWebset`, `getWebsetRows`, `exportWebset`, `controlWebset`)**: Creates up to 10,000-row enrichment or extract jobs, checks live progress (`status: "done"`, `counts.total`), paginates rows, exports JSONL/CSV download links, and pauses, resumes (with optional `max_cost_credits`), cancels, or deletes jobs.
  - **Async Run Control (`getAsyncRun`, `cancelAsyncRun`, `approveAsyncRun`)**: Polls status (`GET /v1/api/apiclay/runs/<run_id>`), cancels (`DELETE /v1/api/apiclay/runs/<run_id>`), or approves Stage 2 runs (`POST /v1/api/apiclay/runs/<run_id>/approve`).
  - **Account, Pricing, Automations, and Publishing (`getAccountStatus`, `getPricingCatalog`, `listAutomations`, `createAutomation`, `listAutomationRuns`, `importSpec`, `createApi`)**: Reads credit balances (`timezone`, 1-7 `days`, `start_date`), live proxy pricing, saved automations, pasted cURL/OpenAPI/Postman/HAR/Recorder imports, and public or private API listings.
- **ApiClay Monitor Trigger (`ApiClayTrigger`)**: Automatically creates the monitor with an auto-generated 32-byte signing secret on activation, deletes it on deactivation, supports `GET` and `POST` targets (query, body, headers, JSONPath diffs), verifies `X-ApiClay-Signature-256` with `crypto.timingSafeEqual` and 300-second replay protection, and emits ISO 8601 timestamps.
- **Verified Node Metadata**: Ships `ApiClay.node.json` and `ApiClayTrigger.node.json` codex files, [PRIVACY.md](PRIVACY.md), and an MIT `LICENSE` for n8n Community Node verification.

## Quick Start and Installation

### Install in n8n (Community Nodes)

1. Open your n8n instance and go to **Settings > Community Nodes**.
2. Select **Install a community node**.
3. Enter `n8n-nodes-apiclay` and confirm installation.
4. Create a buyer API key at [apiclay.com/dashboard/keys](https://apiclay.com/dashboard/keys).
5. In n8n, open **Credentials > New > ApiClay API**, paste your `apiclay_*` key, and click **Test** to verify connectivity.

### Install from Source

```bash
npm install
npm run build
npm test
```

## Configuration and Working Examples

### Call a Marketplace Route

Set **Operation** to `Call Route` and provide:

- **Vendor Username**: `acme-data`
- **Route Path**: `v2/products`
- **HTTP Method**: `GET`
- **Query Parameters**: add `q = wireless headphones` and `page = 1`

For slow routes (more than 30 seconds), enable **Run Asynchronously** under Additional Options and use **Get Async Run Status**, **Cancel Async Run**, or **Approve Async Run** with the returned `run_id`. For screenshots or PDFs, choose `Screenshot (PNG)`, `Full-Page Screenshot (PNG)`, or `PDF Document` in **HTML Output Mode** and the file is attached under the item's `binary.data` field.

### Extract a Webpage as Clean Markdown

Set **Operation** to `Extract URL`:

- **Extract Mode**: `Single URL`
- **Target URL**: `https://example.com/pricing`
- **Output Mode**: `Markdown`
- **Render Mode**: `Auto (Static then JS)`
- **Proxy Source**: `ApiClay Metered Proxy` (or `Use My Own Proxy (From Credential)`)

To extract up to 20 URLs in one request, switch **Extract Mode** to `Batch URLs (Up to 20)` and enter one URL per line. For larger or slow jobs, use `Create Webset` with `kind: "extract"`.

### Receive Auto-Managed Signed Scheduled Monitor Webhooks

1. Add **ApiClay Monitor Trigger** to an n8n workflow and select your **ApiClay API** credential.
2. Keep **Auto-Manage Monitor** enabled and enter **Target Vendor Username**, **Target Route Path**, and **Check Interval (Seconds)**.
3. Activate the workflow. n8n generates a random 32-byte signing secret automatically, creates the monitor, verifies every incoming delivery against `X-ApiClay-Signature-256`, and deletes the monitor on deactivation.

## Security and Privacy

- **Zero runtime dependencies**: Relies only on Node.js built-ins and the `n8n-workflow` peer dependency.
- **Credential protection**: Your API key and optional own-proxy password are stored encrypted by n8n. Saved own-proxy passwords are only sent to the matching proxy host. Caller headers cannot override `Authorization`, `Host`, `Cookie`, or `Proxy-Authorization`.
- **Clear error attribution**: ApiClay authentication (`401`/`403` `AUTH_FAILED`) and credit balance (`402` `INSUFFICIENT_BALANCE`) errors are distinguished from `401`/`402` responses returned by an upstream vendor API.
- **Timing-safe HMAC verification**: `ApiClayTrigger` computes `sha256=HMAC_SHA256(secret, "<X-ApiClay-Timestamp>.<raw body>")` over raw request bytes, compares digests with `crypto.timingSafeEqual`, checks the `monitor.changed` event header, and enforces a 300-second replay window.

## Local Development and Testing

Requires Node.js 18.17+.

```bash
npm test
npm install
npm run build
```

Scan the built package before publishing to npm:

```bash
npx @n8n/scan-community-package n8n-nodes-apiclay
```

## Resources and License

- Maintained by: ApiClay Team
- Website: [https://apiclay.com](https://apiclay.com)
- API Marketplace: [https://apiclay.com/discover](https://apiclay.com/discover)
- API Keys Dashboard: [https://apiclay.com/dashboard/keys](https://apiclay.com/dashboard/keys)
- LLM Documentation Index: [https://apiclay.com/llms.txt](https://apiclay.com/llms.txt)
- Plugin Privacy Policy: [PRIVACY.md](PRIVACY.md)
- Privacy Policy: [https://apiclay.com/privacy](https://apiclay.com/privacy)
- Terms of Service: [https://apiclay.com/terms](https://apiclay.com/terms)
- Support: [hello@apiclay.com](mailto:hello@apiclay.com) | [https://apiclay.com/contact](https://apiclay.com/contact)

Licensed under the MIT License.
