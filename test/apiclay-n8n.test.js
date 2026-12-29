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
  assert.match(creds, /url:\s*'\/v1\/mcp'/);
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
