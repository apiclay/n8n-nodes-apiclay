import type {
  IDataObject,
  IExecuteFunctions,
  ILoadOptionsFunctions,
  INodeExecutionData,
  INodePropertyOptions,
  INodeType,
  INodeTypeDescription,
} from 'n8n-workflow';
import { NodeOperationError } from 'n8n-workflow';

// eslint-disable-next-line @typescript-eslint/no-var-requires
const core = require('../../lib/apiclay-core');

function binaryFileNameFromContentType(contentType: string): string {
  const ct = String(contentType || '').toLowerCase();
  if (ct.includes('image/png')) return 'response.png';
  if (ct.includes('image/jpeg') || ct.includes('image/jpg')) return 'response.jpg';
  if (ct.includes('image/webp')) return 'response.webp';
  if (ct.includes('image/gif')) return 'response.gif';
  if (ct.includes('application/pdf')) return 'response.pdf';
  if (ct.includes('spreadsheetml') || ct.includes('ms-excel')) return 'response.xlsx';
  if (ct.includes('zip')) return 'response.zip';
  return 'response.bin';
}

export class ApiClay implements INodeType {
  description: INodeTypeDescription = {
    displayName: 'ApiClay',
    name: 'apiClay',
    icon: 'file:apiclay.svg',
    group: ['transform'],
    version: 1,
    subtitle: '={{$parameter["operation"]}}',
    description:
      'Search, inspect, and call marketplace APIs, extract web pages, and manage client apps, scheduled monitors, bulk websets, automations, and API listings.',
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
            description: 'Finds APIs in the marketplace by keyword, category, or type. Free.',
            action: 'Search marketplace APIs',
          },
          {
            name: 'Describe API',
            value: 'describeApi',
            description: 'Finds the routes, inputs, pricing, and examples of a vendor API. Free.',
            action: 'Describe a vendor API',
          },
          {
            name: 'Call Route',
            value: 'callRoute',
            description: 'Calls any marketplace API route. Supports binary file outputs and background async runs. Uses credits.',
            action: 'Call a marketplace API route',
          },
          {
            name: 'Extract URL',
            value: 'extractUrl',
            description: 'Extracts clean Markdown, JSON, links, or text from 1 or up to 20 web pages. Uses credits.',
            action: 'Extract data from web page URLs',
          },
          {
            name: 'Extract URL via MCP',
            value: 'extractUrlMcp',
            description: 'Extracts 1 or up to 20 web pages through the MCP extraction tool. Uses credits.',
            action: 'Extract URLs via MCP',
          },
          {
            name: 'List Client Apps',
            value: 'listClientApps',
            description: 'Lists client apps or inspects one app, daily usage, and SDK snippets. Free.',
            action: 'List client apps',
          },
          {
            name: 'Create Client App',
            value: 'createClientApp',
            description: 'Creates a public web, iOS, or Android client app with allowed routes and origins. Free.',
            action: 'Create a client app',
          },
          {
            name: 'Add to Client App',
            value: 'addClientApp',
            description: 'Adds allowed API routes or https:// web origins to an existing client app. Free.',
            action: 'Add routes or origins to a client app',
          },
          {
            name: 'Update Client App',
            value: 'updateClientApp',
            description: 'Pauses or resumes a client app, removes routes or origins, or updates limits. Free.',
            action: 'Update a client app',
          },
          {
            name: 'Call as Client App',
            value: 'callAsClientApp',
            description: 'Test-calls an allowed route as a client app with its limits enforced. Uses credits.',
            action: 'Call a route as a client app',
          },
          {
            name: 'List Monitors',
            value: 'listMonitors',
            description: 'Lists all scheduled monitors. Free.',
            action: 'List scheduled monitors',
          },
          {
            name: 'Get Monitor',
            value: 'getMonitor',
            description: 'Gets one scheduled monitor and its latest saved sample. Free.',
            action: 'Get a scheduled monitor',
          },
          {
            name: 'Create Monitor',
            value: 'createMonitor',
            description: 'Creates a scheduled monitor that watches a route for changes.',
            action: 'Create a scheduled monitor',
          },
          {
            name: 'Update Monitor',
            value: 'updateMonitor',
            description: 'Pauses, resumes, or updates settings on a scheduled monitor.',
            action: 'Update a scheduled monitor',
          },
          {
            name: 'Delete Monitor',
            value: 'deleteMonitor',
            description: 'Permanently deletes a scheduled monitor and its delivery log.',
            action: 'Delete a scheduled monitor',
          },
          {
            name: 'Run Monitor Now',
            value: 'runMonitor',
            description: 'Runs a scheduled monitor immediately. Slow runs may still finish and bill if a step times out. Uses credits.',
            action: 'Run a scheduled monitor now',
          },
          {
            name: 'List Monitor Deliveries',
            value: 'getMonitorDeliveries',
            description: 'Lists recent webhook delivery attempts for a scheduled monitor. Free.',
            action: 'List scheduled monitor deliveries',
          },
          {
            name: 'List Websets',
            value: 'listWebsets',
            description: 'Lists bulk webset jobs. Free.',
            action: 'List websets',
          },
          {
            name: 'Create Webset',
            value: 'createWebset',
            description: 'Submits up to 10,000 rows for background API enrichment or web page extraction. Uses credits.',
            action: 'Create a bulk webset job',
          },
          {
            name: 'Get Webset Status',
            value: 'getWebset',
            description: 'Checks webset progress, counts, and spend. Terminal status is "done". Free.',
            action: 'Get webset status',
          },
          {
            name: 'Get Webset Rows',
            value: 'getWebsetRows',
            description: 'Fetches paginated result rows for a webset. Free.',
            action: 'Get webset rows',
          },
          {
            name: 'Export Webset',
            value: 'exportWebset',
            description: 'Requests a JSONL or CSV download link for a webset. Free.',
            action: 'Export webset file',
          },
          {
            name: 'Control Webset',
            value: 'controlWebset',
            description: 'Pauses, resumes, cancels, or permanently deletes a webset job.',
            action: 'Control a webset job',
          },
          {
            name: 'Get Account Status',
            value: 'getAccountStatus',
            description: 'Fetches live credit balance, daily spend, and totals for up to 7 days. Free.',
            action: 'Get account credit status',
          },
          {
            name: 'Get Pricing Catalog',
            value: 'getPricingCatalog',
            description: 'Fetches live proxy pool prices, countries, and browser or CAPTCHA fees. Free.',
            action: 'Get pricing catalog',
          },
          {
            name: 'List Automations',
            value: 'listAutomations',
            description: 'Lists saved automations. Free.',
            action: 'List automations',
          },
          {
            name: 'Create Automation',
            value: 'createAutomation',
            description: 'Creates an automation. It is saved and does not run by itself.',
            action: 'Create an automation',
          },
          {
            name: 'List Automation Runs',
            value: 'listAutomationRuns',
            description: 'Lists execution history for automations. Free.',
            action: 'List automation runs',
          },
          {
            name: 'Import Spec',
            value: 'importSpec',
            description: 'Parses pasted cURL, OpenAPI, Postman, HAR, or Recorder text into route drafts. Free.',
            action: 'Import API spec into drafts',
          },
          {
            name: 'Create API Listing',
            value: 'createApi',
            description: 'Creates a public or private API listing.',
            action: 'Create an API listing',
          },
          {
            name: 'Get Async Run Status',
            value: 'getAsyncRun',
            description: 'Checks status and output for a background async run. Free.',
            action: 'Get async run status',
          },
          {
            name: 'Cancel Async Run',
            value: 'cancelAsyncRun',
            description: 'Cancels an active or approving background async run. Free.',
            action: 'Cancel an async run',
          },
          {
            name: 'Approve Async Run',
            value: 'approveAsyncRun',
            description: 'Approves a Stage 2 async run that is awaiting approval.',
            action: 'Approve an async run',
          },
        ],
        default: 'callRoute',
      },

      // -- Destructive Action Notices --
      {
        displayName: 'This action permanently deletes the scheduled monitor and its delivery log. This cannot be undone.',
        name: 'deleteMonitorNotice',
        type: 'notice',
        default: '',
        displayOptions: { show: { operation: ['deleteMonitor'] } },
      },
      {
        displayName: 'Cancelling or deleting a webset cannot be undone.',
        name: 'controlWebsetNotice',
        type: 'notice',
        default: '',
        displayOptions: { show: { operation: ['controlWebset'], websetControlAction: ['cancel', 'delete'] } },
      },

      // -- Search APIs --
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
        description: 'Optional exact category name (case-insensitive).',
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
        description: 'Maximum number of APIs to return.',
        displayOptions: { show: { operation: ['searchApis'] } },
      },

      // -- Describe API, Call Route & Call as Client App: Vendor --
      {
        displayName: 'Vendor Username',
        name: 'vendor',
        type: 'string',
        required: true,
        default: '',
        placeholder: 'acme-data',
        description: 'Vendor slug returned by Search APIs.',
        displayOptions: { show: { operation: ['describeApi', 'callRoute', 'callAsClientApp'] } },
      },

      // -- Call Route & Call as Client App --
      {
        displayName: 'Route Path',
        name: 'path',
        type: 'string',
        required: true,
        default: '',
        placeholder: 'search',
        description: 'Route path from Describe API (or table name for database/spreadsheet APIs). Do not include query strings.',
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
        displayName: 'Query Parameters',
        name: 'queryParametersUi',
        type: 'fixedCollection',
        typeOptions: { multipleValues: true },
        placeholder: 'Add Parameter',
        default: {},
        description: 'Key-value query parameters sent with the request.',
        displayOptions: { show: { operation: ['callRoute', 'callAsClientApp'] } },
        options: [
          {
            displayName: 'Parameter',
            name: 'parameter',
            values: [
              { displayName: 'Name', name: 'name', type: 'string', default: '' },
              { displayName: 'Value', name: 'value', type: 'string', default: '' },
            ],
          },
        ],
      },
      {
        displayName: 'Query Parameters (JSON Override)',
        name: 'queryParams',
        type: 'json',
        default: '',
        description: 'Optional JSON object of query parameters. Merged with Query Parameters above.',
        displayOptions: { show: { operation: ['callRoute', 'callAsClientApp'] } },
      },
      {
        displayName: 'Request Body (JSON)',
        name: 'body',
        type: 'json',
        default: '',
        description: 'Optional JSON request body for POST, PUT, PATCH, or DELETE routes. Leave blank for GET or HEAD.',
        displayOptions: { show: { operation: ['callRoute', 'callAsClientApp'] } },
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
            displayName: 'Custom Headers',
            name: 'headersUi',
            type: 'fixedCollection',
            typeOptions: { multipleValues: true },
            placeholder: 'Add Header',
            default: {},
            description: 'Additional public headers declared by the vendor route.',
            options: [
              {
                displayName: 'Header',
                name: 'parameter',
                values: [
                  { displayName: 'Name', name: 'name', type: 'string', default: '' },
                  { displayName: 'Value', name: 'value', type: 'string', default: '' },
                ],
              },
            ],
          },
          {
            displayName: 'Custom Headers (JSON Override)',
            name: 'headers',
            type: 'json',
            default: '',
            description: 'Optional JSON object of additional public headers declared by the vendor route.',
          },
          {
            displayName: 'HTML Output Mode',
            name: 'htmlMode',
            type: 'options',
            default: '',
            description: 'Converts HTML responses into a structured format or binary capture (header X-ApiClay-Html).',
            options: [
              { name: 'Route Default', value: '' },
              { name: 'JSON DOM', value: 'json' },
              { name: 'Page JSON', value: 'page_json' },
              { name: 'Markdown', value: 'markdown' },
              { name: 'Semantic Tree', value: 'semantic_tree' },
              { name: 'Visible Text', value: 'text' },
              { name: 'Links', value: 'links' },
              { name: 'Assets', value: 'assets' },
              { name: 'Screenshot (PNG)', value: 'screenshot' },
              { name: 'Full-Page Screenshot (PNG)', value: 'screenshot_full' },
              { name: 'PDF Document', value: 'pdf' },
              { name: 'Intercepted XHR JSON', value: 'xhr_json' },
              { name: 'Raw HTML', value: 'raw' },
            ],
          },
          {
            displayName: 'Render Mode',
            name: 'renderMode',
            type: 'options',
            default: '',
            description: 'Controls whether HTML pages use static HTTP or a headless browser (header X-ApiClay-Render).',
            options: [
              { name: 'Route Default', value: '' },
              { name: 'Auto (Static then JS)', value: 'auto' },
              { name: 'Static HTTP', value: 'static' },
              { name: 'Headless Browser (JS)', value: 'js' },
            ],
          },
          {
            displayName: 'CSS Selector',
            name: 'htmlSelector',
            type: 'string',
            default: '',
            placeholder: 'main, article',
            description: 'Optional CSS selector to scope HTML extraction (header X-ApiClay-Html-Selector).',
          },
          {
            displayName: 'Use My Own Proxy',
            name: 'useOwnProxy',
            type: 'boolean',
            default: false,
            description: 'Route this request through the own-proxy host, username, and password saved in your ApiClay credential.',
          },
          {
            displayName: 'Proxy Config (JSON)',
            name: 'proxyConfig',
            type: 'json',
            default: '',
            placeholder: '{"apiclay":"residential","country":"US","cap_bytes":2000000}',
            description: 'Optional proxy configuration JSON (header X-Proxy-Config). Ignored when Use My Own Proxy is enabled.',
          },
          {
            displayName: 'Idempotency Key',
            name: 'requestId',
            type: 'string',
            default: '',
            description: 'Optional request ID for idempotent retries (header X-Request-ID).',
          },
          {
            displayName: 'Run Asynchronously',
            name: 'asyncMode',
            type: 'boolean',
            default: false,
            description: 'For routes that take more than 30 seconds, returns a run ID immediately (header X-ApiClay-Async). Poll vendor "apiclay" path "runs/<run_id>" for the result. Not supported on extract.',
          },
        ],
      },

      // -- Extract URL (REST & MCP) --
      {
        displayName: 'Extract Mode',
        name: 'extractMode',
        type: 'options',
        options: [
          { name: 'Single URL', value: 'single' },
          { name: 'Batch URLs (Up to 20)', value: 'batch' },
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
        description: 'Public http(s) web page address. For slow or large extraction jobs, use Create Webset with kind "extract".',
        displayOptions: { show: { operation: ['extractUrl', 'extractUrlMcp'], extractMode: ['single'] } },
      },
      {
        displayName: 'Target URLs',
        name: 'targetUrls',
        type: 'string',
        typeOptions: { rows: 4 },
        required: true,
        default: '',
        placeholder: 'https://example.com/a\nhttps://example.com/b',
        description: 'One URL per line (or JSON array), up to 20 URLs. For larger or slow batches, use Create Webset with kind "extract".',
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
        description: 'Format returned for extracted page content (header X-ApiClay-Html).',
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
        description: 'Static HTTP, headless browser rendering, or automatic escalation (header X-ApiClay-Render).',
        displayOptions: { show: { operation: ['extractUrl', 'extractUrlMcp'] } },
      },
      {
        displayName: 'Proxy Source',
        name: 'proxySource',
        type: 'options',
        options: [
          { name: 'ApiClay Metered Proxy', value: 'apiclay' },
          { name: 'Use My Own Proxy (From Credential)', value: 'own' },
          { name: 'Custom Proxy JSON', value: 'raw' },
        ],
        default: 'apiclay',
        description: 'Extraction routes traffic through a metered proxy pool or your own proxy saved in your credential.',
        displayOptions: { show: { operation: ['extractUrl', 'extractUrlMcp'] } },
      },
      {
        displayName: 'Proxy Pool',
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
        displayName: 'Proxy Country',
        name: 'apiclayProxyCountry',
        type: 'string',
        default: 'US',
        placeholder: 'US',
        description: 'Two-letter ISO country code.',
        displayOptions: { show: { operation: ['extractUrl', 'extractUrlMcp'], proxySource: ['apiclay'] } },
      },
      {
        displayName: 'Proxy Data Cap (Bytes)',
        name: 'apiclayProxyCapBytes',
        type: 'number',
        default: 2000000,
        description: 'Maximum wire bytes billed for this extraction. Failed calls are refunded.',
        displayOptions: { show: { operation: ['extractUrl', 'extractUrlMcp'], proxySource: ['apiclay'] } },
      },
      {
        displayName: 'Proxy Config (JSON)',
        name: 'extractProxyConfigJson',
        type: 'json',
        default: '{"apiclay":"residential","country":"US","cap_bytes":2000000}',
        description: 'Custom proxy JSON (header X-Proxy-Config). If targeting your saved own-proxy host, omit the password here so it is filled from your credential.',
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
            displayName: 'CSS Selector',
            name: 'htmlSelector',
            type: 'string',
            default: '',
            description: 'Optional CSS selector to scope extraction (header X-ApiClay-Html-Selector).',
          },
          {
            displayName: 'Wait Until',
            name: 'waitUntil',
            type: 'options',
            default: '',
            description: 'Optional browser wait condition when rendering JavaScript (header X-ApiClay-Wait-Until).',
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
            description: 'Optional declarative schema object for structured extraction (header X-ApiClay-Extract, Extract URL only).',
          },
        ],
      },

      // -- Client Apps --
      {
        displayName: 'Client App',
        name: 'appId',
        type: 'options',
        typeOptions: {
          loadOptionsMethod: 'getClientApps',
        },
        required: true,
        default: '',
        description: 'Select an existing Client App or switch to Expression mode to pass an app_* ID.',
        displayOptions: { show: { operation: ['addClientApp', 'updateClientApp', 'callAsClientApp'] } },
      },
      {
        displayName: 'Client App',
        name: 'appIdFilter',
        type: 'options',
        typeOptions: {
          loadOptionsMethod: 'getClientAppsOptional',
        },
        default: '',
        description: 'Optional Client App to inspect in detail. Leave as All Client Apps to list all.',
        displayOptions: { show: { operation: ['listClientApps'] } },
      },
      {
        displayName: 'Pagination Cursor',
        name: 'cursor',
        type: 'string',
        default: '',
        description: 'Cursor returned by a previous List Client Apps call.',
        displayOptions: { show: { operation: ['listClientApps'] } },
      },
      {
        displayName: 'App Name',
        name: 'appName',
        type: 'string',
        required: true,
        default: '',
        placeholder: 'Storefront Web App',
        description: 'Human-readable Client App name.',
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
        displayName: 'Idempotency Key',
        name: 'clientAppRequestId',
        type: 'string',
        default: '',
        placeholder: 'req_web_app_001',
        description: 'Optional idempotency key (auto-generated if left blank).',
        displayOptions: { show: { operation: ['createClientApp'] } },
      },
      {
        displayName: 'Allowed Routes (JSON Array)',
        name: 'routesJson',
        type: 'json',
        default: '',
        placeholder: '[{"vendor":"acme-data","method":"GET","path":"search"}]',
        description: 'JSON array of {"vendor","method","path"} route objects to allow or add.',
        displayOptions: { show: { operation: ['createClientApp', 'addClientApp'] } },
      },
      {
        displayName: 'Web Origins',
        name: 'webOrigins',
        type: 'string',
        typeOptions: { rows: 3 },
        default: '',
        placeholder: 'https://app.example.com',
        description: 'Optional https:// origins for web apps, one per line (localhost works automatically).',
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
            description: 'Turn on to pause all calls for this client app, or off to resume.',
          },
          {
            displayName: 'Localhost Calls Per Hour',
            name: 'localCallsPerHour',
            type: 'number',
            default: 300,
            description: 'Web apps only. Set 0 to disable localhost calls.',
          },
          {
            displayName: 'Spend Alert Credits Per Day',
            name: 'spendAlertCreditsPerDay',
            type: 'number',
            typeOptions: { minValue: 0 },
            default: 1,
            description: 'Daily credit spend threshold for owner alert email (0 disables).',
          },
          {
            displayName: 'Remove Routes (JSON Array)',
            name: 'removeRoutesJson',
            type: 'json',
            default: '',
            description: 'JSON array of {"vendor","method","path"} objects to remove.',
          },
          {
            displayName: 'Remove Web Origins',
            name: 'removeWebOrigins',
            type: 'string',
            typeOptions: { rows: 3 },
            default: '',
            description: 'Optional https:// origins to remove, one per line.',
          },
        ],
      },

      // -- Monitors --
      {
        displayName: 'Monitor',
        name: 'monitorId',
        type: 'options',
        typeOptions: {
          loadOptionsMethod: 'getMonitors',
        },
        required: true,
        default: '',
        description: 'Select an existing scheduled monitor or use Expression mode to pass a monitor ID.',
        displayOptions: {
          show: {
            operation: ['getMonitor', 'updateMonitor', 'deleteMonitor', 'runMonitor', 'getMonitorDeliveries'],
          },
        },
      },
      {
        displayName: 'Active',
        name: 'monitorActive',
        type: 'options',
        options: [
          { name: 'Unchanged (Use Payload JSON)', value: '' },
          { name: 'Active (Resume)', value: 'true' },
          { name: 'Paused', value: 'false' },
        ],
        default: '',
        description: 'Quickly pause or resume the monitor without supplying the full JSON payload.',
        displayOptions: { show: { operation: ['updateMonitor'] } },
      },
      {
        displayName: 'Monitor Name',
        name: 'monitorName',
        type: 'string',
        default: '',
        placeholder: 'Pricing Watcher',
        description: 'Required, unless you fill in the JSON box below.',
        displayOptions: { show: { operation: ['createMonitor'] } },
      },
      {
        displayName: 'Vendor Username',
        name: 'monitorVendor',
        type: 'string',
        default: '',
        placeholder: 'acme-data',
        description: 'The API to watch, as shown by Search APIs. Required, unless you fill in the JSON box below.',
        displayOptions: { show: { operation: ['createMonitor'] } },
      },
      {
        displayName: 'Route Path',
        name: 'monitorPath',
        type: 'string',
        default: '',
        placeholder: 'pricing',
        description: 'The part after /v1/api/vendor/. Describe API shows the paths. Required, unless you fill in the JSON box below.',
        displayOptions: { show: { operation: ['createMonitor'] } },
      },
      {
        displayName: 'Webhook URL',
        name: 'monitorWebhookUrl',
        type: 'string',
        default: '',
        placeholder: 'https://example.com/hook',
        description: 'ApiClay sends a signed message here when something changes. A signing secret is made for you; to check signatures, set your own secret in the ApiClay dashboard. Required, unless you fill in the JSON box below.',
        displayOptions: { show: { operation: ['createMonitor'] } },
      },
      {
        displayName: 'Check Interval (Seconds)',
        name: 'monitorIntervalSeconds',
        type: 'number',
        default: 3600,
        description: 'How often to check, from 300 to 604800 seconds.',
        displayOptions: { show: { operation: ['createMonitor'] } },
      },
      {
        displayName: 'HTTP Method',
        name: 'monitorMethod',
        type: 'options',
        options: [
          { name: 'GET', value: 'GET' },
          { name: 'POST', value: 'POST' },
        ],
        default: 'GET',
        displayOptions: { show: { operation: ['createMonitor'] } },
      },
      {
        displayName: 'Query Parameters',
        name: 'monitorQueryUi',
        type: 'fixedCollection',
        typeOptions: { multipleValues: true },
        placeholder: 'Add Query Parameter',
        default: {},
        displayOptions: { show: { operation: ['createMonitor'] } },
        options: [
          {
            name: 'parameter',
            displayName: 'Parameter',
            values: [
              { displayName: 'Name', name: 'name', type: 'string', default: '' },
              { displayName: 'Value', name: 'value', type: 'string', default: '' },
            ],
          },
        ],
      },
      {
        displayName: 'Request Body (JSON)',
        name: 'monitorBodyJson',
        type: 'json',
        default: '',
        description: 'Sent with each check, for example {"currency":"usd"}.',
        displayOptions: { show: { operation: ['createMonitor'], monitorMethod: ['POST'] } },
      },
      {
        displayName: 'Diff Mode',
        name: 'monitorDiffMode',
        type: 'options',
        options: [
          { name: 'Any Change in the Answer', value: 'sha256' },
          { name: 'Only Chosen Fields', value: 'jsonpath' },
        ],
        default: 'sha256',
        description: 'What counts as a change.',
        displayOptions: { show: { operation: ['createMonitor'] } },
      },
      {
        displayName: 'JSONPath Expressions',
        name: 'monitorDiffPaths',
        type: 'string',
        typeOptions: { rows: 3 },
        default: '',
        placeholder: 'data.items[0].price\ndata.status',
        description: 'The fields to watch, one per line.',
        displayOptions: { show: { operation: ['createMonitor'], monitorDiffMode: ['jsonpath'] } },
      },
      {
        displayName: 'Start Active',
        name: 'monitorStartActive',
        type: 'boolean',
        default: true,
        description: 'Whether the monitor starts checking right away.',
        displayOptions: { show: { operation: ['createMonitor'] } },
      },
      {
        displayName: 'Monitor Configuration (JSON)',
        name: 'monitorPayloadJson',
        type: 'json',
        default: '',
        placeholder:
          '{"name":"Pricing Watcher","target":{"vendor":"acme-data","path":"pricing","method":"GET"},"schedule":{"interval_seconds":3600},"diff":{"mode":"sha256"},"webhook":{"url":"YOUR_WEBHOOK_ADDRESS"},"active":true}',
        description: 'Advanced. If you fill in this box, only this box is used and the separate fields above are ignored. Monitor settings JSON. If webhook.url is set without webhook.secret, a strong 32-byte signing secret is generated automatically (you can set your own in the ApiClay dashboard).',
        displayOptions: { show: { operation: ['createMonitor'] } },
      },
      {
        displayName: 'Monitor Configuration (JSON)',
        name: 'monitorUpdatePayloadJson',
        type: 'json',
        required: false,
        default: '',
        description: 'Optional full monitor replacement JSON (omit webhook.secret to keep existing secret). Leave blank when only changing Active above.',
        displayOptions: { show: { operation: ['updateMonitor'] } },
      },

      // -- Websets --
      {
        displayName: 'Webset',
        name: 'websetId',
        type: 'options',
        typeOptions: {
          loadOptionsMethod: 'getWebsets',
        },
        required: true,
        default: '',
        description: 'Select an existing webset or use Expression mode to pass a webset ID.',
        displayOptions: {
          show: { operation: ['getWebset', 'getWebsetRows', 'exportWebset', 'controlWebset'] },
        },
      },
      {
        displayName: 'Webset Name',
        name: 'websetName',
        type: 'string',
        default: '',
        placeholder: 'Lead Enrichment',
        description: 'Required, unless you fill in the JSON box below.',
        displayOptions: { show: { operation: ['createWebset'] } },
      },
      {
        displayName: 'Kind',
        name: 'websetKind',
        type: 'options',
        options: [
          { name: 'Call an API for Each Row', value: 'route' },
          { name: 'Read a Web Page for Each Row', value: 'extract' },
        ],
        default: 'route',
        displayOptions: { show: { operation: ['createWebset'] } },
      },
      {
        displayName: 'Rows (JSON Array)',
        name: 'websetRowsJson',
        type: 'json',
        default: '',
        placeholder: '[{"station":"KJFK"},{"station":"KLAX"}]',
        description: 'Up to 10,000 rows with the same columns, for example [{"station":"KJFK"},{"station":"KLAX"}]. To read web pages, each row needs the column "url". Required, unless you fill in the JSON box below.',
        displayOptions: { show: { operation: ['createWebset'] } },
      },
      {
        displayName: 'Route Target (JSON)',
        name: 'websetTargetJson',
        type: 'json',
        default: '',
        placeholder: '{"vendor":"apiweathergov","path":"get_station","method":"GET"}',
        description: 'The API to call for each row, for example {"vendor":"apiweathergov","path":"get_station","method":"GET"}.',
        displayOptions: { show: { operation: ['createWebset'], websetKind: ['route'] } },
      },
      {
        displayName: 'Column Mapping (JSON Array)',
        name: 'websetMappingJson',
        type: 'json',
        default: '',
        placeholder: '[{"column":"station","target":"query","name":"stationId"}]',
        description: 'Which column fills which input of the API, for example [{"column":"station","target":"query","name":"stationId"}]. The target is query, body, header or path.',
        displayOptions: { show: { operation: ['createWebset'], websetKind: ['route'] } },
      },
      {
        displayName: 'Extract Options (JSON)',
        name: 'websetExtractJson',
        type: 'json',
        default: '',
        placeholder: '{"output_mode":"markdown","render_mode":"auto","proxy":{"visibility":"apiclay","type":"residential","country":"US"}}',
        description: 'How each page is read, for example {"output_mode":"markdown","render_mode":"auto","proxy":{"visibility":"apiclay","type":"residential","country":"US"}}. The output_mode is markdown, text, json, links, semantic_tree or xhr_json.',
        displayOptions: { show: { operation: ['createWebset'], websetKind: ['extract'] } },
      },
      {
        displayName: 'Concurrency',
        name: 'websetConcurrency',
        type: 'number',
        default: 8,
        description: 'How many rows run at the same time, from 1 to 50.',
        displayOptions: { show: { operation: ['createWebset'] } },
      },
      {
        displayName: 'Max Cost (Credits)',
        name: 'websetCreateMaxCost',
        type: 'string',
        default: '',
        placeholder: '2.0',
        description: 'The most credits this job may use. Leave empty for no limit.',
        displayOptions: { show: { operation: ['createWebset'] } },
      },
      {
        displayName: 'Webset Configuration (JSON)',
        name: 'websetPayloadJson',
        type: 'json',
        default: '',
        placeholder:
          '{"name":"Lead Enrichment","kind":"route","rows":[{"domain":"example.com"}],"target":{"vendor":"acme-data","path":"enrich","method":"GET"},"mapping":[{"column":"domain","target":"query","name":"domain"}],"concurrency":8,"max_cost_credits":2.0}',
        description: 'Advanced. If you fill in this box, only this box is used and the separate fields above are ignored. Up to 10,000 rows. For kind "route", mapping targets are query, body, header, or path. For kind "extract", each row needs "url" and extract options look like {"output_mode":"markdown","render_mode":"auto","proxy":{"visibility":"apiclay","type":"residential","country":"US"}} (output_mode: markdown, text, json, links, semantic_tree, xhr_json). Finished jobs have status "done" and nested counts.total.',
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
      {
        displayName: 'Max Cost Credits (Optional)',
        name: 'websetMaxCostCredits',
        type: 'string',
        default: '',
        placeholder: '5.0',
        description: 'Optional new credit spend cap when resuming a paused or cost-capped webset. Leave blank to keep the current cap.',
        displayOptions: { show: { operation: ['controlWebset'], websetControlAction: ['resume'] } },
      },

      // -- Async Runs --
      {
        displayName: 'Async Run ID',
        name: 'asyncRunId',
        type: 'string',
        required: true,
        default: '',
        placeholder: '66f1a2b3c4d5e6f708192a3b',
        description: 'Run ID returned when calling a route with Run Asynchronously enabled.',
        displayOptions: { show: { operation: ['getAsyncRun', 'cancelAsyncRun', 'approveAsyncRun'] } },
      },
      {
        displayName: 'Cancel Only If Approving',
        name: 'asyncCancelOnlyApproving',
        type: 'boolean',
        default: false,
        description: 'When enabled, cancels the run only if it is currently in the approving state.',
        displayOptions: { show: { operation: ['cancelAsyncRun'] } },
      },
      {
        displayName: 'Approval Inputs (JSON)',
        name: 'asyncApproveInputsJson',
        type: 'json',
        default: '',
        description: 'Optional JSON object of approval inputs required for Stage 2 execution.',
        displayOptions: { show: { operation: ['approveAsyncRun'] } },
      },

      // -- Account Status --
      {
        displayName: 'IANA Time Zone',
        name: 'accountTz',
        type: 'string',
        default: 'UTC',
        placeholder: 'America/New_York',
        description: 'Time zone used for daily spend buckets (returned as "timezone" in the response).',
        displayOptions: { show: { operation: ['getAccountStatus'] } },
      },
      {
        displayName: 'Number of Days',
        name: 'accountDays',
        type: 'number',
        typeOptions: { minValue: 1, maxValue: 7 },
        default: 7,
        description: 'How many days of daily spend to return, from 1 to 7.',
        displayOptions: { show: { operation: ['getAccountStatus'] } },
      },
      {
        displayName: 'Start Date',
        name: 'accountStartDate',
        type: 'string',
        default: '',
        placeholder: '2026-12-01',
        description: 'Optional first day (YYYY-MM-DD). Leave blank for the most recent days.',
        displayOptions: { show: { operation: ['getAccountStatus'] } },
      },
      {
        displayName: 'Include Analytics',
        name: 'includeAnalytics',
        type: 'boolean',
        default: false,
        description: 'Also return per-API daily calls, spend, and hourly totals for these days.',
        displayOptions: { show: { operation: ['getAccountStatus'] } },
      },

      // -- Automations --
      {
        displayName: 'Automation Payload (JSON)',
        name: 'automationPayloadJson',
        type: 'json',
        required: true,
        default: '{"name":"Daily Sync","upstream_url":"https://api.example.com/data"}',
        description: 'Requires at least "name" and "upstream_url". Saved automations do not run by themselves; configure triggers at https://apiclay.com/dashboard/automations.',
        displayOptions: { show: { operation: ['createAutomation'] } },
      },
      {
        displayName: 'Automation',
        name: 'automationIdFilter',
        type: 'options',
        typeOptions: {
          loadOptionsMethod: 'getAutomations',
        },
        default: '',
        description: 'Optional automation to filter runs by.',
        displayOptions: { show: { operation: ['listAutomationRuns'] } },
      },
      {
        displayName: 'Runs Limit',
        name: 'automationRunsLimit',
        type: 'number',
        default: 50,
        displayOptions: { show: { operation: ['listAutomationRuns'] } },
      },

      // -- Import Spec & Create API Listing --
      {
        displayName: 'Spec Content',
        name: 'importContent',
        type: 'string',
        typeOptions: { rows: 6 },
        required: true,
        default: '',
        placeholder: 'curl https://api.example.com/v1/items?q=demo',
        description: 'Pasted cURL, OpenAPI/Swagger, Postman collection, HAR, or Chrome Recorder text (up to 2 MB).',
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
        description: 'Must include name, short_title, version, about, category, tags, pay_as_you_go_price, datasource_type (e.g. "custom_http_api"), status ("public" or "private"), and boolean is_active (true=Publish, false=Draft).',
        displayOptions: { show: { operation: ['createApi'] } },
      },
    ],
  };

  methods = {
    loadOptions: {
      async getMonitors(this: ILoadOptionsFunctions): Promise<INodePropertyOptions[]> {
        const credentials = await this.getCredentials('apiClayApi');
        const apiKey = String(credentials.apiKey || '');
        const baseUrl = String(credentials.baseUrl || core.DEFAULT_BASE_URL);
        const res = await core.executeApiClayRequest(core.buildMonitorListRequest({ baseUrl, apiKey }));
        const monitors = Array.isArray(res.data && res.data.monitors) ? res.data.monitors : [];
        return monitors.map((m: Record<string, unknown>) => ({
          name: m.name ? `${String(m.name)} (${String(m.monitor_id || '')})` : String(m.monitor_id || ''),
          value: String(m.monitor_id || ''),
        }));
      },

      async getWebsets(this: ILoadOptionsFunctions): Promise<INodePropertyOptions[]> {
        const credentials = await this.getCredentials('apiClayApi');
        const apiKey = String(credentials.apiKey || '');
        const baseUrl = String(credentials.baseUrl || core.DEFAULT_BASE_URL);
        const res = await core.executeApiClayRequest(core.buildWebsetListRequest({ baseUrl, apiKey }));
        const websets = Array.isArray(res.data && res.data.websets) ? res.data.websets : [];
        return websets.map((w: Record<string, unknown>) => ({
          name: w.name ? `${String(w.name)} (${String(w.webset_id || '')})` : String(w.webset_id || ''),
          value: String(w.webset_id || ''),
        }));
      },

      async getAutomations(this: ILoadOptionsFunctions): Promise<INodePropertyOptions[]> {
        const credentials = await this.getCredentials('apiClayApi');
        const apiKey = String(credentials.apiKey || '');
        const baseUrl = String(credentials.baseUrl || core.DEFAULT_BASE_URL);
        const res = await core.executeApiClayRequest(core.buildAutomationsListRequest({ baseUrl, apiKey }));
        const automations = Array.isArray(res.data && res.data.automations) ? res.data.automations : [];
        return [
          { name: 'All Automations', value: '' },
          ...automations.map((a: Record<string, unknown>) => ({
            name: a.name ? `${String(a.name)} (${String(a.automation_id || '')})` : String(a.automation_id || ''),
            value: String(a.automation_id || ''),
          })),
        ];
      },

      async getClientApps(this: ILoadOptionsFunctions): Promise<INodePropertyOptions[]> {
        const credentials = await this.getCredentials('apiClayApi');
        const apiKey = String(credentials.apiKey || '');
        const baseUrl = String(credentials.baseUrl || core.DEFAULT_BASE_URL);
        const options: INodePropertyOptions[] = [];
        const seenCursors = new Set<string>();
        let cursor = '';
        for (let page = 0; page < 5; page++) {
          if (cursor) seenCursors.add(cursor);
          const req = core.buildMcpRequest({
            baseUrl,
            apiKey,
            toolName: 'apiclay_client_apps_list',
            argumentsObj: cursor ? { cursor } : {},
            id: page + 1,
          });
          const res = await core.executeApiClayRequest(req);
          const data = core.unwrapMcpResult(res.data) as Record<string, unknown>;
          const apps = Array.isArray(data && data.apps) ? (data.apps as Array<Record<string, unknown>>) : [];
          for (const a of apps) {
            const id = String(a.app_id || '');
            const label = a.name ? `${String(a.name)} (${String(a.platform || id)})` : id;
            options.push({ name: label, value: id });
          }
          const next = data && typeof data.next_cursor === 'string' ? data.next_cursor.trim() : '';
          if (!next || seenCursors.has(next)) break;
          cursor = next;
        }
        return options;
      },

      async getClientAppsOptional(this: ILoadOptionsFunctions): Promise<INodePropertyOptions[]> {
        const credentials = await this.getCredentials('apiClayApi');
        const apiKey = String(credentials.apiKey || '');
        const baseUrl = String(credentials.baseUrl || core.DEFAULT_BASE_URL);
        const options: INodePropertyOptions[] = [{ name: 'All Client Apps', value: '' }];
        const seenCursors = new Set<string>();
        let cursor = '';
        for (let page = 0; page < 5; page++) {
          if (cursor) seenCursors.add(cursor);
          const req = core.buildMcpRequest({
            baseUrl,
            apiKey,
            toolName: 'apiclay_client_apps_list',
            argumentsObj: cursor ? { cursor } : {},
            id: page + 1,
          });
          const res = await core.executeApiClayRequest(req);
          const data = core.unwrapMcpResult(res.data) as Record<string, unknown>;
          const apps = Array.isArray(data && data.apps) ? (data.apps as Array<Record<string, unknown>>) : [];
          for (const a of apps) {
            const id = String(a.app_id || '');
            const label = a.name ? `${String(a.name)} (${String(a.platform || id)})` : id;
            options.push({ name: label, value: id });
          }
          const next = data && typeof data.next_cursor === 'string' ? data.next_cursor.trim() : '';
          if (!next || seenCursors.has(next)) break;
          cursor = next;
        }
        return options;
      },

      async getVendorRoutes(this: ILoadOptionsFunctions): Promise<INodePropertyOptions[]> {
        const vendor = String(this.getCurrentNodeParameter('vendor') || '').trim();
        if (!vendor) return [];
        const credentials = await this.getCredentials('apiClayApi');
        const apiKey = String(credentials.apiKey || '');
        const baseUrl = String(credentials.baseUrl || core.DEFAULT_BASE_URL);
        const res = await core.executeApiClayRequest(core.buildCatalogDescribeRequest({ baseUrl, apiKey, vendor }));
        const data = res.data as Record<string, unknown>;
        const routes = Array.isArray(data && data.routes) ? (data.routes as Array<Record<string, unknown>>) : [];
        return routes.map((r) => {
          const rawPath = String(r.path || '').replace(/^\/+/, '');
          return {
            name: `${String(r.method || 'GET')} ${rawPath}`,
            value: rawPath,
          };
        });
      },
    },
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
          const res = await core.executeApiClayRequest(
            core.buildCatalogSearchRequest({
              baseUrl,
              apiKey,
              query: this.getNodeParameter('query', i, '') as string,
              category: this.getNodeParameter('category', i, '') as string,
              datasourceType: this.getNodeParameter('datasourceType', i, '') as string,
              limit: this.getNodeParameter('limit', i, 20) as number,
            }),
          );
          output = res.data as IDataObject;
        } else if (operation === 'describeApi') {
          const res = await core.executeApiClayRequest(
            core.buildCatalogDescribeRequest({
              baseUrl,
              apiKey,
              vendor: this.getNodeParameter('vendor', i) as string,
            }),
          );
          output = res.data as IDataObject;
        } else if (operation === 'callRoute') {
          const method = this.getNodeParameter('method', i, 'GET') as string;
          const callOptions = this.getNodeParameter('callOptions', i, {}) as IDataObject;
          const queryFromUi = core.parsePairs(this.getNodeParameter('queryParametersUi', i, {}), 'Query Parameters') || {};
          const queryFromJson = core.parsePairs(this.getNodeParameter('queryParams', i, ''), 'Query Parameters (JSON Override)') || {};
          const mergedQuery = { ...queryFromJson, ...queryFromUi };
          const headersFromUi = core.parsePairs(callOptions.headersUi, 'Custom Headers') || {};
          const headersFromJson = core.parsePairs(callOptions.headers, 'Custom Headers (JSON Override)') || {};
          const mergedHeaders = { ...headersFromJson, ...headersFromUi };
          const req = core.buildGatewayRequest({
            baseUrl,
            apiKey,
            credentials,
            vendor: this.getNodeParameter('vendor', i) as string,
            path: this.getNodeParameter('path', i) as string,
            method,
            query: Object.keys(mergedQuery).length ? mergedQuery : undefined,
            body: this.getNodeParameter('body', i, ''),
            headers: Object.keys(mergedHeaders).length ? mergedHeaders : undefined,
            htmlMode: callOptions.htmlMode as string,
            renderMode: callOptions.renderMode as string,
            htmlSelector: callOptions.htmlSelector as string,
            useOwnProxy: callOptions.useOwnProxy === true,
            proxyConfig: callOptions.proxyConfig,
            requestId: callOptions.requestId as string,
            asyncMode: callOptions.asyncMode === true,
          });
          const res = await core.executeApiClayRequest(req);
          if (res.isBinary) {
            const fileName = binaryFileNameFromContentType(res.contentType);
            if (res.binaryBuffer) {
              const binaryData = await this.helpers.prepareBinaryData(res.binaryBuffer, fileName, res.contentType);
              returnData.push({
                json: {
                  status: res.status,
                  contentType: res.contentType,
                  headers: res.headers,
                  isBinary: true,
                  fileName,
                  byteLength: res.binaryBuffer.length,
                },
                binary: { data: binaryData },
                pairedItem: { item: i },
              });
              continue;
            }
            returnData.push({
              json: {
                status: res.status,
                contentType: res.contentType,
                headers: res.headers,
                isBinary: true,
                binaryTruncated: true,
                fileName,
                byteLength: res.byteLength,
                message: `Binary response exceeded the ${Math.round(core.MAX_BINARY_BYTES / (1024 * 1024))} MiB safety limit and was not loaded into memory.`,
              },
              pairedItem: { item: i },
            });
            continue;
          }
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
          const useOwnProxy = proxySource === 'own';
          const proxyConfig = useOwnProxy
            ? undefined
            : proxySource === 'apiclay'
              ? {
                  apiclay: this.getNodeParameter('apiclayProxyType', i, 'residential') as string,
                  country: this.getNodeParameter('apiclayProxyCountry', i, 'US') as string,
                  cap_bytes: this.getNodeParameter('apiclayProxyCapBytes', i, 2000000) as number,
                }
              : this.getNodeParameter('extractProxyConfigJson', i);

          const req = core.buildExtractRequest({
            baseUrl,
            apiKey,
            credentials,
            mode: extractMode,
            url: extractMode === 'single' ? (this.getNodeParameter('targetUrl', i) as string) : undefined,
            urls: extractMode === 'batch' ? (this.getNodeParameter('targetUrls', i) as string) : undefined,
            outputMode: this.getNodeParameter('outputMode', i, 'markdown') as string,
            renderMode: this.getNodeParameter('renderMode', i, 'auto') as string,
            waitUntil: extractOptions.waitUntil as string,
            htmlSelector: extractOptions.htmlSelector as string,
            extractSpec: extractOptions.extractSpec,
            useOwnProxy,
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
          if (proxySource === 'own') {
            const ownProxy = core.ownProxyFromConnection(credentials);
            args.hostname = ownProxy.hostname;
            args.username = ownProxy.username;
            args.password = ownProxy.password;
          } else if (proxySource === 'apiclay') {
            args.proxy_type = this.getNodeParameter('apiclayProxyType', i, 'residential') as string;
            args.country = this.getNodeParameter('apiclayProxyCountry', i, 'US') as string;
            args.cap_bytes = this.getNodeParameter('apiclayProxyCapBytes', i, 2000000) as number;
          } else {
            const rawProxy = core.normalizeProxyConfig(this.getNodeParameter('extractProxyConfigJson', i), credentials);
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
              app_id: this.getNodeParameter('appIdFilter', i, '') as string,
              cursor: this.getNodeParameter('cursor', i, '') as string,
            },
            id: i + 1,
          });
          const res = await core.executeApiClayRequest(req);
          output = core.withIsoDates(core.unwrapMcpResult(res.data)) as IDataObject;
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
          output = core.withIsoDates(core.unwrapMcpResult(res.data)) as IDataObject;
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
          output = core.withIsoDates(core.unwrapMcpResult(res.data)) as IDataObject;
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
          output = core.withIsoDates(core.unwrapMcpResult(res.data)) as IDataObject;
        } else if (operation === 'callAsClientApp') {
          const method = this.getNodeParameter('method', i, 'GET') as string;
          const queryFromUi = core.parsePairs(this.getNodeParameter('queryParametersUi', i, {}), 'Query Parameters') || {};
          const queryFromJson = core.parsePairs(this.getNodeParameter('queryParams', i, ''), 'Query Parameters (JSON Override)') || {};
          const mergedQuery = { ...queryFromJson, ...queryFromUi };
          const req = core.buildMcpRequest({
            baseUrl,
            apiKey,
            toolName: 'apiclay_client_app_call',
            argumentsObj: {
              app_id: this.getNodeParameter('appId', i) as string,
              vendor: this.getNodeParameter('vendor', i) as string,
              path: this.getNodeParameter('path', i) as string,
              method,
              query: Object.keys(mergedQuery).length ? mergedQuery : undefined,
              body: this.getNodeParameter('body', i, ''),
            },
            id: i + 1,
          });
          const res = await core.executeApiClayRequest(req);
          output = core.unwrapMcpResult(res.data) as IDataObject;
        } else if (operation === 'listMonitors') {
          const res = await core.executeApiClayRequest(core.buildMonitorListRequest({ baseUrl, apiKey }));
          output = core.withIsoDates(res.data) as IDataObject;
        } else if (operation === 'getMonitor') {
          const res = await core.executeApiClayRequest(
            core.buildMonitorGetRequest({ baseUrl, apiKey, monitorId: this.getNodeParameter('monitorId', i) as string }),
          );
          output = core.withIsoDates(res.data) as IDataObject;
        } else if (operation === 'createMonitor') {
          const res = await core.executeApiClayRequest(
            core.buildMonitorCreateRequest({
              baseUrl,
              apiKey,
              monitor: core.monitorPayloadFromFields(this.getNodeParameter('monitorPayloadJson', i, ''), {
                name: this.getNodeParameter('monitorName', i, ''),
                vendor: this.getNodeParameter('monitorVendor', i, ''),
                path: this.getNodeParameter('monitorPath', i, ''),
                webhookUrl: this.getNodeParameter('monitorWebhookUrl', i, ''),
                intervalSeconds: this.getNodeParameter('monitorIntervalSeconds', i, 3600),
                method: this.getNodeParameter('monitorMethod', i, 'GET'),
                query: this.getNodeParameter('monitorQueryUi', i, {}),
                body: this.getNodeParameter('monitorBodyJson', i, ''),
                diffMode: this.getNodeParameter('monitorDiffMode', i, 'sha256'),
                diffPaths: this.getNodeParameter('monitorDiffPaths', i, ''),
                active: this.getNodeParameter('monitorStartActive', i, true),
              }),
            }),
          );
          output = core.withIsoDates(res.data) as IDataObject;
        } else if (operation === 'updateMonitor') {
          const monitorId = this.getNodeParameter('monitorId', i) as string;
          const activeChoice = String(this.getNodeParameter('monitorActive', i, '') || '');
          const rawJson = this.getNodeParameter('monitorUpdatePayloadJson', i, '');
          const parsedJson = core.parseJsonObjectInput(rawJson, 'Monitor Configuration (JSON)');
          if (!parsedJson && !activeChoice) {
            throw new NodeOperationError(
              this.getNode(),
              'Choose Active or Paused, or provide Monitor Configuration (JSON).',
              { itemIndex: i },
            );
          }
          let payload: Record<string, unknown>;
          if (!parsedJson) {
            const current = await core.executeApiClayRequest(
              core.buildMonitorGetRequest({ baseUrl, apiKey, monitorId }),
            );
            const existing = (current.data && current.data.monitor) || current.data;
            payload = core.buildMonitorPauseUpdatePayload(existing, activeChoice === 'true');
          } else {
            payload = activeChoice ? { ...parsedJson, active: activeChoice === 'true' } : parsedJson;
          }
          const res = await core.executeApiClayRequest(
            core.buildMonitorUpdateRequest({ baseUrl, apiKey, monitorId, monitor: payload }),
          );
          output = core.withIsoDates(res.data) as IDataObject;
        } else if (operation === 'deleteMonitor') {
          const res = await core.executeApiClayRequest(
            core.buildMonitorDeleteRequest({
              baseUrl,
              apiKey,
              monitorId: this.getNodeParameter('monitorId', i) as string,
            }),
          );
          output = core.withIsoDates(res.data || { deleted: true }) as IDataObject;
        } else if (operation === 'runMonitor') {
          const res = await core.executeApiClayRequest(
            core.buildMonitorRunRequest({
              baseUrl,
              apiKey,
              monitorId: this.getNodeParameter('monitorId', i) as string,
            }),
          );
          output = core.withIsoDates(res.data) as IDataObject;
        } else if (operation === 'getMonitorDeliveries') {
          const res = await core.executeApiClayRequest(
            core.buildMonitorDeliveriesRequest({
              baseUrl,
              apiKey,
              monitorId: this.getNodeParameter('monitorId', i) as string,
            }),
          );
          output = core.withIsoDates(res.data) as IDataObject;
        } else if (operation === 'listWebsets') {
          const res = await core.executeApiClayRequest(core.buildWebsetListRequest({ baseUrl, apiKey }));
          output = core.withIsoDates(res.data) as IDataObject;
        } else if (operation === 'createWebset') {
          const res = await core.executeApiClayRequest(
            core.buildWebsetCreateRequest({
              baseUrl,
              apiKey,
              webset: core.websetPayloadFromFields(this.getNodeParameter('websetPayloadJson', i, ''), {
                name: this.getNodeParameter('websetName', i, ''),
                kind: this.getNodeParameter('websetKind', i, 'route'),
                rows: this.getNodeParameter('websetRowsJson', i, ''),
                target: this.getNodeParameter('websetTargetJson', i, ''),
                mapping: this.getNodeParameter('websetMappingJson', i, ''),
                extract: this.getNodeParameter('websetExtractJson', i, ''),
                concurrency: this.getNodeParameter('websetConcurrency', i, 8),
                maxCostCredits: this.getNodeParameter('websetCreateMaxCost', i, ''),
              }),
            }),
          );
          output = core.withIsoDates(res.data) as IDataObject;
        } else if (operation === 'getWebset') {
          const res = await core.executeApiClayRequest(
            core.buildWebsetGetRequest({
              baseUrl,
              apiKey,
              websetId: this.getNodeParameter('websetId', i) as string,
            }),
          );
          output = core.withIsoDates(res.data) as IDataObject;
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
          output = core.withIsoDates(res.data) as IDataObject;
        } else if (operation === 'exportWebset') {
          const res = await core.executeApiClayRequest(
            core.buildWebsetExportRequest({
              baseUrl,
              apiKey,
              websetId: this.getNodeParameter('websetId', i) as string,
              format: this.getNodeParameter('websetExportFormat', i, 'jsonl') as string,
            }),
          );
          output = core.withIsoDates(res.data) as IDataObject;
        } else if (operation === 'controlWebset') {
          const action = this.getNodeParameter('websetControlAction', i, 'pause') as string;
          const websetId = this.getNodeParameter('websetId', i) as string;
          const maxCostCredits =
            action === 'resume' ? (this.getNodeParameter('websetMaxCostCredits', i, '') as string) : undefined;
          const req =
            action === 'delete'
              ? core.buildWebsetDeleteRequest({ baseUrl, apiKey, websetId })
              : core.buildWebsetActionRequest({ baseUrl, apiKey, websetId, action, maxCostCredits });
          const res = await core.executeApiClayRequest(req);
          output = core.withIsoDates(res.data || { ok: true, action, webset_id: websetId }) as IDataObject;
        } else if (operation === 'getAsyncRun') {
          const res = await core.executeApiClayRequest(
            core.buildAsyncRunGetRequest({
              baseUrl,
              apiKey,
              runId: this.getNodeParameter('asyncRunId', i) as string,
            }),
          );
          output = core.withIsoDates(res.data) as IDataObject;
        } else if (operation === 'cancelAsyncRun') {
          const res = await core.executeApiClayRequest(
            core.buildAsyncRunCancelRequest({
              baseUrl,
              apiKey,
              runId: this.getNodeParameter('asyncRunId', i) as string,
              onlyApproving: this.getNodeParameter('asyncCancelOnlyApproving', i, false) as boolean,
            }),
          );
          output = core.withIsoDates(res.data) as IDataObject;
        } else if (operation === 'approveAsyncRun') {
          const res = await core.executeApiClayRequest(
            core.buildAsyncRunApproveRequest({
              baseUrl,
              apiKey,
              runId: this.getNodeParameter('asyncRunId', i) as string,
              inputs: this.getNodeParameter('asyncApproveInputsJson', i, ''),
            }),
          );
          output = core.withIsoDates(res.data) as IDataObject;
        } else if (operation === 'getAccountStatus') {
          const res = await core.executeApiClayRequest(
            core.buildAccountStatusRequest({
              baseUrl,
              apiKey,
              tz: this.getNodeParameter('accountTz', i, 'UTC') as string,
              days: this.getNodeParameter('accountDays', i, 7) as number,
              startDate: this.getNodeParameter('accountStartDate', i, '') as string,
              includeAnalytics: this.getNodeParameter('includeAnalytics', i, false) as boolean,
            }),
          );
          output = core.withIsoDates(res.data) as IDataObject;
        } else if (operation === 'getPricingCatalog') {
          const res = await core.executeApiClayRequest(core.buildPricingCatalogRequest({ baseUrl, apiKey }));
          output = res.data as IDataObject;
        } else if (operation === 'listAutomations') {
          const res = await core.executeApiClayRequest(core.buildAutomationsListRequest({ baseUrl, apiKey }));
          output = core.withIsoDates(res.data) as IDataObject;
        } else if (operation === 'createAutomation') {
          const res = await core.executeApiClayRequest(
            core.buildAutomationCreateRequest({
              baseUrl,
              apiKey,
              automation: this.getNodeParameter('automationPayloadJson', i),
            }),
          );
          output = core.withIsoDates(res.data) as IDataObject;
        } else if (operation === 'listAutomationRuns') {
          const res = await core.executeApiClayRequest(
            core.buildAutomationRunsRequest({
              baseUrl,
              apiKey,
              automationId: this.getNodeParameter('automationIdFilter', i, '') as string,
              limit: this.getNodeParameter('automationRunsLimit', i, 50) as number,
            }),
          );
          output = core.withIsoDates(res.data) as IDataObject;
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
          const rawPayload = this.getNodeParameter('apiCreatePayloadJson', i);
          const validatedPayload = core.validateApiCreatePayload(rawPayload);
          const res = await core.executeApiClayRequest(
            core.buildCreateApiRequest({
              baseUrl,
              apiKey,
              apiPayload: validatedPayload,
            }),
          );
          output = core.withIsoDates(core.buildCreateApiResponse(validatedPayload, res.data)) as IDataObject;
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
