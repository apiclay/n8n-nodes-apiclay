import type {
  IDataObject,
  IExecuteFunctions,
  INodeExecutionData,
  INodeType,
  INodeTypeDescription,
} from 'n8n-workflow';
import { NodeOperationError } from 'n8n-workflow';

// eslint-disable-next-line @typescript-eslint/no-var-requires
const core = require('../../lib/apiclay-core');

export class ApiClay implements INodeType {
  description: INodeTypeDescription = {
    displayName: 'ApiClay',
    name: 'apiClay',
    icon: 'file:apiclay.svg',
    group: ['transform'],
    version: 1,
    subtitle: '={{$parameter["operation"]}}',
    description:
      'Search, inspect, and call ApiClay marketplace APIs, extract webpages, and manage Client Apps, Monitors, Websets, Automations, and API listings',
    defaults: {
      name: 'ApiClay',
    },
    inputs: ['main'],
    outputs: ['main'],
    usableAsTool: true,
    credentials: [
      {
        name: 'apiClayApi',
        required: true,
      },
    ],
    properties: [
      {
        displayName: 'Operation',
        name: 'operation',
        type: 'options',
        noDataExpression: true,
        options: [
          {
            name: 'Search APIs',
            value: 'searchApis',
            description: 'Search the ApiClay marketplace via MCP (free; calls no billable route)',
            action: 'Search ApiClay marketplace APIs',
          },
          {
            name: 'Describe API',
            value: 'describeApi',
            description: 'Inspect routes, inputs, pricing, and examples for a vendor API (free)',
            action: 'Describe a vendor API',
          },
          {
            name: 'Call Route',
            value: 'callRoute',
            description: 'Call any ApiClay marketplace route via /v1/api/<vendor>/<path> (supports X-ApiClay-Async)',
            action: 'Call an ApiClay API route',
          },
          {
            name: 'Extract URL',
            value: 'extractUrl',
            description: 'Extract clean Markdown, JSON, links, or text from 1 or up to 20 URLs via /v1/api/apiclay/extract',
            action: 'Extract data from webpage URLs',
          },
          {
            name: 'Extract URL (MCP Tool)',
            value: 'extractUrlMcp',
            description: 'Extract 1 or up to 20 webpages via dedicated MCP tool apiclay_extract_url (billed)',
            action: 'Extract URLs via MCP tool',
          },
          {
            name: 'List Client Apps',
            value: 'listClientApps',
            description: 'List Client Apps or inspect one app, today stats, and SDK snippets via MCP (free)',
            action: 'List ApiClay Client Apps',
          },
          {
            name: 'Create Client App',
            value: 'createClientApp',
            description: 'Create a public web, iOS, or Android Client App with allowed routes and origins via MCP (free)',
            action: 'Create an ApiClay Client App',
          },
          {
            name: 'Add to Client App',
            value: 'addClientApp',
            description: 'Add API routes or https:// web origins to an existing Client App via MCP (free)',
            action: 'Add routes or origins to a Client App',
          },
          {
            name: 'Update Client App',
            value: 'updateClientApp',
            description: 'Pause/resume, remove routes/origins, or update limits on a Client App via MCP (free)',
            action: 'Update an ApiClay Client App',
          },
          {
            name: 'Call as Client App',
            value: 'callAsClientApp',
            description: 'Test-call an allowed route as a Client App with its limits enforced via MCP (billed)',
            action: 'Call a route as an ApiClay Client App',
          },
          {
            name: 'List Monitors',
            value: 'listMonitors',
            description: 'List all Scheduled Monitors via GET /v1/monitors (free)',
            action: 'List Scheduled Monitors',
          },
          {
            name: 'Get Monitor',
            value: 'getMonitor',
            description: 'Get one Scheduled Monitor with its last sample via GET /v1/monitors/<id> (free)',
            action: 'Get a Scheduled Monitor',
          },
          {
            name: 'Create Monitor',
            value: 'createMonitor',
            description: 'Create a Scheduled Monitor via POST /v1/monitors',
            action: 'Create a Scheduled Monitor',
          },
          {
            name: 'Update Monitor',
            value: 'updateMonitor',
            description: 'Update or pause/resume a Scheduled Monitor via PUT /v1/monitors/<id>',
            action: 'Update a Scheduled Monitor',
          },
          {
            name: 'Delete Monitor',
            value: 'deleteMonitor',
            description: 'Delete a Scheduled Monitor and its delivery log via DELETE /v1/monitors/<id>',
            action: 'Delete a Scheduled Monitor',
          },
          {
            name: 'Run Monitor Now',
            value: 'runMonitor',
            description: 'Run a Scheduled Monitor immediately via POST /v1/monitors/<id>/run (billed)',
            action: 'Run a Scheduled Monitor now',
          },
          {
            name: 'List Monitor Deliveries',
            value: 'getMonitorDeliveries',
            description: 'List recent webhook delivery attempts via GET /v1/monitors/<id>/deliveries (free)',
            action: 'List Scheduled Monitor deliveries',
          },
          {
            name: 'List Websets',
            value: 'listWebsets',
            description: 'List bulk Webset jobs via GET /v1/websets (free)',
            action: 'List Websets',
          },
          {
            name: 'Create Webset',
            value: 'createWebset',
            description: 'Create a bulk Webset job (up to 10,000 rows) via POST /v1/websets (billed)',
            action: 'Create a Webset job',
          },
          {
            name: 'Get Webset Status',
            value: 'getWebset',
            description: 'Check Webset progress, row counts, and spend via GET /v1/websets/<id> (free)',
            action: 'Get Webset status',
          },
          {
            name: 'Get Webset Rows',
            value: 'getWebsetRows',
            description: 'Fetch paginated Webset rows via GET /v1/websets/<id>/rows (free)',
            action: 'Get Webset rows',
          },
          {
            name: 'Export Webset',
            value: 'exportWebset',
            description: 'Request a JSONL or CSV download link via GET /v1/websets/<id>/export.<format> (free)',
            action: 'Export Webset file',
          },
          {
            name: 'Control Webset (Pause/Resume/Cancel/Delete)',
            value: 'controlWebset',
            description: 'Pause, resume, cancel, or delete a Webset via /v1/websets/<id>',
            action: 'Control a Webset job',
          },
          {
            name: 'Get Account Status',
            value: 'getAccountStatus',
            description: 'Fetch live credit balance, daily spend, and 30-day totals via GET /v1/account/status (free)',
            action: 'Get account credit status',
          },
          {
            name: 'Get Pricing Catalog',
            value: 'getPricingCatalog',
            description: 'Fetch live proxy pool prices, countries, and browser/CAPTCHA fees via GET /v1/pricing/catalog (free)',
            action: 'Get ApiClay pricing catalog',
          },
          {
            name: 'List Automations',
            value: 'listAutomations',
            description: 'List saved Automations via GET /v1/automations (free)',
            action: 'List Automations',
          },
          {
            name: 'Create Automation',
            value: 'createAutomation',
            description: 'Create an Automation via POST /v1/automations',
            action: 'Create an Automation',
          },
          {
            name: 'List Automation Runs',
            value: 'listAutomationRuns',
            description: 'List Automation execution history via GET /v1/automations/runs (free)',
            action: 'List Automation runs',
          },
          {
            name: 'Import Spec',
            value: 'importSpec',
            description: 'Parse pasted cURL, OpenAPI, Postman, HAR, or Recorder text into route drafts via POST /v1/import (free)',
            action: 'Import API spec into drafts',
          },
          {
            name: 'Create API Listing',
            value: 'createApi',
            description: 'Create a public or private API listing via POST /v1/apis (requires status and is_active)',
            action: 'Create an ApiClay API listing',
          },
        ],
        default: 'callRoute',
      },

      // ── Search APIs ──────────────────────────────────────────────────────
      {
        displayName: 'Search Query',
        name: 'query',
        type: 'string',
        default: '',
        placeholder: 'weather, ecommerce, flights',
        description: 'Keywords matching vendor username, title, description, tags, or category. Leave blank to list visible APIs.',
        displayOptions: { show: { operation: ['searchApis'] } },
      },
      {
        displayName: 'Category',
        name: 'category',
        type: 'string',
        default: '',
        description: 'Optional exact category name (case-insensitive)',
        displayOptions: { show: { operation: ['searchApis'] } },
      },
      {
        displayName: 'Datasource Type',
        name: 'datasourceType',
        type: 'options',
        default: '',
        options: [
          { name: 'Any', value: '' },
          { name: 'Custom HTTP API', value: 'custom_http_api' },
          { name: 'API Aggregator', value: 'api_aggregator' },
          { name: 'OpenAPI / Swagger', value: 'swagger' },
          { name: 'PostgreSQL', value: 'postgresql' },
          { name: 'MySQL', value: 'mysql' },
          { name: 'MongoDB', value: 'mongodb' },
          { name: 'Airtable', value: 'airtable' },
          { name: 'Excel / CSV', value: 'excel/csv' },
          { name: 'File', value: 'file' },
        ],
        displayOptions: { show: { operation: ['searchApis'] } },
      },
      {
        displayName: 'Limit',
        name: 'limit',
        type: 'number',
        default: 20,
        description: 'Maximum number of APIs to return',
        displayOptions: { show: { operation: ['searchApis'] } },
      },

      // ── Describe API, Call Route & Call as Client App: Vendor ────────────
      {
        displayName: 'Vendor Username',
        name: 'vendor',
        type: 'string',
        required: true,
        default: '',
        placeholder: 'acme-data',
        description: 'Vendor slug returned by Search APIs',
        displayOptions: { show: { operation: ['describeApi', 'callRoute', 'callAsClientApp'] } },
      },

      // ── Call Route & Call as Client App ──────────────────────────────────
      {
        displayName: 'Route Path',
        name: 'path',
        type: 'string',
        required: true,
        default: '',
        placeholder: 'search',
        description: 'Route path after /v1/api/<vendor>/ (or table name for database/spreadsheet APIs). Do not include query string.',
        displayOptions: { show: { operation: ['callRoute', 'callAsClientApp'] } },
      },
      {
        displayName: 'HTTP Method',
        name: 'method',
        type: 'options',
        options: [
          { name: 'GET', value: 'GET' },
          { name: 'POST', value: 'POST' },
          { name: 'PUT', value: 'PUT' },
          { name: 'PATCH', value: 'PATCH' },
          { name: 'DELETE', value: 'DELETE' },
        ],
        default: 'GET',
        displayOptions: { show: { operation: ['callRoute', 'callAsClientApp'] } },
      },
      {
        displayName: 'Query Parameters (JSON)',
        name: 'queryParams',
        type: 'json',
        default: '{}',
        description: 'JSON object of query parameters to send with the request',
        displayOptions: { show: { operation: ['callRoute', 'callAsClientApp'] } },
      },
      {
        displayName: 'Request Body (JSON)',
        name: 'body',
        type: 'json',
        default: '{}',
        description: 'JSON request body for POST, PUT, PATCH, or DELETE routes',
        displayOptions: { show: { operation: ['callRoute', 'callAsClientApp'], method: ['POST', 'PUT', 'PATCH', 'DELETE'] } },
      },
      {
        displayName: 'Additional Options',
        name: 'callOptions',
        type: 'collection',
        placeholder: 'Add Option',
        default: {},
        displayOptions: { show: { operation: ['callRoute'] } },
        options: [
          {
            displayName: 'Custom Headers (JSON)',
            name: 'headers',
            type: 'json',
            default: '{}',
            description: 'Additional public headers declared by the vendor route',
          },
          {
            displayName: 'HTML Output Mode (X-ApiClay-Html)',
            name: 'htmlMode',
            type: 'options',
            default: '',
            options: [
              { name: 'Route Default', value: '' },
              { name: 'JSON DOM', value: 'json' },
              { name: 'Page JSON', value: 'page_json' },
              { name: 'Markdown', value: 'markdown' },
              { name: 'Semantic Tree', value: 'semantic_tree' },
              { name: 'Visible Text', value: 'text' },
              { name: 'Links', value: 'links' },
              { name: 'Assets', value: 'assets' },
              { name: 'Intercepted XHR JSON', value: 'xhr_json' },
              { name: 'Raw HTML', value: 'raw' },
            ],
          },
          {
            displayName: 'Render Mode (X-ApiClay-Render)',
            name: 'renderMode',
            type: 'options',
            default: '',
            options: [
              { name: 'Route Default', value: '' },
              { name: 'Auto (Static then JS)', value: 'auto' },
              { name: 'Static HTTP', value: 'static' },
              { name: 'Headless Browser (JS)', value: 'js' },
            ],
          },
          {
            displayName: 'CSS Selector (X-ApiClay-Html-Selector)',
            name: 'htmlSelector',
            type: 'string',
            default: '',
            placeholder: 'main, article',
          },
          {
            displayName: 'Proxy Config (X-Proxy-Config JSON)',
            name: 'proxyConfig',
            type: 'json',
            default: '',
            placeholder: '{"apiclay":"residential","country":"US","cap_bytes":2000000}',
          },
          {
            displayName: 'Idempotency Request ID (X-Request-ID)',
            name: 'requestId',
            type: 'string',
            default: '',
          },
          {
            displayName: 'Run Asynchronously (X-ApiClay-Async)',
            name: 'asyncMode',
            type: 'boolean',
            default: false,
            description: 'Send X-ApiClay-Async: true for slow routes, then poll /v1/api/apiclay/runs/<id>. Not supported on apiclay/extract.',
          },
        ],
      },

      // ── Extract URL (REST & MCP) ─────────────────────────────────────────
      {
        displayName: 'Extract Mode',
        name: 'extractMode',
        type: 'options',
        options: [
          { name: 'Single URL (GET)', value: 'single' },
          { name: 'Batch URLs (POST, up to 20)', value: 'batch' },
        ],
        default: 'single',
        displayOptions: { show: { operation: ['extractUrl', 'extractUrlMcp'] } },
      },
      {
        displayName: 'Target URL',
        name: 'targetUrl',
        type: 'string',
        required: true,
        default: '',
        placeholder: 'https://example.com/pricing',
        displayOptions: { show: { operation: ['extractUrl', 'extractUrlMcp'], extractMode: ['single'] } },
      },
      {
        displayName: 'Target URLs (One Per Line or JSON Array)',
        name: 'targetUrls',
        type: 'string',
        typeOptions: { rows: 4 },
        required: true,
        default: '',
        placeholder: 'https://example.com/a\nhttps://example.com/b',
        displayOptions: { show: { operation: ['extractUrl', 'extractUrlMcp'], extractMode: ['batch'] } },
      },
      {
        displayName: 'Output Mode',
        name: 'outputMode',
        type: 'options',
        options: [
          { name: 'Markdown', value: 'markdown' },
          { name: 'Page JSON', value: 'page_json' },
          { name: 'JSON DOM Tree', value: 'json' },
          { name: 'Semantic Tree', value: 'semantic_tree' },
          { name: 'Visible Text', value: 'text' },
          { name: 'Links', value: 'links' },
          { name: 'Intercepted XHR JSON', value: 'xhr_json' },
        ],
        default: 'markdown',
        displayOptions: { show: { operation: ['extractUrl', 'extractUrlMcp'] } },
      },
      {
        displayName: 'Render Mode',
        name: 'renderMode',
        type: 'options',
        options: [
          { name: 'Auto (Static then JS)', value: 'auto' },
          { name: 'Static HTTP', value: 'static' },
          { name: 'Headless Browser (JS)', value: 'js' },
        ],
        default: 'auto',
        displayOptions: { show: { operation: ['extractUrl', 'extractUrlMcp'] } },
      },
      {
        displayName: 'Proxy Source',
        name: 'proxySource',
        type: 'options',
        options: [
          { name: 'ApiClay Metered Proxy', value: 'apiclay' },
          { name: 'Custom Proxy JSON', value: 'raw' },
        ],
        default: 'apiclay',
        description: 'Extraction requires a proxy choice (ApiClay metered pool or your own proxy).',
        displayOptions: { show: { operation: ['extractUrl', 'extractUrlMcp'] } },
      },
      {
        displayName: 'ApiClay Proxy Pool',
        name: 'apiclayProxyType',
        type: 'options',
        options: [
          { name: 'Residential', value: 'residential' },
          { name: 'Datacenter', value: 'datacenter' },
          { name: 'ISP', value: 'isp' },
          { name: 'Mobile', value: 'mobile' },
        ],
        default: 'residential',
        displayOptions: { show: { operation: ['extractUrl', 'extractUrlMcp'], proxySource: ['apiclay'] } },
      },
      {
        displayName: 'Proxy Country (ISO-2)',
        name: 'apiclayProxyCountry',
        type: 'string',
        default: 'US',
        placeholder: 'US',
        displayOptions: { show: { operation: ['extractUrl', 'extractUrlMcp'], proxySource: ['apiclay'] } },
      },
      {
        displayName: 'Proxy Data Cap (Bytes)',
        name: 'apiclayProxyCapBytes',
        type: 'number',
        default: 2000000,
        description: 'Maximum wire bytes billed for this extraction (failed calls are refunded).',
        displayOptions: { show: { operation: ['extractUrl', 'extractUrlMcp'], proxySource: ['apiclay'] } },
      },
      {
        displayName: 'Proxy Config (JSON)',
        name: 'extractProxyConfigJson',
        type: 'json',
        default: '{"apiclay":"residential","country":"US","cap_bytes":2000000}',
        displayOptions: { show: { operation: ['extractUrl', 'extractUrlMcp'], proxySource: ['raw'] } },
      },
      {
        displayName: 'Extract Options',
        name: 'extractOptions',
        type: 'collection',
        placeholder: 'Add Option',
        default: {},
        displayOptions: { show: { operation: ['extractUrl', 'extractUrlMcp'] } },
        options: [
          {
            displayName: 'CSS Selector (X-ApiClay-Html-Selector)',
            name: 'htmlSelector',
            type: 'string',
            default: '',
          },
          {
            displayName: 'Wait Until (X-ApiClay-Wait-Until)',
            name: 'waitUntil',
            type: 'options',
            default: '',
            options: [
              { name: 'Default', value: '' },
              { name: 'load', value: 'load' },
              { name: 'domcontentloaded', value: 'domcontentloaded' },
              { name: 'networkidle0', value: 'networkidle0' },
              { name: 'networkidle2', value: 'networkidle2' },
              { name: 'done', value: 'done' },
            ],
          },
          {
            displayName: 'Structured Extract Spec (JSON)',
            name: 'extractSpec',
            type: 'json',
            default: '',
            description: 'Optional X-ApiClay-Extract declarative schema object (REST extract only)',
          },
        ],
      },

      // ── Client Apps (MCP) ────────────────────────────────────────────────
      {
        displayName: 'Client App ID',
        name: 'appId',
        type: 'string',
        default: '',
        placeholder: 'app_1234abcd',
        description: 'Public Client App ID (optional for List Client Apps; required for Add, Update, and Call as Client App)',
        displayOptions: { show: { operation: ['listClientApps', 'addClientApp', 'updateClientApp', 'callAsClientApp'] } },
      },
      {
        displayName: 'Pagination Cursor',
        name: 'cursor',
        type: 'string',
        default: '',
        description: 'next_cursor returned by a previous List Client Apps call',
        displayOptions: { show: { operation: ['listClientApps'] } },
      },
      {
        displayName: 'App Name',
        name: 'appName',
        type: 'string',
        required: true,
        default: '',
        placeholder: 'Storefront Web App',
        description: 'Human-readable Client App name (1-80 characters)',
        displayOptions: { show: { operation: ['createClientApp'] } },
      },
      {
        displayName: 'Platform',
        name: 'platform',
        type: 'options',
        options: [
          { name: 'Web', value: 'web' },
          { name: 'iOS', value: 'ios' },
          { name: 'Android', value: 'android' },
        ],
        default: 'web',
        displayOptions: { show: { operation: ['createClientApp'] } },
      },
      {
        displayName: 'Idempotency Request ID',
        name: 'clientAppRequestId',
        type: 'string',
        default: '',
        placeholder: 'req_web_app_001',
        description: 'Optional 8-64 character idempotency ID (auto-generated if omitted)',
        displayOptions: { show: { operation: ['createClientApp'] } },
      },
      {
        displayName: 'Allowed Routes (JSON Array)',
        name: 'routesJson',
        type: 'json',
        default: '[{"vendor":"acme-data","method":"GET","path":"search"}]',
        description: 'JSON array of {vendor, method, path} route objects to allow or add',
        displayOptions: { show: { operation: ['createClientApp', 'addClientApp'] } },
      },
      {
        displayName: 'Web Origins (One Per Line or JSON Array)',
        name: 'webOrigins',
        type: 'string',
        typeOptions: { rows: 3 },
        default: '',
        placeholder: 'https://app.example.com',
        description: 'Optional https:// origins for web apps (localhost works automatically)',
        displayOptions: { show: { operation: ['createClientApp', 'addClientApp'] } },
      },
      {
        displayName: 'Update Options',
        name: 'clientAppUpdateOptions',
        type: 'collection',
        placeholder: 'Add Field',
        default: {},
        displayOptions: { show: { operation: ['updateClientApp'] } },
        options: [
          {
            displayName: 'Paused',
            name: 'paused',
            type: 'boolean',
            default: false,
            description: 'Set true to stop all calls for this Client App, false to resume',
          },
          {
            displayName: 'Localhost Calls Per Hour',
            name: 'localCallsPerHour',
            type: 'number',
            default: 300,
            description: 'Web only. 0 disables localhost calls',
          },
          {
            displayName: 'Spend Alert Credits Per Day',
            name: 'spendAlertCreditsPerDay',
            type: 'number',
            typeOptions: { minValue: 0 },
            default: 1,
            description: 'Daily credit spend threshold for owner alert email (0 disables)',
          },
          {
            displayName: 'Remove Routes (JSON Array)',
            name: 'removeRoutesJson',
            type: 'json',
            default: '',
            description: 'JSON array of {vendor, method, path} objects to remove',
          },
          {
            displayName: 'Remove Web Origins',
            name: 'removeWebOrigins',
            type: 'string',
            default: '',
            description: 'Newline or comma-separated https:// origins to remove',
          },
        ],
      },

      // -- Monitors (/v1/monitors) --
      {
        displayName: 'Monitor ID',
        name: 'monitorId',
        type: 'string',
        required: true,
        default: '',
        placeholder: '676f1234567890abcdef1234',
        displayOptions: {
          show: {
            operation: ['getMonitor', 'updateMonitor', 'deleteMonitor', 'runMonitor', 'getMonitorDeliveries'],
          },
        },
      },
      {
        displayName: 'Monitor Configuration (JSON)',
        name: 'monitorPayloadJson',
        type: 'json',
        required: true,
        default:
          '{"name":"Pricing Watcher","target":{"vendor":"acme-data","path":"pricing","method":"GET"},"schedule":{"interval_seconds":3600},"diff":{"mode":"sha256"},"webhook":{"url":"https://hooks.example.com/apiclay","secret":"change-me-strong-secret"},"active":true}',
        description: 'Monitor payload matching POST /v1/monitors and PUT /v1/monitors/<id>. Omit webhook.secret on update to keep existing secret.',
        displayOptions: { show: { operation: ['createMonitor', 'updateMonitor'] } },
      },

      // -- Websets (/v1/websets) --
      {
        displayName: 'Webset ID',
        name: 'websetId',
        type: 'string',
        required: true,
        default: '',
        placeholder: '676f1234567890abcdef5678',
        displayOptions: {
          show: { operation: ['getWebset', 'getWebsetRows', 'exportWebset', 'controlWebset'] },
        },
      },
      {
        displayName: 'Webset Configuration (JSON)',
        name: 'websetPayloadJson',
        type: 'json',
        required: true,
        default:
          '{"name":"Lead Enrichment","kind":"route","rows":[{"domain":"example.com"}],"target":{"vendor":"acme-data","path":"enrich","method":"GET"},"mapping":[{"column":"domain","target":"query","name":"domain"}],"concurrency":8,"max_cost_credits":2.0}',
        description: 'Webset job payload (up to 10,000 rows, kind "route" or "extract")',
        displayOptions: { show: { operation: ['createWebset'] } },
      },
      {
        displayName: 'Row Offset',
        name: 'websetOffset',
        type: 'number',
        typeOptions: { minValue: 0 },
        default: 0,
        displayOptions: { show: { operation: ['getWebsetRows'] } },
      },
      {
        displayName: 'Row Limit',
        name: 'websetLimit',
        type: 'number',
        default: 50,
        displayOptions: { show: { operation: ['getWebsetRows'] } },
      },
      {
        displayName: 'Export Format',
        name: 'websetExportFormat',
        type: 'options',
        options: [
          { name: 'JSONL', value: 'jsonl' },
          { name: 'CSV', value: 'csv' },
        ],
        default: 'jsonl',
        displayOptions: { show: { operation: ['exportWebset'] } },
      },
      {
        displayName: 'Webset Action',
        name: 'websetControlAction',
        type: 'options',
        options: [
          { name: 'Pause', value: 'pause' },
          { name: 'Resume', value: 'resume' },
          { name: 'Cancel', value: 'cancel' },
          { name: 'Delete', value: 'delete' },
        ],
        default: 'pause',
        displayOptions: { show: { operation: ['controlWebset'] } },
      },

      // -- Account Status (/v1/account/status) --
      {
        displayName: 'IANA Time Zone',
        name: 'accountTz',
        type: 'string',
        default: 'UTC',
        placeholder: 'America/New_York',
        displayOptions: { show: { operation: ['getAccountStatus'] } },
      },
      {
        displayName: 'Include Analytics',
        name: 'includeAnalytics',
        type: 'boolean',
        default: false,
        displayOptions: { show: { operation: ['getAccountStatus'] } },
      },

      // -- Automations (/v1/automations) --
      {
        displayName: 'Automation Payload (JSON)',
        name: 'automationPayloadJson',
        type: 'json',
        required: true,
        default: '{}',
        description: 'Automation definition JSON sent to POST /v1/automations',
        displayOptions: { show: { operation: ['createAutomation'] } },
      },
      {
        displayName: 'Automation ID (Optional Filter)',
        name: 'automationIdFilter',
        type: 'string',
        default: '',
        displayOptions: { show: { operation: ['listAutomationRuns'] } },
      },
      {
        displayName: 'Runs Limit',
        name: 'automationRunsLimit',
        type: 'number',
        default: 50,
        displayOptions: { show: { operation: ['listAutomationRuns'] } },
      },

      // -- Import Spec & Create API Listing (/v1/import, /v1/apis) --
      {
        displayName: 'Spec Content',
        name: 'importContent',
        type: 'string',
        typeOptions: { rows: 6 },
        required: true,
        default: '',
        placeholder: 'curl https://api.example.com/v1/items?q=demo',
        description: 'Pasted cURL, OpenAPI/Swagger, Postman collection, HAR, or Chrome Recorder text (up to 2 MB)',
        displayOptions: { show: { operation: ['importSpec'] } },
      },
      {
        displayName: 'Spec Kind',
        name: 'importKind',
        type: 'options',
        options: [
          { name: 'Auto-Detect', value: 'auto' },
          { name: 'cURL', value: 'curl' },
          { name: 'OpenAPI / Swagger', value: 'openapi' },
          { name: 'Postman Collection', value: 'postman' },
          { name: 'HAR', value: 'har' },
          { name: 'Chrome Recorder', value: 'recorder' },
        ],
        default: 'auto',
        displayOptions: { show: { operation: ['importSpec'] } },
      },
      {
        displayName: 'API Listing Payload (JSON)',
        name: 'apiCreatePayloadJson',
        type: 'json',
        required: true,
        default:
          '{"name":"My Custom API","short_title":"Structured product data API","version":"1.0","about":"Provides structured product pricing data.","category":"Data","tags":["data"],"pay_as_you_go_price":0.001,"status":"private","is_active":true,"datasource_type":"custom_http_api","custom_http_routes":[]}',
        description: 'Listing JSON sent to POST /v1/apis. Must include status ("public" or "private") and boolean is_active (true=Publish, false=Draft).',
        displayOptions: { show: { operation: ['createApi'] } },
      },
    ],
  };

  async execute(this: IExecuteFunctions): Promise<INodeExecutionData[][]> {
    const items = this.getInputData();
    const returnData: INodeExecutionData[] = [];
    const credentials = await this.getCredentials('apiClayApi');
    const apiKey = String(credentials.apiKey || '');
    const baseUrl = String(credentials.baseUrl || core.DEFAULT_BASE_URL);

    for (let i = 0; i < items.length; i++) {
      try {
        const operation = this.getNodeParameter('operation', i) as string;
        let output: IDataObject;

        if (operation === 'searchApis') {
          const req = core.buildMcpRequest({
            baseUrl,
            apiKey,
            toolName: 'apiclay_search_apis',
            argumentsObj: {
              query: this.getNodeParameter('query', i, '') as string,
              category: this.getNodeParameter('category', i, '') as string,
              datasource_type: this.getNodeParameter('datasourceType', i, '') as string,
              limit: this.getNodeParameter('limit', i, 20) as number,
            },
            id: i + 1,
          });
          const res = await core.executeApiClayRequest(req);
          output = core.unwrapMcpResult(res.data) as IDataObject;
        } else if (operation === 'describeApi') {
          const req = core.buildMcpRequest({
            baseUrl,
            apiKey,
            toolName: 'apiclay_describe_api',
            argumentsObj: {
              vendor: this.getNodeParameter('vendor', i) as string,
            },
            id: i + 1,
          });
          const res = await core.executeApiClayRequest(req);
          output = core.unwrapMcpResult(res.data) as IDataObject;
        } else if (operation === 'callRoute') {
          const method = this.getNodeParameter('method', i, 'GET') as string;
          const callOptions = this.getNodeParameter('callOptions', i, {}) as IDataObject;
          const req = core.buildGatewayRequest({
            baseUrl,
            apiKey,
            vendor: this.getNodeParameter('vendor', i) as string,
            path: this.getNodeParameter('path', i) as string,
            method,
            query: this.getNodeParameter('queryParams', i, '{}'),
            body: method !== 'GET' ? this.getNodeParameter('body', i, '{}') : undefined,
            headers: callOptions.headers,
            htmlMode: callOptions.htmlMode as string,
            renderMode: callOptions.renderMode as string,
            htmlSelector: callOptions.htmlSelector as string,
            proxyConfig: callOptions.proxyConfig,
            requestId: callOptions.requestId as string,
            asyncMode: callOptions.asyncMode === true,
          });
          const res = await core.executeApiClayRequest(req);
          output = {
            status: res.status,
            contentType: res.contentType,
            headers: res.headers,
            data: res.data,
          };
        } else if (operation === 'extractUrl') {
          const extractMode = this.getNodeParameter('extractMode', i, 'single') as string;
          const proxySource = this.getNodeParameter('proxySource', i, 'apiclay') as string;
          const extractOptions = this.getNodeParameter('extractOptions', i, {}) as IDataObject;
          const proxyConfig =
            proxySource === 'apiclay'
              ? {
                  apiclay: this.getNodeParameter('apiclayProxyType', i, 'residential') as string,
                  country: this.getNodeParameter('apiclayProxyCountry', i, 'US') as string,
                  cap_bytes: this.getNodeParameter('apiclayProxyCapBytes', i, 2000000) as number,
                }
              : this.getNodeParameter('extractProxyConfigJson', i);

          const req = core.buildExtractRequest({
            baseUrl,
            apiKey,
            mode: extractMode,
            url: extractMode === 'single' ? (this.getNodeParameter('targetUrl', i) as string) : undefined,
            urls: extractMode === 'batch' ? (this.getNodeParameter('targetUrls', i) as string) : undefined,
            outputMode: this.getNodeParameter('outputMode', i, 'markdown') as string,
            renderMode: this.getNodeParameter('renderMode', i, 'auto') as string,
            waitUntil: extractOptions.waitUntil as string,
            htmlSelector: extractOptions.htmlSelector as string,
            extractSpec: extractOptions.extractSpec,
            proxyConfig,
          });
          const res = await core.executeApiClayRequest(req);
          output = {
            status: res.status,
            contentType: res.contentType,
            headers: res.headers,
            data: res.data,
          };
        } else if (operation === 'extractUrlMcp') {
          const extractMode = this.getNodeParameter('extractMode', i, 'single') as string;
          const proxySource = this.getNodeParameter('proxySource', i, 'apiclay') as string;
          const extractOptions = this.getNodeParameter('extractOptions', i, {}) as IDataObject;
          const args: Record<string, unknown> = {
            format: this.getNodeParameter('outputMode', i, 'markdown') as string,
            render: this.getNodeParameter('renderMode', i, 'auto') as string,
          };
          if (extractMode === 'single') {
            args.url = this.getNodeParameter('targetUrl', i) as string;
          } else {
            args.urls = this.getNodeParameter('targetUrls', i) as string;
          }
          if (extractOptions.htmlSelector) args.selector = extractOptions.htmlSelector;
          if (proxySource === 'apiclay') {
            args.proxy_type = this.getNodeParameter('apiclayProxyType', i, 'residential') as string;
            args.country = this.getNodeParameter('apiclayProxyCountry', i, 'US') as string;
            args.cap_bytes = this.getNodeParameter('apiclayProxyCapBytes', i, 2000000) as number;
          } else {
            const rawProxy = core.normalizeProxyConfig(this.getNodeParameter('extractProxyConfigJson', i));
            if (rawProxy && rawProxy.apiclay) {
              args.proxy_type = rawProxy.apiclay;
              if (rawProxy.country) args.country = rawProxy.country;
              args.cap_bytes = rawProxy.cap_bytes;
            } else if (rawProxy && rawProxy.hostname) {
              args.hostname = rawProxy.hostname;
              args.username = rawProxy.username || '';
              args.password = rawProxy.password || '';
            }
          }
          const req = core.buildMcpRequest({
            baseUrl,
            apiKey,
            toolName: 'apiclay_extract_url',
            argumentsObj: args,
            id: i + 1,
          });
          const res = await core.executeApiClayRequest(req);
          output = core.unwrapMcpResult(res.data) as IDataObject;
        } else if (operation === 'listClientApps') {
          const req = core.buildMcpRequest({
            baseUrl,
            apiKey,
            toolName: 'apiclay_client_apps_list',
            argumentsObj: {
              app_id: this.getNodeParameter('appId', i, '') as string,
              cursor: this.getNodeParameter('cursor', i, '') as string,
            },
            id: i + 1,
          });
          const res = await core.executeApiClayRequest(req);
          output = core.unwrapMcpResult(res.data) as IDataObject;
        } else if (operation === 'createClientApp') {
          const req = core.buildMcpRequest({
            baseUrl,
            apiKey,
            toolName: 'apiclay_client_app_create',
            argumentsObj: {
              request_id: this.getNodeParameter('clientAppRequestId', i, '') as string,
              name: this.getNodeParameter('appName', i) as string,
              platform: this.getNodeParameter('platform', i, 'web') as string,
              routes: this.getNodeParameter('routesJson', i),
              web_origins: this.getNodeParameter('webOrigins', i, '') as string,
            },
            id: i + 1,
          });
          const res = await core.executeApiClayRequest(req);
          output = core.unwrapMcpResult(res.data) as IDataObject;
        } else if (operation === 'addClientApp') {
          const req = core.buildMcpRequest({
            baseUrl,
            apiKey,
            toolName: 'apiclay_client_app_add',
            argumentsObj: {
              app_id: this.getNodeParameter('appId', i) as string,
              routes: this.getNodeParameter('routesJson', i, ''),
              web_origins: this.getNodeParameter('webOrigins', i, '') as string,
            },
            id: i + 1,
          });
          const res = await core.executeApiClayRequest(req);
          output = core.unwrapMcpResult(res.data) as IDataObject;
        } else if (operation === 'updateClientApp') {
          const opts = this.getNodeParameter('clientAppUpdateOptions', i, {}) as IDataObject;
          const args: Record<string, unknown> = {
            app_id: this.getNodeParameter('appId', i) as string,
          };
          if (opts.paused !== undefined) args.paused = opts.paused;
          if (opts.localCallsPerHour !== undefined) args.local_calls_per_hour = opts.localCallsPerHour;
          if (opts.spendAlertCreditsPerDay !== undefined) {
            args.spend_alert_credits_per_day = opts.spendAlertCreditsPerDay;
          }
          if (opts.removeRoutesJson) args.remove_routes = opts.removeRoutesJson;
          if (opts.removeWebOrigins) args.remove_web_origins = opts.removeWebOrigins;
          const req = core.buildMcpRequest({
            baseUrl,
            apiKey,
            toolName: 'apiclay_client_app_update',
            argumentsObj: args,
            id: i + 1,
          });
          const res = await core.executeApiClayRequest(req);
          output = core.unwrapMcpResult(res.data) as IDataObject;
        } else if (operation === 'callAsClientApp') {
          const method = this.getNodeParameter('method', i, 'GET') as string;
          const req = core.buildMcpRequest({
            baseUrl,
            apiKey,
            toolName: 'apiclay_client_app_call',
            argumentsObj: {
              app_id: this.getNodeParameter('appId', i) as string,
              vendor: this.getNodeParameter('vendor', i) as string,
              path: this.getNodeParameter('path', i) as string,
              method,
              query: this.getNodeParameter('queryParams', i, '{}'),
              body: method !== 'GET' ? this.getNodeParameter('body', i, '{}') : undefined,
            },
            id: i + 1,
          });
          const res = await core.executeApiClayRequest(req);
          output = core.unwrapMcpResult(res.data) as IDataObject;
        } else if (operation === 'listMonitors') {
          const res = await core.executeApiClayRequest(core.buildMonitorListRequest({ baseUrl, apiKey }));
          output = res.data as IDataObject;
        } else if (operation === 'getMonitor') {
          const res = await core.executeApiClayRequest(
            core.buildMonitorGetRequest({ baseUrl, apiKey, monitorId: this.getNodeParameter('monitorId', i) as string }),
          );
          output = res.data as IDataObject;
        } else if (operation === 'createMonitor') {
          const res = await core.executeApiClayRequest(
            core.buildMonitorCreateRequest({
              baseUrl,
              apiKey,
              monitor: this.getNodeParameter('monitorPayloadJson', i),
            }),
          );
          output = res.data as IDataObject;
        } else if (operation === 'updateMonitor') {
          const res = await core.executeApiClayRequest(
            core.buildMonitorUpdateRequest({
              baseUrl,
              apiKey,
              monitorId: this.getNodeParameter('monitorId', i) as string,
              monitor: this.getNodeParameter('monitorPayloadJson', i),
            }),
          );
          output = res.data as IDataObject;
        } else if (operation === 'deleteMonitor') {
          const res = await core.executeApiClayRequest(
            core.buildMonitorDeleteRequest({
              baseUrl,
              apiKey,
              monitorId: this.getNodeParameter('monitorId', i) as string,
            }),
          );
          output = (res.data || { deleted: true }) as IDataObject;
        } else if (operation === 'runMonitor') {
          const res = await core.executeApiClayRequest(
            core.buildMonitorRunRequest({
              baseUrl,
              apiKey,
              monitorId: this.getNodeParameter('monitorId', i) as string,
            }),
          );
          output = res.data as IDataObject;
        } else if (operation === 'getMonitorDeliveries') {
          const res = await core.executeApiClayRequest(
            core.buildMonitorDeliveriesRequest({
              baseUrl,
              apiKey,
              monitorId: this.getNodeParameter('monitorId', i) as string,
            }),
          );
          output = res.data as IDataObject;
        } else if (operation === 'listWebsets') {
          const res = await core.executeApiClayRequest(core.buildWebsetListRequest({ baseUrl, apiKey }));
          output = res.data as IDataObject;
        } else if (operation === 'createWebset') {
          const res = await core.executeApiClayRequest(
            core.buildWebsetCreateRequest({
              baseUrl,
              apiKey,
              webset: this.getNodeParameter('websetPayloadJson', i),
            }),
          );
          output = res.data as IDataObject;
        } else if (operation === 'getWebset') {
          const res = await core.executeApiClayRequest(
            core.buildWebsetGetRequest({
              baseUrl,
              apiKey,
              websetId: this.getNodeParameter('websetId', i) as string,
            }),
          );
          output = res.data as IDataObject;
        } else if (operation === 'getWebsetRows') {
          const res = await core.executeApiClayRequest(
            core.buildWebsetRowsRequest({
              baseUrl,
              apiKey,
              websetId: this.getNodeParameter('websetId', i) as string,
              offset: this.getNodeParameter('websetOffset', i, 0) as number,
              limit: this.getNodeParameter('websetLimit', i, 50) as number,
            }),
          );
          output = res.data as IDataObject;
        } else if (operation === 'exportWebset') {
          const res = await core.executeApiClayRequest(
            core.buildWebsetExportRequest({
              baseUrl,
              apiKey,
              websetId: this.getNodeParameter('websetId', i) as string,
              format: this.getNodeParameter('websetExportFormat', i, 'jsonl') as string,
            }),
          );
          output = res.data as IDataObject;
        } else if (operation === 'controlWebset') {
          const action = this.getNodeParameter('websetControlAction', i, 'pause') as string;
          const websetId = this.getNodeParameter('websetId', i) as string;
          const req =
            action === 'delete'
              ? core.buildWebsetDeleteRequest({ baseUrl, apiKey, websetId })
              : core.buildWebsetActionRequest({ baseUrl, apiKey, websetId, action });
          const res = await core.executeApiClayRequest(req);
          output = (res.data || { ok: true, action, webset_id: websetId }) as IDataObject;
        } else if (operation === 'getAccountStatus') {
          const res = await core.executeApiClayRequest(
            core.buildAccountStatusRequest({
              baseUrl,
              apiKey,
              tz: this.getNodeParameter('accountTz', i, 'UTC') as string,
              includeAnalytics: this.getNodeParameter('includeAnalytics', i, false) as boolean,
            }),
          );
          output = res.data as IDataObject;
        } else if (operation === 'getPricingCatalog') {
          const res = await core.executeApiClayRequest(core.buildPricingCatalogRequest({ baseUrl, apiKey }));
          output = res.data as IDataObject;
        } else if (operation === 'listAutomations') {
          const res = await core.executeApiClayRequest(core.buildAutomationsListRequest({ baseUrl, apiKey }));
          output = res.data as IDataObject;
        } else if (operation === 'createAutomation') {
          const res = await core.executeApiClayRequest(
            core.buildAutomationCreateRequest({
              baseUrl,
              apiKey,
              automation: this.getNodeParameter('automationPayloadJson', i),
            }),
          );
          output = res.data as IDataObject;
        } else if (operation === 'listAutomationRuns') {
          const res = await core.executeApiClayRequest(
            core.buildAutomationRunsRequest({
              baseUrl,
              apiKey,
              automationId: this.getNodeParameter('automationIdFilter', i, '') as string,
              limit: this.getNodeParameter('automationRunsLimit', i, 50) as number,
            }),
          );
          output = res.data as IDataObject;
        } else if (operation === 'importSpec') {
          const res = await core.executeApiClayRequest(
            core.buildImportSpecRequest({
              baseUrl,
              apiKey,
              content: this.getNodeParameter('importContent', i) as string,
              kind: this.getNodeParameter('importKind', i, 'auto') as string,
            }),
          );
          output = res.data as IDataObject;
        } else if (operation === 'createApi') {
          const res = await core.executeApiClayRequest(
            core.buildCreateApiRequest({
              baseUrl,
              apiKey,
              apiPayload: this.getNodeParameter('apiCreatePayloadJson', i),
            }),
          );
          output = res.data as IDataObject;
        } else {
          throw new NodeOperationError(this.getNode(), `Unsupported operation: ${operation}`, { itemIndex: i });
        }

        returnData.push({ json: output, pairedItem: { item: i } });
      } catch (error) {
        if (this.continueOnFail()) {
          returnData.push({
            json: { error: error instanceof Error ? error.message : String(error) },
            pairedItem: { item: i },
          });
          continue;
        }
        throw new NodeOperationError(this.getNode(), error as Error, { itemIndex: i });
      }
    }

    return [returnData];
  }
}
