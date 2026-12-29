# ApiClay for n8n (n8n-nodes-apiclay): API Gateway, Web Scraping and AI Agent Tool

Connect n8n workflows and AI Agents to 1,500+ APIs, scrape webpages to Markdown or JSON, run bulk Websets, and trigger on auto-managed signed webhooks.

## Why Use ApiClay with n8n

Most n8n workflows that pull external data require separate credentials, fragile HTTP Request nodes, custom pagination, and self-managed proxies or headless browsers. With `n8n-nodes-apiclay`, you configure a single `apiclay_*` key and run marketplace APIs, web extraction jobs, Scheduled Monitors, bulk Websets, Automations, and API spec imports through one consistent node.

- **One API key, 1,500+ APIs**: Discover and call third-party REST APIs, database APIs, and multi-source aggregators through `/v1/api/<vendor>/<path>` and `/v1/mcp`.
- **Automatic refunds on failed calls**: ApiClay uses vendor free trials first, then active plans, then pay-as-you-go credits, and refunds failed calls automatically.
- **Built-in browser rendering and HTML parsing**: Convert dynamic web pages into Markdown, Page JSON, DOM JSON, semantic trees, links, or text without maintaining Playwright or Puppeteer servers.
- **Native n8n AI Agent tool support**: The `ApiClay` node sets `usableAsTool: true`, so LLM agents in n8n can search the catalog, read schemas, call routes, run background async calls (`X-ApiClay-Async`), and extract URLs directly.

## Key Features

- **ApiClay API Credentials (`apiClayApi`)**: Stores your `apiclay_*` buyer API key and optional Gateway Base URL (`https://api.apiclay.com`). Connection testing runs a free `POST /v1/mcp` `ping` check.
- **ApiClay Action and AI Agent Node (`ApiClay`)**:
  - **Catalog and Calling (`searchApis`, `describeApi`, `callRoute`)**: Calls `apiclay_search_apis` and `apiclay_describe_api` on `/v1/mcp` (free), and invokes any route at `/v1/api/<vendor>/<path>` with query params, JSON bodies, custom public headers, `X-Request-ID`, `X-ApiClay-Async`, and HTML/render/proxy overrides.
  - **URL Extraction (`extractUrl`, `extractUrlMcp`)**: Extracts a single URL via `GET /v1/api/apiclay/extract`, batches 1 to 20 URLs via `POST /v1/api/apiclay/extract` (parsing `application/x-ndjson`), or calls the dedicated `apiclay_extract_url` MCP tool. Supports `markdown`, `page_json`, `json`, `semantic_tree`, `text`, `links`, and `xhr_json`.
  - **Client Apps Lifecycle (`listClientApps`, `createClientApp`, `addClientApp`, `updateClientApp`, `callAsClientApp`)**: Calls all five Client Apps MCP tools on `/v1/mcp` to list apps and daily spend, provision public `app_*` web/iOS/Android Client Apps with SDK install/start/call code, add routes or `https://` origins, pause/resume or adjust limits, and test-call routes under the app's permission group.
  - **Scheduled Monitors (`listMonitors`, `getMonitor`, `createMonitor`, `updateMonitor`, `deleteMonitor`, `runMonitor`, `getMonitorDeliveries`)**: Full CRUD, on-demand run (`POST /v1/monitors/<id>/run`), and delivery logs (`GET /v1/monitors/<id>/deliveries`).
  - **Bulk Websets (`listWebsets`, `createWebset`, `getWebset`, `getWebsetRows`, `exportWebset`, `controlWebset`)**: Create up to 10,000-row enrichment or extract jobs via `POST /v1/websets`, paginate rows, export JSONL/CSV download links, and pause, resume, cancel, or delete jobs.
  - **Account, Pricing, Automations, and Publishing (`getAccountStatus`, `getPricingCatalog`, `listAutomations`, `createAutomation`, `listAutomationRuns`, `importSpec`, `createApi`)**: Read live credit balances and proxy pricing, manage Automations, parse pasted cURL/OpenAPI/Postman/HAR/Recorder specs via `POST /v1/import`, and create public or private API listings (`status` + `is_active`) via `POST /v1/apis`.
- **ApiClay Monitor Trigger (`ApiClayTrigger`)**: Supports automatic monitor lifecycle registration (`GET/POST/DELETE /v1/monitors`) when activating or deactivating an n8n workflow, verifies `X-ApiClay-Signature-256` with `crypto.timingSafeEqual` and timestamp replay protection, and rejects invalid deliveries with HTTP `401`.
- **Verified Node Metadata**: Ships `ApiClay.node.json` and `ApiClayTrigger.node.json` codex files, [PRIVACY.md](PRIVACY.md), and an MIT `LICENSE` for n8n Community Node verification. Supports all 18 ApiClay MCP tools plus the `/v1/` REST API and `/v1/api/apiclay/extract`.

## Common Use Cases

1. **AI Agent research and RAG ingestion**: Attach the `ApiClay` node as a tool to an n8n AI Agent so it can find data APIs, inspect their parameters, and pull clean Markdown from live webpages into your vector store.
2. **Competitor price and availability alerts**: Add `ApiClay Monitor Trigger` with Auto-Manage Monitor enabled so n8n registers a Scheduled Monitor via `POST /v1/monitors`, verifies incoming `monitor.changed` webhooks, and posts alerts to Slack, Teams, or email.
3. **Large-scale enrichment with Websets**: Submit up to 10,000 rows in one `Create Webset` call with a `max_cost_credits` cap, poll `Get Webset Status`, and pull structured results or JSONL/CSV exports.
4. **JavaScript-heavy web scraping without headless browser ops**: Switch `Render Mode` to `auto` or `js` with `X-ApiClay-Html: markdown` or `page_json` to pull structured data from SPAs.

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
- **Query Parameters (JSON)**:

```json
{
  "q": "wireless headphones",
  "page": 1
}
```

For slow routes, enable **Run Asynchronously (X-ApiClay-Async)** under Additional Options and poll `/v1/api/apiclay/runs/<id>`.

### Extract a Webpage as Clean Markdown

Set **Operation** to `Extract URL`:

- **Extract Mode**: `Single URL (GET)`
- **Target URL**: `https://example.com/pricing`
- **Output Mode**: `markdown`
- **Render Mode**: `auto`
- **CSS Selector** (optional): `main, article`
- **Proxy Source**: `ApiClay Metered Proxy` (`residential`, country `US`, cap `2000000` bytes)

To extract up to 20 URLs in one request, switch **Extract Mode** to `Batch URLs (POST, up to 20)` and paste one URL per line or a JSON array.

### Receive Auto-Managed Signed Scheduled Monitor Webhooks

1. Add **ApiClay Monitor Trigger** to an n8n workflow and select your **ApiClay API** credential.
2. Keep **Auto-Manage Monitor via /v1/monitors** enabled, fill in **Target Vendor Username**, **Target Route Path**, **Check Interval (Seconds)** (300 to 604800), and an 8-256 character **Webhook Secret**.
3. Activate the workflow. n8n calls `POST /v1/monitors` with its Production Webhook URL and deletes the monitor via `DELETE /v1/monitors/<id>` if you deactivate the workflow.
4. Incoming deliveries are verified before execution and pass `monitor_id`, `vendor`, `path`, `previous_hash`, `current_hash`, `sample` (UTF-8 string), and `_apiclay` delivery metadata to downstream nodes.

## Security and Privacy

- **Zero runtime dependencies**: The package relies only on Node.js built-ins and the `n8n-workflow` peer dependency.
- **Credential protection**: Your API key is stored encrypted by n8n and sent only in the `Authorization: Bearer` header. Caller-supplied custom headers cannot override `Authorization`, `Host`, `Cookie`, or `Proxy-Authorization`.
- **Input and path validation**: Vendor slugs, resource IDs, and route paths reject traversal segments (`..`, `%2e`, `%2f`, `%5c`) and control characters, and public `app_*` Client App ID inputs reject secret `apiclay_*` API keys. Server-side business rules are enforced authoritatively by the ApiClay gateway.
- **Timing-safe HMAC verification**: `ApiClayTrigger` computes `sha256=HMAC_SHA256(secret, "<X-ApiClay-Timestamp>.<raw body>")` over raw request bytes, compares digests with `crypto.timingSafeEqual`, checks the event header (`monitor.changed`), and rejects stale timestamps outside the configured tolerance window with HTTP `401`.

## FAQ

### Does searching, describing, or checking account status cost credits?
No. `Search APIs`, `Describe API`, `List/Create/Add/Update Client App`, `List/Get/Delete Monitors`, `List Monitor Deliveries`, `List/Get/Rows/Export Websets`, `Get Account Status`, `Get Pricing Catalog`, `List Automations`, `List Automation Runs`, and `Import Spec` are free. Only `Call Route`, `Extract URL`, `Call as Client App`, `Run Monitor Now`, scheduled monitor runs, and Webset row executions spend credits.

### What happens if an upstream API or webpage extraction fails?
ApiClay refunds failed gateway calls and failed URLs in a batch extraction automatically. You are only charged for successful responses.

### Why is a proxy configuration required for Extract URL?
`/v1/api/apiclay/extract` always routes traffic through either an ApiClay metered proxy pool (`{"apiclay":"residential","country":"US","cap_bytes":2000000}`) or your own proxy (`{"hostname":"host:port","username":"","password":""}`). Setting `cap_bytes` caps maximum metered bandwidth per request.

### Can I use this node with n8n AI Agents?
Yes. `ApiClay.node.ts` sets `usableAsTool: true`, so you can attach it directly to an AI Agent node in n8n.

### Can I point the node at a custom or dedicated ApiClay gateway?
Yes. Change **Gateway Base URL** in your `ApiClay API` credential from `https://api.apiclay.com` to your dedicated gateway origin.

## Local Development and Testing

Requires Node.js 18.17+.

```bash
npm test
npm install
npm run build
```

You can also scan the built package with the n8n community package linter before publishing to npm:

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
