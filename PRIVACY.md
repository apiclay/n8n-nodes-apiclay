# Privacy Policy for ApiClay for n8n (n8n-nodes-apiclay)

Maintained by **ApiClay Team** (`hello@apiclay.com`).

## Data Collection Statement

The `n8n-nodes-apiclay` community node runs inside your n8n instance and does not collect, log, sell, or transmit telemetry or personal data to third-party analytics services.

## Categories of Data Handled

- **API Credentials**: Your ApiClay buyer API key (`apiclay_*`) and optional Gateway Base URL are stored encrypted by n8n and sent only in the `Authorization: Bearer` HTTPS header to the configured ApiClay gateway (`https://api.apiclay.com` by default). Separately, ApiClay's `/v1/mcp` server supports OAuth 2.1 for ChatGPT, Cursor, and live Client ID Metadata Document clients such as Claude, Claude Code, and VS Code; this n8n community node authenticates using your buyer API key.
- **Workflow Inputs**: Search queries, vendor usernames, route paths, query/body parameters, target webpage URLs, proxy settings, Client App parameters, Scheduled Monitor configs, Webset row payloads, Automation payloads, and API spec import/listing payloads are sent to the ApiClay gateway solely to execute the requested workflow operation.
- **Monitor Webhook Secrets**: When using `ApiClay Monitor Trigger`, your signing secret stays inside n8n (and is sent to `POST /v1/monitors` only if Auto-Manage Monitor is enabled) and is used in memory to compute timing-safe HMAC-SHA256 signatures against incoming `X-ApiClay-Signature-256` headers.

## Third-Party and Upstream API Forwarding

Requests sent from this node reach the ApiClay gateway (`https://api.apiclay.com`, or your configured gateway origin) to execute `/v1/mcp` tool calls, `/v1/api/<vendor>/<path>` route calls, `/v1/api/apiclay/extract` webpage extractions, and `/v1/` REST API operations (`/v1/monitors`, `/v1/websets`, `/v1/account/status`, `/v1/pricing/catalog`, `/v1/automations`, `/v1/import`, `/v1/apis`, `/v1/catalog/*`). For marketplace routes, ApiClay forwards only the route's declared public inputs to the chosen upstream API provider or target webpage, and strips forbidden credential headers (`Authorization`, `Cookie`, `Host`, `Proxy-Authorization`).

- ApiClay Privacy Policy: [https://apiclay.com/privacy](https://apiclay.com/privacy)
- ApiClay Terms of Service: [https://apiclay.com/terms](https://apiclay.com/terms)

## Contact

For privacy or security questions, email [hello@apiclay.com](mailto:hello@apiclay.com) or visit [https://apiclay.com/contact](https://apiclay.com/contact).
