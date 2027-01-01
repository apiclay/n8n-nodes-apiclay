'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const core = require('../lib/apiclay-core');

const ROOT = path.resolve(__dirname, '..');

test('package.json, LICENSE, and codex .node.json files satisfy n8n verified node requirements with zero dead URLs', () => {
  const pkg = JSON.parse(fs.readFileSync(path.join(ROOT, 'package.json'), 'utf8'));
  assert.equal(pkg.name, 'n8n-nodes-apiclay');
  assert.equal(pkg.license, 'MIT');
  assert.equal(pkg.author.name, 'ApiClay Team');
  assert.equal(pkg.author.email, 'hello@apiclay.com');
  assert.ok(pkg.bugs && pkg.bugs.url);
  assert.ok(pkg.repository && pkg.repository.url);
  assert.ok(pkg.keywords.includes('n8n-community-node-package'));
  assert.equal(pkg.n8n.n8nNodesApiVersion, 1);
  assert.deepEqual(pkg.n8n.credentials, ['dist/credentials/ApiClayApi.credentials.js']);
  assert.deepEqual(pkg.n8n.nodes, [
    'dist/nodes/ApiClay/ApiClay.node.js',
    'dist/nodes/ApiClay/ApiClayTrigger.node.js',
  ]);
  assert.equal(pkg.dependencies, undefined, 'Zero runtime dependencies required for n8n Cloud verification');
  assert.ok(fs.existsSync(path.join(ROOT, 'LICENSE')), 'MIT LICENSE file must exist');
  assert.ok(fs.existsSync(path.join(ROOT, 'PRIVACY.md')), 'PRIVACY.md must exist');

  const mainCodex = JSON.parse(fs.readFileSync(path.join(ROOT, 'nodes/ApiClay/ApiClay.node.json'), 'utf8'));
  assert.equal(mainCodex.node, 'n8n-nodes-apiclay.apiClay');
  assert.equal(mainCodex.codexVersion, '1.0');
  assert.equal(mainCodex.resources.primaryDocumentation[0].url, 'https://apiclay.com/llms.txt');

  const triggerCodex = JSON.parse(fs.readFileSync(path.join(ROOT, 'nodes/ApiClay/ApiClayTrigger.node.json'), 'utf8'));
  assert.equal(triggerCodex.node, 'n8n-nodes-apiclay.apiClayTrigger');
  assert.equal(triggerCodex.codexVersion, '1.0');
  assert.equal(triggerCodex.resources.primaryDocumentation[0].url, 'https://apiclay.com/llms.txt');
});

test('TypeScript node sources declare usableAsTool, all ApiClay REST and MCP operations, and dynamic monitor webhookMethods without hardcoded server caps', () => {
  const mainNode = fs.readFileSync(path.join(ROOT, 'nodes/ApiClay/ApiClay.node.ts'), 'utf8');
  const triggerNode = fs.readFileSync(path.join(ROOT, 'nodes/ApiClay/ApiClayTrigger.node.ts'), 'utf8');
  const creds = fs.readFileSync(path.join(ROOT, 'credentials/ApiClayApi.credentials.ts'), 'utf8');
  assert.match(mainNode, /usableAsTool:\s*true/);
  for (const op of [
    'searchApis',
    'describeApi',
    'callRoute',
    'extractUrl',
    'extractUrlMcp',
    'listClientApps',
    'createClientApp',
    'addClientApp',
    'updateClientApp',
    'callAsClientApp',
    'listMonitors',
    'getMonitor',
    'createMonitor',
    'updateMonitor',
    'deleteMonitor',
    'runMonitor',
    'getMonitorDeliveries',
    'listWebsets',
    'createWebset',
    'getWebset',
    'getWebsetRows',
    'exportWebset',
    'controlWebset',
    'getAccountStatus',
    'getPricingCatalog',
    'listAutomations',
    'createAutomation',
    'listAutomationRuns',
    'importSpec',
    'createApi',
  ]) {
    assert.ok(mainNode.includes(op), `ApiClay.node.ts must declare operation ${op}`);
  }
  assert.doesNotMatch(mainNode, /maxValue:\s*(?:50|200|500|10000)\b/);
  assert.doesNotMatch(triggerNode, /maxValue:\s*604800\b/);
  assert.match(triggerNode, /webhookMethods\s*=/);
  assert.match(triggerNode, /checkExists/);
  assert.match(triggerNode, /buildMonitorListRequest/);
  assert.match(triggerNode, /buildMonitorCreateRequest/);
  assert.match(triggerNode, /buildMonitorDeleteRequest/);
  assert.match(triggerNode, /verifyMonitorWebhook/);
  assert.match(triggerNode, /status\(401\)/);
  assert.match(creds, /Authorization:\s*'=Bearer \{\{\$credentials\.apiKey\}\}'/);
  assert.match(creds, /url:\s*'\/v1\/account\/status',\s*method:\s*'GET'/);
  assert.doesNotMatch(creds, /v1\/mcp/);
  // Search and describe use REST; the sample route is only a placeholder.
  assert.doesNotMatch(mainNode, /toolName:\s*'apiclay_(?:search_apis|describe_api)'/);
  assert.equal((mainNode.match(/buildCatalogDescribeRequest\(/g) || []).length, 2);
  assert.match(mainNode, /buildCatalogSearchRequest\(/);
  for (const name of ['routesJson', 'monitorPayloadJson', 'websetPayloadJson']) {
    assert.match(mainNode, new RegExp(`name: '${name}',\\s*type: 'json',\\s*default: '',\\s*placeholder:`), name);
  }
  assert.doesNotMatch(mainNode, /default:\s*'[^']*acme-data/);
});

test('buildMcpRequest builds exact apiclay_search_apis, apiclay_describe_api & apiclay_call_api envelopes', () => {
  assert.equal(core.MCP_TOOL_NAMES.length, 18);

  const searchReq = core.buildMcpRequest({
    apiKey: 'apiclay_test_key',
    toolName: 'apiclay_search_apis',
    argumentsObj: { query: 'weather', category: '', datasource_type: 'custom_http_api', limit: 10 },
    id: 7,
  });
  assert.equal(searchReq.url, 'https://api.apiclay.com/v1/mcp');
  assert.equal(searchReq.method, 'POST');
  assert.equal(searchReq.headers.Authorization, 'Bearer apiclay_test_key');
  assert.equal(searchReq.headers['MCP-Protocol-Version'], '2025-06-18');
  assert.deepEqual(JSON.parse(searchReq.body), {
    jsonrpc: '2.0',
    id: 7,
    method: 'tools/call',
    params: {
      name: 'apiclay_search_apis',
      arguments: { query: 'weather', datasource_type: 'custom_http_api', limit: 10 },
    },
  });

  const describeReq = core.buildMcpRequest({
    apiKey: 'apiclay_test_key',
    toolName: 'apiclay_describe_api',
    argumentsObj: { vendor: 'acme-api' },
  });
  assert.deepEqual(JSON.parse(describeReq.body).params, {
    name: 'apiclay_describe_api',
    arguments: { vendor: 'acme-api' },
  });

  const callApiMcpReq = core.buildMcpRequest({
    apiKey: 'apiclay_test_key',
    toolName: 'apiclay_call_api',
    argumentsObj: {
      vendor: 'acme-api',
      path: '/items',
      method: 'POST',
      query: { page: 2 },
      body: { q: 'desk' },
      headers: { Authorization: 'Bearer spoof', Token: 'x', Host: 'evil.com', Cookie: 'a=1', 'X-ApiClay-Html': 'markdown', 'X-ApiClay-Async': 'true' },
    },
  });
  assert.deepEqual(JSON.parse(callApiMcpReq.body).params, {
    name: 'apiclay_call_api',
    arguments: {
      vendor: 'acme-api',
      path: 'items',
      method: 'POST',
      query: { page: '2' },
      body: { q: 'desk' },
      headers: { 'X-ApiClay-Html': 'markdown', 'X-ApiClay-Async': 'true' },
    },
  });
});

test('unwrapMcpResult extracts structuredContent and surfaces MCP tool errors', () => {
  const ok = core.unwrapMcpResult({
    jsonrpc: '2.0',
    id: 1,
    result: {
      content: [{ type: 'text', text: '{"count":1}' }],
      structuredContent: { count: 1, results: [{ vendor: 'weather' }] },
      isError: false,
    },
  });
  assert.equal(ok.count, 1);
  assert.equal(ok.results[0].vendor, 'weather');

  assert.throws(
    () =>
      core.unwrapMcpResult({
        jsonrpc: '2.0',
        id: 1,
        result: {
          structuredContent: { error: { code: 'NOT_FOUND', message: 'Vendor not found' } },
          isError: true,
        },
      }),
    /NOT_FOUND: Vendor not found/,
  );

  assert.throws(
    () => core.unwrapMcpResult({ jsonrpc: '2.0', id: 1, error: { code: -32602, message: 'Invalid params' } }),
    /ApiClay MCP error \(-32602\): Invalid params/,
  );
});

test('buildGatewayRequest enforces URL/header safety and strips forbidden caller headers', () => {
  const req = core.buildGatewayRequest({
    baseUrl: 'https://api.apiclay.com/',
    apiKey: 'apiclay_secret',
    vendor: 'shop-api',
    path: '/v2/products',
    method: 'POST',
    query: { page: 2 },
    body: { q: 'shoes' },
    headers: { Authorization: 'Bearer evil', Token: 't', Host: 'evil.test', Cookie: 's=1', 'X-Vendor-Flag': 'yes' },
    htmlMode: 'markdown',
    renderMode: 'auto',
    htmlSelector: 'main',
    proxyConfig: { apiclay: 'residential', country: 'US', cap_bytes: 2000000 },
    asyncMode: true,
  });

  assert.equal(req.url, 'https://api.apiclay.com/v1/api/shop-api/v2/products?page=2');
  assert.equal(req.method, 'POST');
  assert.equal(req.headers.Authorization, 'Bearer apiclay_secret');
  assert.equal(req.headers.Token, undefined);
  assert.equal(req.headers.Host, undefined);
  assert.equal(req.headers.Cookie, undefined);
  assert.equal(req.headers['X-Vendor-Flag'], 'yes');
  assert.equal(req.headers['X-ApiClay-Html'], 'markdown');
  assert.equal(req.headers['X-ApiClay-Render'], 'auto');
  assert.equal(req.headers['X-ApiClay-Html-Selector'], 'main');
  assert.equal(req.headers['X-ApiClay-Async'], 'true');
  assert.deepEqual(JSON.parse(req.headers['X-Proxy-Config']), {
    apiclay: 'residential',
    country: 'US',
    cap_bytes: 2000000,
  });
  assert.deepEqual(JSON.parse(req.body), { q: 'shoes' });

  // Safety guard 1: URL traversal, encoded traversal, query/fragment injection, CRLF
  for (const badVendor of ['../evil', 'acme%2f..', 'acme%5cfoo', 'acme?x=1', 'acme#frag', 'acme bad', 'acme\r\n']) {
    assert.throws(() => core.buildGatewayRequest({ apiKey: 'apiclay_k', vendor: badVendor, path: 'items' }));
  }
  for (const badPath of ['../admin', 'a/%2e%2e/b', 'a/%2f/b', 'a\\b', 'items?x=1', 'items#h', 'items\r\nX: 1', 'https://evil.com/x']) {
    assert.throws(() => core.buildGatewayRequest({ apiKey: 'apiclay_k', vendor: 'shop', path: badPath }));
  }
  assert.throws(
    () => core.buildGatewayRequest({ apiKey: 'apiclay_k', vendor: 'shop', path: 'items', requestId: 'req\r\nX-Inject: 1' }),
    /control characters/,
  );
  assert.throws(
    () => core.buildGatewayRequest({ apiKey: 'apiclay_k', vendor: 'shop', path: 'items', headers: { 'X-Ok': 'bad\r\nline' } }),
    /control characters/,
  );
});

test('buildExtractRequest handles single GET and batch POST with NDJSON parsing', async () => {
  const singleReq = core.buildExtractRequest({
    apiKey: 'apiclay_key',
    mode: 'single',
    url: 'https://example.com/article',
    outputMode: 'markdown',
    renderMode: 'auto',
    htmlSelector: 'article',
    proxyConfig: { apiclay: 'residential', country: 'US', cap_bytes: 2000000 },
  });
  assert.equal(singleReq.method, 'GET');
  assert.equal(singleReq.url, 'https://api.apiclay.com/v1/api/apiclay/extract?url=https%3A%2F%2Fexample.com%2Farticle');
  assert.equal(singleReq.headers['X-ApiClay-Html'], 'markdown');
  assert.equal(singleReq.headers['X-ApiClay-Html-Selector'], 'article');
  assert.equal(singleReq.headers['X-ApiClay-Render'], 'auto');
  assert.ok(singleReq.headers['X-Proxy-Config']);

  const batchReq = core.buildExtractRequest({
    apiKey: 'apiclay_key',
    mode: 'batch',
    urls: 'https://example.com/1\nhttps://example.com/2',
    outputMode: 'page_json',
    renderMode: 'js',
    proxyConfig: { apiclay: 'datacenter', cap_bytes: 1000000 },
  });
  assert.equal(batchReq.method, 'POST');
  assert.equal(batchReq.url, 'https://api.apiclay.com/v1/api/apiclay/extract');
  assert.deepEqual(JSON.parse(batchReq.body), {
    urls: ['https://example.com/1', 'https://example.com/2'],
    output_mode: 'page_json',
    render_mode: 'js',
    proxy: { apiclay: 'datacenter', cap_bytes: 1000000 },
  });

  const mockFetch = async () => ({
    ok: true,
    status: 200,
    headers: new Headers({ 'content-type': 'application/x-ndjson', 'x-apiclay-extract-cost': '0.002' }),
    text: async () =>
      '{"index":0,"url":"https://example.com/1","status":200,"charged":true,"result":{"title":"One"}}\n' +
      '{"index":1,"url":"https://example.com/2","status":200,"charged":true,"result":{"title":"Two"}}\n',
  });
  const result = await core.executeApiClayRequest(batchReq, mockFetch);
  assert.equal(result.data.batched, true);
  assert.equal(result.data.results.length, 2);
  assert.equal(result.data.results[1].result.title, 'Two');
  assert.equal(result.headers['x-apiclay-extract-cost'], '0.002');
});

test('verifyMonitorWebhook verifies exact ApiClay HMAC-SHA256 signing scheme (string sample) and rejects attacks', () => {
  const secret = 'whsec_apiclay_monitor_test_123';
  const now = 1735300000;
  const rawBody = Buffer.from(
    JSON.stringify({
      event: 'monitor.changed',
      monitor_id: '676f1234567890abcdef1234',
      name: 'Pricing Watcher',
      vendor: 'acme',
      path: 'pricing',
      changed_at: now,
      previous_hash: 'aaa',
      current_hash: 'bbb',
      sample: '{"price":49,"currency":"EUR"}',
    }),
    'utf8',
  );
  const sig = core.signMonitorPayload(secret, now, rawBody);
  assert.ok(sig.startsWith('sha256='));

  const validHeaders = {
    'X-ApiClay-Event': 'monitor.changed',
    'X-ApiClay-Delivery': 'deliv-001',
    'X-ApiClay-Timestamp': String(now),
    'X-ApiClay-Signature-256': sig,
  };

  const ok = core.verifyMonitorWebhook({ secret, headers: validHeaders, rawBody, nowSeconds: now + 15 });
  assert.equal(ok.valid, true);
  assert.equal(ok.deliveryId, 'deliv-001');
  assert.equal(ok.event, 'monitor.changed');

  const lowerHeaders = Object.fromEntries(Object.entries(validHeaders).map(([k, v]) => [k.toLowerCase(), v]));
  assert.equal(core.verifyMonitorWebhook({ secret, headers: lowerHeaders, rawBody, nowSeconds: now }).valid, true);

  assert.equal(
    core.verifyMonitorWebhook({ secret, headers: validHeaders, rawBody: Buffer.from('{"tampered":true}'), nowSeconds: now }).valid,
    false,
  );
  assert.equal(
    core.verifyMonitorWebhook({ secret: 'wrong-secret', headers: validHeaders, rawBody, nowSeconds: now }).valid,
    false,
  );

  const staleTs = now - 3600;
  const staleSig = core.signMonitorPayload(secret, staleTs, rawBody);
  const staleRes = core.verifyMonitorWebhook({
    secret,
    headers: { ...validHeaders, 'X-ApiClay-Timestamp': String(staleTs), 'X-ApiClay-Signature-256': staleSig },
    rawBody,
    nowSeconds: now,
    toleranceSeconds: 300,
  });
  assert.equal(staleRes.valid, false);
  assert.match(staleRes.reason, /tolerance/);

  const badLen = core.verifyMonitorWebhook({
    secret,
    headers: { ...validHeaders, 'X-ApiClay-Signature-256': 'sha256=deadbeef' },
    rawBody,
    nowSeconds: now,
  });
  assert.equal(badLen.valid, false);

  const wrongEvent = core.verifyMonitorWebhook({
    secret,
    headers: { ...validHeaders, 'X-ApiClay-Event': 'other.event' },
    rawBody,
    nowSeconds: now,
  });
  assert.equal(wrongEvent.valid, false);
});

test('Client Apps MCP tools keep secret-key leak guard and blank/boolean guards intact', () => {
  const listReq = core.buildMcpRequest({
    apiKey: 'apiclay_k',
    toolName: 'apiclay_client_apps_list',
    argumentsObj: { app_id: 'app_1234abcd' },
  });
  assert.deepEqual(JSON.parse(listReq.body).params, {
    name: 'apiclay_client_apps_list',
    arguments: { app_id: 'app_1234abcd' },
  });

  // Safety guard 2: refuse apiclay_* secret key where public app_* Client App ID belongs
  assert.throws(
    () => core.buildMcpRequest({ apiKey: 'apiclay_k', toolName: 'apiclay_client_apps_list', argumentsObj: { app_id: 'apiclay_live_secret_123' } }),
    /apiclay_\*/,
  );
  assert.throws(
    () => core.buildMcpRequest({ apiKey: 'apiclay_k', toolName: 'apiclay_client_app_call', argumentsObj: { app_id: 'apiclay_live_secret_123', vendor: 'acme', path: 'search' } }),
    /apiclay_\*/,
  );

  // Safety guard 3: blank inputs omitted (never coerced to 0), boolean/NaN rejected
  const updateBlankOmitted = core.buildMcpRequest({
    apiKey: 'apiclay_k',
    toolName: 'apiclay_client_app_update',
    argumentsObj: {
      app_id: 'app_1234abcd',
      paused: true,
      local_calls_per_hour: '',
      spend_alert_credits_per_day: null,
    },
  });
  const updateArgs = JSON.parse(updateBlankOmitted.body).params.arguments;
  assert.deepEqual(updateArgs, { app_id: 'app_1234abcd', paused: true });
  assert.equal('local_calls_per_hour' in updateArgs, false);
  assert.equal('spend_alert_credits_per_day' in updateArgs, false);

  assert.throws(
    () => core.buildMcpRequest({ apiKey: 'apiclay_k', toolName: 'apiclay_client_app_update', argumentsObj: { app_id: 'app_1234abcd', local_calls_per_hour: true } }),
    /not a boolean/,
  );
  assert.throws(
    () => core.buildMcpRequest({ apiKey: 'apiclay_k', toolName: 'apiclay_client_app_update', argumentsObj: { app_id: 'app_1234abcd', spend_alert_credits_per_day: Number.NaN } }),
    /finite number/,
  );
  assert.throws(
    () => core.buildMcpRequest({ apiKey: 'apiclay_k', toolName: 'apiclay_client_app_update', argumentsObj: { app_id: 'app_1234abcd', spend_alert_credits_per_day: false } }),
    /not a boolean/,
  );

  const createReq = core.buildMcpRequest({
    apiKey: 'apiclay_k',
    toolName: 'apiclay_client_app_create',
    argumentsObj: {
      request_id: 'req_create_001',
      name: 'My Web App',
      platform: 'web',
      routes: '[{"vendor":"acme","method":"get","path":"/search"}]',
      web_origins: 'https://app.example.com/\nhttps://staging.example.com',
    },
  });
  assert.deepEqual(JSON.parse(createReq.body).params, {
    name: 'apiclay_client_app_create',
    arguments: {
      request_id: 'req_create_001',
      name: 'My Web App',
      platform: 'web',
      routes: [{ vendor: 'acme', method: 'GET', path: 'search' }],
      web_origins: ['https://app.example.com', 'https://staging.example.com'],
    },
  });
});

test('Forward-compatibility: future server enums, caps, and rules pass through to fetch and propagate server 400/403', async () => {
  const apiKey = 'apiclay_v2';

  // Future datasource_type + raised limit > 50
  const searchFuture = core.buildMcpRequest({
    apiKey,
    toolName: 'apiclay_search_apis',
    argumentsObj: { query: 'analytics', datasource_type: 'clickhouse', limit: 100 },
  });
  assert.deepEqual(JSON.parse(searchFuture.body).params.arguments, {
    query: 'analytics',
    datasource_type: 'clickhouse',
    limit: 100,
  });

  // Future proxy pool "satellite", new html/render/wait-until modes, async on extract, >20 batch URLs
  const gwFuture = core.buildGatewayRequest({
    apiKey,
    vendor: 'apiclay',
    path: 'extract',
    method: 'HEAD',
    htmlMode: 'xml_v2',
    renderMode: 'stealth_browser',
    waitUntil: 'custom_signal',
    htmlSelector: 'a'.repeat(300),
    requestId: 'short',
    proxyConfig: { apiclay: 'satellite', country: 'JP', cap_bytes: 5000000 },
    asyncMode: true,
  });
  assert.equal(gwFuture.method, 'HEAD');
  assert.equal(gwFuture.headers['X-ApiClay-Html'], 'xml_v2');
  assert.equal(gwFuture.headers['X-ApiClay-Render'], 'stealth_browser');
  assert.equal(gwFuture.headers['X-ApiClay-Wait-Until'], 'custom_signal');
  assert.equal(gwFuture.headers['X-ApiClay-Async'], 'true');
  assert.equal(JSON.parse(gwFuture.headers['X-Proxy-Config']).apiclay, 'satellite');

  const urls25 = Array.from({ length: 25 }, (_, i) => `https://example.com/p/${i}`);
  const batch25 = core.buildExtractRequest({
    apiKey,
    mode: 'batch',
    urls: urls25,
    outputMode: 'structured_v2',
    renderMode: 'hybrid',
    proxyConfig: { apiclay: 'satellite', cap_bytes: 2000000 },
  });
  assert.equal(JSON.parse(batch25.body).urls.length, 25);

  const mcpBatch25 = core.buildMcpRequest({
    apiKey,
    toolName: 'apiclay_extract_url',
    argumentsObj: { urls: urls25, format: 'structured_v2', render: 'hybrid', proxy_type: 'satellite', cap_bytes: 2000000 },
  });
  assert.equal(JSON.parse(mcpBatch25.body).params.arguments.urls.length, 25);
  assert.equal(JSON.parse(mcpBatch25.body).params.arguments.proxy_type, 'satellite');

  // Future Client App platform, >200 routes, >50 origins, >10000 local_calls_per_hour, >512 path, server-owned vendor/path rules
  const routes205 = Array.from({ length: 205 }, (_, i) => ({ vendor: i === 0 ? 'apiclay' : 'acme.v2', method: 'GET', path: i === 0 ? '__internal/ok' : `p/${'x'.repeat(520)}/${i}` }));
  const origins55 = Array.from({ length: 55 }, (_, i) => `https://app${i}.example.com`);
  const createFuture = core.buildMcpRequest({
    apiKey,
    toolName: 'apiclay_client_app_create',
    argumentsObj: {
      request_id: 'r1',
      name: 'N'.repeat(120),
      platform: 'desktop',
      routes: routes205,
      web_origins: origins55,
    },
  });
  const createArgs = JSON.parse(createFuture.body).params.arguments;
  assert.equal(createArgs.platform, 'desktop');
  assert.equal(createArgs.routes.length, 205);
  assert.equal(createArgs.web_origins.length, 55);

  const updFuture = core.buildMcpRequest({
    apiKey,
    toolName: 'apiclay_client_app_update',
    argumentsObj: { app_id: 'app_1234abcd', local_calls_per_hour: 50000 },
  });
  assert.equal(JSON.parse(updFuture.body).params.arguments.local_calls_per_hour, 50000);

  // Future import kind (including live_url forwarded to server), future createApi status, future webset export/action/limit
  const impFuture = core.buildImportSpecRequest({ apiKey, content: 'https://example.com', kind: 'live_url' });
  assert.equal(JSON.parse(impFuture.body).kind, 'live_url');
  const apiFuture = core.buildCreateApiRequest({ apiKey, apiPayload: { name: 'Future API', status: 'unlisted' } });
  assert.equal(JSON.parse(apiFuture.body).status, 'unlisted');
  assert.equal(core.buildWebsetExportRequest({ apiKey, websetId: 'ws_2026-01', format: 'parquet' }).url, 'https://api.apiclay.com/v1/websets/ws_2026-01/export.parquet');
  assert.equal(core.buildWebsetActionRequest({ apiKey, websetId: 'ws_2026-01', action: 'retry' }).url, 'https://api.apiclay.com/v1/websets/ws_2026-01/retry');
  assert.equal(core.buildWebsetRowsRequest({ apiKey, websetId: 'ws_2026-01', offset: 0, limit: 2000 }).url, 'https://api.apiclay.com/v1/websets/ws_2026-01/rows?offset=0&limit=2000');

  // Verify server 400/403 error propagates cleanly through executeApiClayRequest
  const mock400 = async () => ({
    ok: false,
    status: 400,
    headers: new Headers({ 'content-type': 'application/json' }),
    text: async () => JSON.stringify({ code: 'LIVE_URL_NOT_SUPPORTED', message: 'Paste the spec text instead' }),
  });
  await assert.rejects(
    () => core.executeApiClayRequest(impFuture, mock400),
    /HTTP 400 \(LIVE_URL_NOT_SUPPORTED\): Paste the spec text instead/,
  );

  // Resource IDs and action/format still block URL path traversal!
  assert.throws(() => core.buildMonitorGetRequest({ apiKey, monitorId: '../balance' }), /unsafe URL path/);
  assert.throws(() => core.buildWebsetExportRequest({ apiKey, websetId: 'ws1', format: '../secret' }), /unsafe URL path/);
  assert.throws(() => core.buildWebsetActionRequest({ apiKey, websetId: 'ws1', action: 'pause/../../admin' }), /unsafe URL path/);
});

test('ApiClay /v1/ REST request builders match gateway routes and methods', () => {
  const apiKey = 'apiclay_v2';
  assert.equal(core.buildMonitorListRequest({ apiKey }).url, 'https://api.apiclay.com/v1/monitors');
  assert.equal(core.buildMonitorGetRequest({ apiKey, monitorId: 'abc123' }).url, 'https://api.apiclay.com/v1/monitors/abc123');
  assert.equal(core.buildMonitorRunRequest({ apiKey, monitorId: 'abc123' }).method, 'POST');
  assert.equal(core.buildMonitorRunRequest({ apiKey, monitorId: 'abc123' }).url, 'https://api.apiclay.com/v1/monitors/abc123/run');
  assert.equal(core.buildMonitorDeliveriesRequest({ apiKey, monitorId: 'abc123' }).url, 'https://api.apiclay.com/v1/monitors/abc123/deliveries');
  assert.equal(core.buildMonitorDeleteRequest({ apiKey, monitorId: 'abc123' }).method, 'DELETE');

  assert.equal(core.buildWebsetListRequest({ apiKey }).url, 'https://api.apiclay.com/v1/websets');
  assert.equal(core.buildWebsetGetRequest({ apiKey, websetId: 'ws123' }).url, 'https://api.apiclay.com/v1/websets/ws123');
  assert.equal(core.buildWebsetRowsRequest({ apiKey, websetId: 'ws123', offset: 10, limit: 25 }).url, 'https://api.apiclay.com/v1/websets/ws123/rows?offset=10&limit=25');
  assert.equal(core.buildWebsetExportRequest({ apiKey, websetId: 'ws123', format: 'csv' }).url, 'https://api.apiclay.com/v1/websets/ws123/export.csv');
  assert.equal(core.buildWebsetActionRequest({ apiKey, websetId: 'ws123', action: 'pause' }).url, 'https://api.apiclay.com/v1/websets/ws123/pause');
  assert.equal(core.buildWebsetDeleteRequest({ apiKey, websetId: 'ws123' }).method, 'DELETE');

  assert.equal(core.buildAccountStatusRequest({ apiKey, tz: 'UTC', includeAnalytics: true }).url, 'https://api.apiclay.com/v1/account/status?tz=UTC&include_analytics=true');
  assert.equal(core.buildPricingCatalogRequest({ apiKey }).url, 'https://api.apiclay.com/v1/pricing/catalog');
  assert.equal(core.buildAutomationsListRequest({ apiKey }).url, 'https://api.apiclay.com/v1/automations');
  assert.equal(core.buildAutomationCreateRequest({ apiKey, automation: { name: 'Auto 1' } }).method, 'POST');
  assert.equal(core.buildAutomationRunsRequest({ apiKey, automationId: 'auto1', limit: 20 }).url, 'https://api.apiclay.com/v1/automations/runs?automation_id=auto1&limit=20');
  assert.equal(core.buildImportSpecRequest({ apiKey, content: 'curl https://example.com', kind: 'curl' }).url, 'https://api.apiclay.com/v1/import');
  assert.equal(core.buildCreateApiRequest({ apiKey, apiPayload: { name: 'X', status: 'public', is_active: false } }).url, 'https://api.apiclay.com/v1/apis');
  assert.equal(core.buildCatalogSearchRequest({ apiKey, query: 'maps', limit: 10 }).url, 'https://api.apiclay.com/v1/catalog/search?q=maps&limit=10');
  assert.equal(core.buildCatalogDescribeRequest({ apiKey, vendor: 'acme-data' }).url, 'https://api.apiclay.com/v1/catalog/acme-data');
});

test('executeApiClayRequest disambiguates ApiClay vs upstream 401/402/403 and preserves binary responses', async () => {
  const apiKey = 'apiclay_live';
  const gwReq = core.buildGatewayRequest({ apiKey, vendor: 'acme', path: 'items', method: 'GET' });
  const restReq = core.buildMonitorListRequest({ apiKey });

  // ApiClay 403 AUTH_FAILED on REST endpoint
  await assert.rejects(
    () =>
      core.executeApiClayRequest(restReq, async () => ({
        ok: false,
        status: 403,
        headers: new Headers({ 'content-type': 'application/json' }),
        text: async () => JSON.stringify({ error: 'AUTH_FAILED', code: 'AUTH_FAILED', message: 'Invalid key' }),
      })),
    (err) => err.code === 'AUTH_FAILED' && !err.upstream && /ApiClay authentication failed/.test(err.message),
  );

  // ApiClay 402 INSUFFICIENT_BALANCE on gateway
  await assert.rejects(
    () =>
      core.executeApiClayRequest(gwReq, async () => ({
        ok: false,
        status: 402,
        headers: new Headers({ 'content-type': 'application/json' }),
        text: async () => JSON.stringify({ error: 'INSUFFICIENT_BALANCE', code: 'INSUFFICIENT_BALANCE', message: 'Top up' }),
      })),
    (err) => err.code === 'INSUFFICIENT_BALANCE' && !err.upstream && /Insufficient ApiClay credits/.test(err.message),
  );

  // Upstream vendor 401 on /v1/api/<vendor>/<path> MUST NOT blame ApiClay auth
  await assert.rejects(
    () =>
      core.executeApiClayRequest(gwReq, async () => ({
        ok: false,
        status: 401,
        headers: new Headers({ 'content-type': 'application/json' }),
        text: async () => JSON.stringify({ error: 'vendor_unauthorized', message: 'Bad vendor token' }),
      })),
    (err) => err.code === 'CALLED_API_ERROR' && err.upstream === true && /not from your ApiClay account/.test(err.message),
  );

  // Upstream vendor 402 on /v1/api/<vendor>/<path> MUST NOT blame ApiClay credits
  await assert.rejects(
    () =>
      core.executeApiClayRequest(gwReq, async () => ({
        ok: false,
        status: 402,
        headers: new Headers({ 'content-type': 'application/json' }),
        text: async () => JSON.stringify({ message: 'Vendor plan required' }),
      })),
    (err) => err.code === 'CALLED_API_ERROR' && err.upstream === true && /not from your ApiClay account/.test(err.message),
  );

  // Binary PNG response preserves raw bytes without UTF-8 corruption
  const pngBytes = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0xff, 0xfe]);
  const binRes = await core.executeApiClayRequest(gwReq, async () => ({
    ok: true,
    status: 200,
    headers: new Headers({ 'content-type': 'image/png' }),
    arrayBuffer: async () => pngBytes.buffer.slice(pngBytes.byteOffset, pngBytes.byteOffset + pngBytes.byteLength),
    text: async () => {
      throw new Error('Should not decode binary as UTF-8 text');
    },
  }));
  assert.equal(binRes.isBinary, true);
  assert.equal(binRes.contentType, 'image/png');
  assert.deepEqual(binRes.binaryBuffer, pngBytes);
  assert.equal(binRes.data, null);
});

test('GET-with-body rejection, own-proxy credential host-match guard, and fixedCollection pairs', () => {
  const apiKey = 'apiclay_k';
  assert.throws(
    () => core.buildGatewayRequest({ apiKey, vendor: 'acme', path: 'search', method: 'GET', body: { q: 'x' } }),
    /cannot be sent with GET/,
  );
  assert.throws(
    () => core.buildMcpRequest({ apiKey, toolName: 'apiclay_call_api', argumentsObj: { vendor: 'acme', path: 'search', method: 'GET', body: { a: 1 } } }),
    /cannot be sent with GET/,
  );
  // Empty {} on GET is silently ignored
  const okGet = core.buildGatewayRequest({ apiKey, vendor: 'acme', path: 'search', method: 'GET', body: '{}' });
  assert.equal(okGet.body, undefined);

  // fixedCollection pairs
  const fcReq = core.buildGatewayRequest({
    apiKey,
    vendor: 'acme',
    path: 'search',
    method: 'GET',
    query: { parameter: [{ name: 'q', value: 'books' }, { name: '', value: 'skip' }] },
    headers: { parameter: [{ name: 'X-Custom', value: 'ok' }, { name: 'Authorization', value: 'spoof' }] },
  });
  assert.equal(fcReq.url, 'https://api.apiclay.com/v1/api/acme/search?q=books');
  assert.equal(fcReq.headers['X-Custom'], 'ok');
  assert.equal(fcReq.headers.Authorization, 'Bearer apiclay_k');

  // Own proxy from credential
  const creds = { proxyHostname: 'proxy.example.com:8080', proxyUsername: 'alice', proxyPassword: 'secret' };
  const ownReq = core.buildGatewayRequest({ apiKey, credentials: creds, vendor: 'acme', path: 'p', useOwnProxy: true });
  assert.deepEqual(JSON.parse(ownReq.headers['X-Proxy-Config']), {
    hostname: 'proxy.example.com:8080',
    username: 'alice',
    password: 'secret',
  });
  assert.throws(() => core.ownProxyFromConnection({ proxyHostname: 'http://proxy.example.com:8080' }), /without http:\/\//);
  assert.throws(() => core.ownProxyFromConnection({ proxyHostname: 'user:pass@proxy.example.com:8080' }), /proxy\.example\.com:8080/);
  assert.throws(() => core.ownProxyFromConnection({}), /Use My Own Proxy/);

  // Host-match guard: fills password for same host, NEVER leaks to another host
  const sameHost = core.normalizeProxyConfig({ hostname: 'proxy.example.com:8080', username: 'alice' }, creds);
  assert.equal(sameHost.password, 'secret');
  const otherHost = core.normalizeProxyConfig({ hostname: 'evil.example.net:9000', username: 'alice' }, creds);
  assert.equal(otherHost.password, undefined);
});

test('Auto-generated webhook secret, monitor pause/resume read-only strip, account days/startDate, createApi merge, and ISO dates', () => {
  const apiKey = 'apiclay_k';
  const createMon = core.buildMonitorCreateRequest({
    apiKey,
    monitor: {
      name: 'Watcher',
      target: { vendor: 'acme', path: 'price', method: 'GET' },
      schedule: { interval_seconds: 3600 },
      webhook: { url: 'https://hooks.example.com/in' },
    },
  });
  const monBody = JSON.parse(createMon.body);
  assert.match(monBody.webhook.secret, /^[0-9a-f]{64}$/);

  const pausePayload = core.buildMonitorPauseUpdatePayload(
    {
      monitor_id: 'm1',
      name: 'Watcher',
      active: true,
      state: { last_hash: 'abc' },
      created_at: 1735300000,
      updated_at: 1735300100,
      automation_id: 'a1',
      target: { vendor: 'acme', path: 'price', method: 'GET' },
      webhook: { url: 'https://hooks.example.com/in', secret_set: true },
    },
    false,
  );
  assert.equal(pausePayload.active, false);
  assert.equal('monitor_id' in pausePayload, false);
  assert.equal('state' in pausePayload, false);
  assert.equal('created_at' in pausePayload, false);
  assert.equal('updated_at' in pausePayload, false);
  assert.equal('automation_id' in pausePayload, false);
  assert.equal('secret_set' in pausePayload.webhook, false);

  // Account status days + startDate ISO stripping
  const accReq = core.buildAccountStatusRequest({
    apiKey,
    tz: 'America/New_York',
    days: 3,
    startDate: '2026-12-01T14:30:00Z',
    includeAnalytics: true,
  });
  assert.equal(
    accReq.url,
    'https://api.apiclay.com/v1/account/status?tz=America%2FNew_York&days=3&start_date=2026-12-01&include_analytics=true',
  );
  assert.throws(() => core.buildAccountStatusRequest({ apiKey, days: 9 }), /1 to 7/);
  assert.throws(() => core.buildAccountStatusRequest({ apiKey, startDate: '12/01/2026' }), /2026-12-01/);

  // createApi merge
  const merged = core.buildCreateApiResponse({ status: 'private', is_active: true }, { username: 'my-api' });
  assert.deepEqual(merged, { status: 'private', is_active: true, username: 'my-api' });

  // withIsoDates converts *_at metadata while preserving USER_DATA_KEYS untouched
  const converted = core.withIsoDates({
    created_at: 1735300000,
    counts: { total: 10, done: 10 },
    result: { created_at: 1735300000 },
    last_sample: '{"created_at":1735300000}',
  });
  assert.equal(converted.created_at, '2024-12-27T11:46:40.000Z');
  assert.equal(converted.result.created_at, 1735300000);
  assert.equal(converted.last_sample, '{"created_at":1735300000}');
});

test('Node definitions include loadOptions pick lists, binary outputs, destructive notices, and clean labels without em-dashes', () => {
  const mainNode = fs.readFileSync(path.join(ROOT, 'nodes/ApiClay/ApiClay.node.ts'), 'utf8');
  const triggerNode = fs.readFileSync(path.join(ROOT, 'nodes/ApiClay/ApiClayTrigger.node.ts'), 'utf8');
  const creds = fs.readFileSync(path.join(ROOT, 'credentials/ApiClayApi.credentials.ts'), 'utf8');

  for (const method of ['getMonitors', 'getWebsets', 'getAutomations', 'getClientApps', 'getClientAppsOptional', 'getVendorRoutes']) {
    assert.ok(mainNode.includes(method), `ApiClay.node.ts must declare loadOptions method ${method}`);
  }
  assert.match(mainNode, /prepareBinaryData/);
  assert.match(mainNode, /value:\s*'screenshot'/);
  assert.match(mainNode, /value:\s*'screenshot_full'/);
  assert.match(mainNode, /value:\s*'pdf'/);
  assert.match(mainNode, /type:\s*'notice'/);
  assert.match(mainNode, /useOwnProxy/);
  assert.match(mainNode, /accountDays/);
  assert.match(mainNode, /accountStartDate/);
  assert.match(mainNode, /monitorActive/);
  assert.doesNotMatch(mainNode, /displayName:.*\(X-ApiClay-/);
  assert.doesNotMatch(mainNode, /displayName:.*\(X-Proxy-Config/);
  assert.doesNotMatch(mainNode, /displayName:.*\(MCP Tool\)/);
  assert.doesNotMatch(mainNode, /change-me-strong-secret/);

  assert.match(triggerNode, /generateWebhookSecret/);
  assert.match(triggerNode, /staticData\.webhookSecret/);
  assert.match(triggerNode, /targetBody/);
  assert.doesNotMatch(triggerNode, /name:\s*'toleranceSeconds'/);
  assert.doesNotMatch(triggerNode, /name:\s*'expectedEvent'/);
  assert.doesNotMatch(triggerNode, /Comma-Separated/);

  assert.match(creds, /proxyHostname/);
  assert.match(creds, /proxyUsername/);
  assert.match(creds, /proxyPassword/);

  for (const src of [mainNode, triggerNode, creds]) {
    assert.doesNotMatch(src, /[\u2014\u2013]/, 'Must not contain em-dash or en-dash');
  }
});

test('Red-team fixes: blank savedHost never leaks password, proxy port 1..65535, custom Accept & header dedup, HEAD body rejected, AbortSignal timeout, bounded binary, resume max_cost_credits, async runs, and Trigger orphan cleanup', async () => {
  const apiKey = 'apiclay_test_key';

  // 1. Blank savedHost NEVER leaks proxyPassword to arbitrary target host; case-insensitive host match DOES attach
  const noLeak = core.normalizeProxyConfig(
    { hostname: 'attacker.evil.com:8080', username: 'u' },
    { proxyHostname: '', proxyPassword: 'secret' },
  );
  assert.equal(noLeak.password, undefined);

  const ciMatch = core.normalizeProxyConfig(
    { hostname: 'PROXY.EXAMPLE.COM:8080', username: 'alice' },
    { proxyHostname: 'proxy.example.com:8080', proxyPassword: 'secret' },
  );
  assert.equal(ciMatch.password, 'secret');

  // 2. Proxy port validation strictly enforces 1..65535
  assert.throws(() => core.ownProxyFromConnection({ proxyHostname: 'proxy.example.com:0' }), /1 and 65535/);
  assert.throws(() => core.ownProxyFromConnection({ proxyHostname: 'proxy.example.com:65536' }), /1 and 65535/);
  assert.throws(() => core.ownProxyFromConnection({ proxyHostname: 'proxy.example.com:99999' }), /1 and 65535/);
  assert.throws(() => core.normalizeProxyConfig({ hostname: 'proxy.example.com:0' }, {}), /1 and 65535/);
  assert.equal(core.ownProxyFromConnection({ proxyHostname: 'proxy.example.com:65535' }).hostname, 'proxy.example.com:65535');

  // 3. Custom Accept header is preserved; mixed-case headers are deduplicated cleanly
  const customAcceptReq = core.buildGatewayRequest({
    apiKey,
    vendor: 'github-vendor',
    path: 'repos',
    method: 'POST',
    body: { q: 'n8n' },
    headers: {
      accept: 'application/vnd.github+json',
      'x-proxy-config': '{"apiclay":"datacenter"}',
      'x-apiclay-html': 'raw',
      'content-type': 'application/merge-patch+json',
      'x-custom': 'old',
      'X-Custom': 'new',
    },
    htmlMode: 'markdown',
    proxyConfig: { apiclay: 'residential', country: 'US' },
  });
  assert.equal(customAcceptReq.headers.accept, 'application/vnd.github+json');
  assert.equal(customAcceptReq.headers.Accept, undefined);
  assert.equal(customAcceptReq.headers['x-proxy-config'], undefined);
  assert.equal(JSON.parse(customAcceptReq.headers['X-Proxy-Config']).apiclay, 'residential');
  assert.equal(customAcceptReq.headers['x-apiclay-html'], undefined);
  assert.equal(customAcceptReq.headers['X-ApiClay-Html'], 'markdown');
  // Caller-supplied Content-Type is preserved when sending a body
  assert.equal(customAcceptReq.headers['content-type'], 'application/merge-patch+json');
  assert.equal(customAcceptReq.headers['Content-Type'], undefined);
  assert.equal(customAcceptReq.headers['x-custom'], undefined);
  assert.equal(customAcceptReq.headers['X-Custom'], 'new');

  // Default Content-Type: application/json when caller omits Content-Type
  const defaultCtReq = core.buildGatewayRequest({
    apiKey,
    vendor: 'github-vendor',
    path: 'repos',
    method: 'POST',
    body: { q: 'n8n' },
  });
  assert.equal(defaultCtReq.headers['Content-Type'], 'application/json');

  // 4. HEAD with non-empty body is rejected just like GET
  assert.throws(
    () => core.buildGatewayRequest({ apiKey, vendor: 'acme', path: 'ping', method: 'HEAD', body: { a: 1 } }),
    /cannot be sent with HEAD/,
  );
  const okHead = core.buildGatewayRequest({ apiKey, vendor: 'acme', path: 'ping', method: 'HEAD', body: '{}' });
  assert.equal(okHead.body, undefined);

  // 5. executeApiClayRequest passes AbortSignal.timeout, skips binary decoding on HEAD, and enforces maxBinaryBytes cap
  let seenInit;
  await core.executeApiClayRequest(
    okHead,
    async (_url, init) => {
      seenInit = init;
      return {
        ok: true,
        status: 200,
        headers: new Headers({ 'content-type': 'application/pdf' }),
        text: async () => '',
      };
    },
  );
  assert.ok(seenInit && seenInit.signal, 'executeApiClayRequest must attach AbortSignal timeout');

  const gwReq = core.buildGatewayRequest({ apiKey, vendor: 'acme', path: 'file', method: 'GET' });
  let cancelled = false;
  const bigRes = await core.executeApiClayRequest(
    gwReq,
    async () => ({
      ok: true,
      status: 200,
      headers: new Headers({ 'content-type': 'application/pdf', 'content-length': String(core.MAX_BINARY_BYTES + 100) }),
      body: {
        cancel: async () => {
          cancelled = true;
        },
      },
      arrayBuffer: async () => {
        throw new Error('Must not allocate unbounded arrayBuffer for oversized binary');
      },
    }),
  );
  assert.equal(bigRes.isBinary, true);
  assert.equal(bigRes.binaryTruncated, true);
  assert.equal(bigRes.binaryBuffer, null);
  assert.equal(cancelled, true);

  // Malformed JSON on 200 OK falls back to raw text instead of throwing unhandled JSON parse error
  const badJsonRes = await core.executeApiClayRequest(gwReq, async () => ({
    ok: true,
    status: 200,
    headers: new Headers({ 'content-type': 'application/json' }),
    text: async () => '{not valid json',
  }));
  assert.equal(badJsonRes.data, '{not valid json');

  // 6. Webset resume supports optional max_cost_credits
  const resumeWithCap = core.buildWebsetActionRequest({
    apiKey,
    websetId: 'ws_123',
    action: 'resume',
    maxCostCredits: 4.5,
  });
  assert.equal(resumeWithCap.url, 'https://api.apiclay.com/v1/websets/ws_123/resume');
  assert.deepEqual(JSON.parse(resumeWithCap.body), { max_cost_credits: 4.5 });
  assert.throws(
    () => core.buildWebsetActionRequest({ apiKey, websetId: 'ws_123', action: 'resume', maxCostCredits: 0 }),
    /positive number/,
  );

  // 7. Async Run poll, cancel, and approve request builders
  const getRun = core.buildAsyncRunGetRequest({ apiKey, runId: '66f1a2b3c4d5e6f708192a3b' });
  assert.equal(getRun.method, 'GET');
  assert.equal(getRun.url, 'https://api.apiclay.com/v1/api/apiclay/runs/66f1a2b3c4d5e6f708192a3b');

  const cancelRun = core.buildAsyncRunCancelRequest({ apiKey, runId: '66f1a2b3c4d5e6f708192a3b', onlyApproving: true });
  assert.equal(cancelRun.method, 'DELETE');
  assert.equal(cancelRun.url, 'https://api.apiclay.com/v1/api/apiclay/runs/66f1a2b3c4d5e6f708192a3b?only_approving=true');

  const approveRun = core.buildAsyncRunApproveRequest({
    apiKey,
    runId: '66f1a2b3c4d5e6f708192a3b',
    inputs: '{"confirm":"yes"}',
  });
  assert.equal(approveRun.method, 'POST');
  assert.equal(approveRun.url, 'https://api.apiclay.com/v1/api/apiclay/runs/66f1a2b3c4d5e6f708192a3b/approve');
  assert.deepEqual(JSON.parse(approveRun.body), { confirm: 'yes' });

  // 8. Node source guards: seenCursors in loadOptions, no GET body silent drop, async run ops, trigger orphan cleanup
  const mainNode = fs.readFileSync(path.join(ROOT, 'nodes/ApiClay/ApiClay.node.ts'), 'utf8');
  const triggerNode = fs.readFileSync(path.join(ROOT, 'nodes/ApiClay/ApiClayTrigger.node.ts'), 'utf8');
  assert.match(mainNode, /seenCursors/);
  assert.doesNotMatch(mainNode, /body:\s*method\s*!==\s*'GET'/);
  assert.ok(mainNode.includes('getAsyncRun'));
  assert.ok(mainNode.includes('cancelAsyncRun'));
  assert.ok(mainNode.includes('approveAsyncRun'));
  assert.ok(mainNode.includes('websetMaxCostCredits'));
  assert.match(triggerNode, /for \(const orphanId of orphanIds\)/);
  assert.match(triggerNode, /exact && exact\.monitor_id && staticData\.webhookSecret/);
});

test('Round-2 red-team fixes: /v1/api/apiclay/ error classification, POLICY_LIMIT_EXCEEDED/ROUTE_NOT_ALLOWED/DOMAIN_NOT_ALLOWED, redirect manual, and safe isoTime bounds', async () => {
  const apiKey = 'apiclay_test_key';

  // 1. isoTime handles ms epochs, huge out-of-range numbers, Infinity, NaN, and booleans without throwing
  assert.equal(core.isoTime(1700000000), '2023-11-14T22:13:20.000Z');
  assert.equal(core.isoTime(1700000000000), '2023-11-14T22:13:20.000Z');
  assert.equal(core.isoTime(9e15), '');
  assert.equal(core.isoTime(Infinity), '');
  assert.equal(core.isoTime(Number.NaN), '');
  assert.equal(core.isoTime(true), '');

  // 2. redirect: 'manual' is sent on every fetch, and 3xx redirects are blocked cleanly
  const gwReq = core.buildGatewayRequest({ apiKey, vendor: 'acme', path: 'items', method: 'GET' });
  let seenInit;
  await assert.rejects(
    () =>
      core.executeApiClayRequest(gwReq, async (_url, init) => {
        seenInit = init;
        return {
          ok: false,
          status: 302,
          headers: new Headers({ location: 'https://evil.example/steal' }),
          text: async () => '',
        };
      }),
    (err) => err.code === 'REDIRECT_BLOCKED' && err.status === 302,
  );
  assert.equal(seenInit.redirect, 'manual');

  // 3. /v1/api/apiclay/runs/<id> and /v1/api/apiclay/extract are ApiClay platform routes (NOT third-party calledApi)
  const runReq = core.buildAsyncRunGetRequest({ apiKey, runId: '66f1a2b3c4d5e6f708192a3b' });
  await assert.rejects(
    () =>
      core.executeApiClayRequest(runReq, async () => ({
        ok: false,
        status: 429,
        headers: new Headers({ 'content-type': 'application/json' }),
        text: async () =>
          JSON.stringify({
            error: 'POLICY_LIMIT_EXCEEDED',
            code: 'POLICY_LIMIT_EXCEEDED',
            message: 'Too many run status polls; retry shortly',
          }),
      })),
    (err) => err.code === 'POLICY_LIMIT_EXCEEDED' && err.upstream === false && !/not from your ApiClay account/.test(err.message),
  );

  const extReq = core.buildExtractRequest({
    apiKey,
    mode: 'single',
    url: 'https://example.com',
    proxyConfig: { apiclay: 'residential', country: 'US' },
  });
  await assert.rejects(
    () =>
      core.executeApiClayRequest(extReq, async () => ({
        ok: false,
        status: 403,
        headers: new Headers({ 'content-type': 'application/json' }),
        text: async () =>
          JSON.stringify({
            error: 'DOMAIN_NOT_ALLOWED',
            code: 'DOMAIN_NOT_ALLOWED',
            message: 'Domain blocked by policy',
          }),
      })),
    (err) => err.code === 'DOMAIN_NOT_ALLOWED' && err.upstream === false && !/not from your ApiClay account/.test(err.message),
  );

  // 4. Canonical ApiClay 403 ROUTE_NOT_ALLOWED and 429 POLICY_LIMIT_EXCEEDED on /v1/api/<vendor>/<path> stay ApiClay errors
  await assert.rejects(
    () =>
      core.executeApiClayRequest(gwReq, async () => ({
        ok: false,
        status: 403,
        headers: new Headers({ 'content-type': 'application/json' }),
        text: async () =>
          JSON.stringify({
            error: 'ROUTE_NOT_ALLOWED',
            code: 'ROUTE_NOT_ALLOWED',
            message: 'Route not permitted',
          }),
      })),
    (err) => err.code === 'ROUTE_NOT_ALLOWED' && err.upstream === false,
  );

  // Third-party vendor 429 without ApiClay ownCode is marked upstream
  await assert.rejects(
    () =>
      core.executeApiClayRequest(gwReq, async () => ({
        ok: false,
        status: 429,
        headers: new Headers({ 'content-type': 'application/json' }),
        text: async () => JSON.stringify({ message: 'Vendor quota exceeded' }),
      })),
    (err) => err.code === 'CALLED_API_RATE_LIMIT' && err.upstream === true && /not from your ApiClay account/.test(err.message),
  );

  // 5. /v1/api/apiclay/extract target webpage 401/402/403/429 (SOURCE_UNAVAILABLE) attributes to upstream, not ApiClay
  for (const upstreamStatus of [401, 402, 403, 429]) {
    await assert.rejects(
      () =>
        core.executeApiClayRequest(extReq, async () => ({
          ok: false,
          status: upstreamStatus,
          headers: new Headers({ 'content-type': 'application/json' }),
          text: async () =>
            JSON.stringify({
              error: 'SOURCE_UNAVAILABLE',
              code: 'SOURCE_UNAVAILABLE',
              message: `Upstream answered HTTP ${upstreamStatus}`,
            }),
        })),
      (err) => {
        assert.equal(err.status, upstreamStatus);
        assert.equal(err.code, upstreamStatus === 429 ? 'CALLED_API_RATE_LIMIT' : 'CALLED_API_ERROR');
        assert.equal(err.upstream, true);
        assert.match(err.message, new RegExp(`Upstream answered HTTP ${upstreamStatus}`));
        assert.match(err.message, /This comes from that API, not from your ApiClay account/);
        assert.doesNotMatch(err.message, /ApiClay authentication failed|Insufficient ApiClay credits|ApiClay refused|ApiClay rate/);
        return true;
      },
    );
  }

  // 6. /v1/api/apiclay/extract genuine ApiClay 401/402/403/429 refusals still attribute to ApiClay
  for (const [status, ownCode, message] of [
    [401, 'AUTH_FAILED', 'Invalid API key'],
    [402, 'INSUFFICIENT_BALANCE', 'Not enough credits'],
    [403, 'DOMAIN_NOT_ALLOWED', 'Domain blocked by policy'],
    [429, 'POLICY_LIMIT_EXCEEDED', 'Extract burst limit reached'],
  ]) {
    await assert.rejects(
      () =>
        core.executeApiClayRequest(extReq, async () => ({
          ok: false,
          status,
          headers: new Headers({ 'content-type': 'application/json' }),
          text: async () => JSON.stringify({ error: ownCode, code: ownCode, message }),
        })),
      (err) => {
        assert.equal(err.status, status);
        assert.equal(err.code, ownCode);
        assert.equal(err.upstream, false);
        assert.doesNotMatch(err.message, /not from your ApiClay account/);
        return true;
      },
    );
  }

  // 7. /v1/api/apiclay/runs/run_123 non-canonical 401/402/429 still attribute to ApiClay
  for (const [status, expectedCode] of [
    [401, 'AUTH_FAILED'],
    [402, 'INSUFFICIENT_BALANCE'],
    [429, 'RATE_LIMIT_REACHED'],
  ]) {
    await assert.rejects(
      () =>
        core.executeApiClayRequest(runReq, async () => ({
          ok: false,
          status,
          headers: new Headers({ 'content-type': 'application/json' }),
          text: async () => JSON.stringify({ error: 'PlatformError', message: 'Platform failure' }),
        })),
      (err) => {
        assert.equal(err.status, status);
        assert.equal(err.code, expectedCode);
        assert.equal(err.upstream, false);
        assert.doesNotMatch(err.message, /not from your ApiClay account/);
        return true;
      },
    );
  }

  // Query string containing /v1/api/apiclay/runs/ must not spoof third-party attribution
  const spoofReq = core.buildGatewayRequest({
    apiKey,
    vendor: 'acme',
    path: 'items',
    method: 'GET',
    query: { next: '/v1/api/apiclay/runs/run_123' },
  });
  await assert.rejects(
    () =>
      core.executeApiClayRequest(spoofReq, async () => ({
        ok: false,
        status: 429,
        headers: new Headers({ 'content-type': 'application/json' }),
        text: async () => JSON.stringify({ error: 'TooManyRequests', message: 'Vendor slow down' }),
      })),
    (err) => err.code === 'CALLED_API_RATE_LIMIT' && err.upstream === true && /not from your ApiClay account/.test(err.message),
  );

  // 8. Non-429 405 and 413 POLICY_LIMIT_EXCEEDED must not be misclassified as 429 rate limits
  for (const [status, reason] of [
    [405, 'Only GET is supported for this data source'],
    [413, 'Request payload exceeds 2 MB limit'],
  ]) {
    await assert.rejects(
      () =>
        core.executeApiClayRequest(gwReq, async () => ({
          ok: false,
          status,
          headers: new Headers({ 'content-type': 'application/json' }),
          text: async () =>
            JSON.stringify({
              error: 'POLICY_LIMIT_EXCEEDED',
              code: 'POLICY_LIMIT_EXCEEDED',
              message: reason,
            }),
        })),
      (err) => {
        assert.equal(err.status, status);
        assert.equal(err.code, 'POLICY_LIMIT_EXCEEDED');
        assert.equal(err.upstream, false);
        assert.match(err.message, new RegExp(`HTTP ${status} \\(POLICY_LIMIT_EXCEEDED\\): ${reason}`));
        assert.doesNotMatch(err.message, /rate|Retry shortly|429/i);
        return true;
      },
    );
  }
  await assert.rejects(
    () =>
      core.executeApiClayRequest(gwReq, async () => ({
        ok: false,
        status: 403,
        headers: new Headers({ 'content-type': 'application/json' }),
        text: async () =>
          JSON.stringify({
            error: 'POLICY_LIMIT_EXCEEDED',
            code: 'POLICY_LIMIT_EXCEEDED',
            message: 'Policy denied call',
          }),
      })),
    (err) => {
      assert.equal(err.status, 403);
      assert.equal(err.code, 'POLICY_LIMIT_EXCEEDED');
      assert.equal(err.upstream, false);
      assert.match(err.message, /ApiClay refused request \(HTTP 403, POLICY_LIMIT_EXCEEDED\): Policy denied call/);
      assert.doesNotMatch(err.message, /rate|429/i);
      return true;
    },
  );
});

test('Search and describe build the documented REST calls', () => {
  const search = core.buildCatalogSearchRequest({
    apiKey: 'apiclay_test_key', query: ' weather ', category: '', datasourceType: 'custom_http_api', limit: 10,
  });
  assert.equal(search.method, 'GET');
  const url = new URL(search.url);
  assert.equal(url.pathname, '/v1/catalog/search');
  assert.deepEqual(Object.fromEntries(url.searchParams), { q: 'weather', datasource_type: 'custom_http_api', limit: '10' });
  const describe = core.buildCatalogDescribeRequest({ apiKey: 'apiclay_test_key', vendor: 'acme-api' });
  assert.equal(describe.method, 'GET');
  assert.equal(describe.url, 'https://api.apiclay.com/v1/catalog/acme-api');
});

test('Monitor and webset separate fields build the request, and a filled JSON box is used alone', () => {
  const fields = {
    name: ' Prices ', vendor: 'acme-data', path: '/pricing', webhookUrl: 'https://example.com/hook', intervalSeconds: 600,
    method: 'POST', query: { parameter: [{ name: 'page', value: '1' }] }, body: '{"currency":"usd"}',
    diffMode: 'jsonpath', diffPaths: 'data.items[0].price\ndata.status', active: false,
  };
  const req = core.buildMonitorCreateRequest({ apiKey: 'apiclay_test_key', monitor: core.monitorPayloadFromFields('', fields) });
  const body = JSON.parse(req.body);
  assert.match(body.webhook.secret, /^[0-9a-f]{64}$/);
  delete body.webhook.secret;
  assert.deepEqual(body, {
    name: 'Prices',
    target: { vendor: 'acme-data', path: 'pricing', method: 'POST', query: { page: '1' }, body: { currency: 'usd' } },
    schedule: { interval_seconds: 600 },
    diff: { mode: 'jsonpath', paths: ['data.items[0].price', 'data.status'] },
    webhook: { url: 'https://example.com/hook' },
    active: false,
  });
  const old = { name: 'Old', target: { vendor: 'x', path: 'y', method: 'GET' } };
  assert.deepEqual(core.monitorPayloadFromFields(JSON.stringify(old), fields), old);
  assert.deepEqual(core.monitorPayloadFromFields(old), old);
  assert.equal(core.monitorPayloadFromFields('{}', fields).name, 'Prices');
  assert.throws(() => core.monitorPayloadFromFields('', { ...fields, webhookUrl: '' }), /Webhook URL/);

  const webset = { name: 'Stations', kind: 'route', rows: '[{"station":"KJFK"}]', target: '{"vendor":"apiweathergov","path":"get_station","method":"GET"}', mapping: '[{"column":"station","target":"query","name":"stationId"}]', extract: '{"output_mode":"text"}', concurrency: 4, maxCostCredits: '2.5' };
  assert.deepEqual(core.websetPayloadFromFields('', webset), {
    name: 'Stations', kind: 'route', rows: [{ station: 'KJFK' }],
    target: { vendor: 'apiweathergov', path: 'get_station', method: 'GET' },
    mapping: [{ column: 'station', target: 'query', name: 'stationId' }],
    concurrency: 4, max_cost_credits: 2.5,
  });
  const pages = core.websetPayloadFromFields('', { ...webset, kind: 'extract', maxCostCredits: '' });
  assert.deepEqual(pages.extract, { output_mode: 'text' });
  assert.equal(pages.target, undefined);
  assert.equal(pages.max_cost_credits, undefined);
  assert.deepEqual(core.websetPayloadFromFields('{"name":"Old","rows":[{"a":1}]}', webset), { name: 'Old', rows: [{ a: 1 }] });
  assert.throws(() => core.websetPayloadFromFields('', { ...webset, rows: '[]' }), /Rows/);
});
