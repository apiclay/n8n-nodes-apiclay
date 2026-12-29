'use strict';

const crypto = require('node:crypto');

const DEFAULT_BASE_URL = 'https://api.apiclay.com';
const MCP_PROTOCOL_VERSION = '2025-06-18';
const WEBHOOK_EVENT = 'monitor.changed';

const WEBHOOK_HEADERS = Object.freeze({
  EVENT: 'x-apiclay-event',
  DELIVERY: 'x-apiclay-delivery',
  TIMESTAMP: 'x-apiclay-timestamp',
  SIGNATURE: 'x-apiclay-signature-256',
});

// UI suggestion lists (never enforced as client-side hard throws; the ApiClay API gateway is authoritative).
const VALID_METHODS = Object.freeze(['GET', 'POST', 'PUT', 'PATCH', 'DELETE']);
const VALID_DATASOURCE_TYPES = Object.freeze([
  'swagger',
  'mongodb',
  'mysql',
  'postgresql',
  'file',
  'excel/csv',
  'airtable',
  'custom_http_api',
  'api_aggregator',
]);
const VALID_EXTRACT_OUTPUT_MODES = Object.freeze([
  'json',
  'page_json',
  'markdown',
  'semantic_tree',
  'text',
  'links',
  'xhr_json',
]);
const VALID_HTML_OUTPUT_MODES = Object.freeze([
  'json',
  'page_json',
  'raw',
  'markdown',
  'semantic_tree',
  'text',
  'links',
  'assets',
  'screenshot',
  'screenshot_full',
  'pdf',
  'xhr_json',
]);
const VALID_RENDER_MODES = Object.freeze(['static', 'js', 'auto', 'networkidle0', 'done']);
const VALID_WAIT_UNTIL_MODES = Object.freeze([
  'load',
  'domcontentloaded',
  'networkidle0',
  'networkidle2',
  'done',
]);
const VALID_APICLAY_PROXY_TYPES = Object.freeze(['residential', 'mobile', 'isp', 'datacenter']);
const VALID_CLIENT_APP_PLATFORMS = Object.freeze(['web', 'ios', 'android']);
const VALID_IMPORT_KINDS = Object.freeze(['auto', 'curl', 'postman', 'openapi', 'har', 'recorder']);
const VALID_API_STATUSES = Object.freeze(['public', 'private']);
const VALID_WEBSET_KINDS = Object.freeze(['route', 'extract']);
const VALID_WEBSET_EXPORTS = Object.freeze(['jsonl', 'csv']);
const VALID_WEBSET_ACTIONS = Object.freeze(['pause', 'resume', 'cancel']);
const VALID_DIFF_MODES = Object.freeze(['sha256', 'jsonpath']);

const MCP_TOOL_NAMES = Object.freeze([
  'apiclay_search_apis',
  'apiclay_describe_api',
  'apiclay_call_api',
  'apiclay_client_apps_list',
  'apiclay_client_app_create',
  'apiclay_client_app_add',
  'apiclay_client_app_update',
  'apiclay_client_app_call',
  'apiclay_monitor_list',
  'apiclay_monitor_create',
  'apiclay_monitor_update',
  'apiclay_monitor_delete',
  'apiclay_webset_create',
  'apiclay_webset_status',
  'apiclay_webset_results',
  'apiclay_extract_url',
  'apiclay_import_spec',
  'apiclay_api_create',
]);

const FORBIDDEN_CALLER_HEADERS = new Set([
  'authorization',
  'token',
  'host',
  'cookie',
  'proxy-authorization',
  'content-length',
  'connection',
  'transfer-encoding',
  'proxy-connection',
  'upgrade',
  'keep-alive',
  'te',
  'trailer',
]);

const CONTROL_CHAR_RE = /[\r\n\0-\x1f\x7f]/;
const ENCODED_TRAVERSAL_RE = /%(?:2e|2f|5c)/i;
const HTTP_METHOD_RE = /^[A-Z][A-Z0-9!#$%&'*+.^_`|~-]*$/;
const STRICT_INT_RE = /^\d+$/;

function assertNoControlChars(value, label) {
  const str = String(value);
  if (CONTROL_CHAR_RE.test(str)) {
    throw new Error(`${label} contains invalid control characters`);
  }
  return str;
}

function normalizeBaseUrl(baseUrl) {
  const rawStr = String(baseUrl || DEFAULT_BASE_URL);
  assertNoControlChars(rawStr, 'ApiClay Base URL');
  const raw = rawStr.trim();
  if (!raw) {
    return DEFAULT_BASE_URL;
  }
  let parsed;
  try {
    parsed = new URL(raw);
  } catch {
    throw new Error('Invalid ApiClay Base URL');
  }
  if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') {
    throw new Error('ApiClay Base URL must use https:// or http://');
  }
  if (parsed.username || parsed.password) {
    throw new Error('ApiClay Base URL must not embed credentials');
  }
  return parsed.origin + parsed.pathname.replace(/\/+$/, '');
}

function validateApiKey(apiKey) {
  const raw = String(apiKey || '');
  if (CONTROL_CHAR_RE.test(raw)) {
    throw new Error('ApiClay API key contains invalid characters');
  }
  const key = raw.trim();
  if (!key) {
    throw new Error('ApiClay API key is required');
  }
  return key;
}

function validateUrlSegment(value, label = 'segment') {
  const raw = String(value ?? '');
  if (CONTROL_CHAR_RE.test(raw)) {
    throw new Error(`Invalid ${label}; contains unsafe control characters`);
  }
  const clean = raw.trim();
  if (!clean) {
    throw new Error(`${label} is required`);
  }
  if (
    CONTROL_CHAR_RE.test(clean) ||
    /\s/.test(clean) ||
    clean.includes('/') ||
    clean.includes('\\') ||
    clean.includes('?') ||
    clean.includes('#') ||
    clean === '.' ||
    clean === '..' ||
    clean.includes('..') ||
    ENCODED_TRAVERSAL_RE.test(clean) ||
    clean.includes('://')
  ) {
    throw new Error(`Invalid ${label}; contains unsafe URL path characters`);
  }
  let decoded;
  try {
    decoded = decodeURIComponent(clean);
  } catch {
    throw new Error(`Invalid ${label}; malformed percent-encoding`);
  }
  if (decoded === '.' || decoded === '..' || decoded.includes('..') || decoded.includes('/') || decoded.includes('\\')) {
    throw new Error(`Invalid ${label}; contains unsafe encoded path characters`);
  }
  return clean;
}

function validateVendor(vendor) {
  return validateUrlSegment(vendor, 'vendor');
}

function validateClientAppVendor(vendor) {
  return validateUrlSegment(vendor, 'vendor');
}

function validateAppId(appId) {
  const clean = String(appId ?? '').trim();
  if (!clean) {
    throw new Error('app_id is required');
  }
  if (/^apiclay_/i.test(clean)) {
    throw new Error('Do not pass a secret apiclay_* API key where a public app_* Client App ID is expected');
  }
  validateUrlSegment(clean, 'app_id');
  if (!clean.startsWith('app_') || clean.length <= 4) {
    throw new Error('Invalid app_id; expected a public Client App ID starting with app_');
  }
  return clean;
}

function validateBridgeId(id, label = 'id') {
  return validateUrlSegment(id, label);
}

function validateClientAppRequestId(requestId) {
  if (requestId === undefined || requestId === null || String(requestId).trim() === '') {
    return `req_${crypto.randomBytes(12).toString('hex')}`;
  }
  const raw = String(requestId);
  assertNoControlChars(raw, 'request_id');
  return raw.trim();
}

function validateHttpMethod(method) {
  const clean = String(method || 'GET').trim().toUpperCase();
  if (!clean || !HTTP_METHOD_RE.test(clean)) {
    throw new Error(`Invalid HTTP method "${method}"`);
  }
  return clean;
}

function parseOptionalInt(value, fieldName) {
  if (value === undefined || value === null || (typeof value === 'string' && value.trim() === '')) {
    return undefined;
  }
  if (typeof value === 'boolean') {
    throw new Error(`${fieldName} must be an integer, not a boolean`);
  }
  const num = Number(value);
  if (!Number.isFinite(num) || !Number.isInteger(num)) {
    throw new Error(`${fieldName} must be a finite integer`);
  }
  return num;
}

function parseOptionalNumber(value, fieldName) {
  if (value === undefined || value === null || (typeof value === 'string' && value.trim() === '')) {
    return undefined;
  }
  if (typeof value === 'boolean') {
    throw new Error(`${fieldName} must be a number, not a boolean`);
  }
  const num = Number(value);
  if (!Number.isFinite(num)) {
    throw new Error(`${fieldName} must be a finite number`);
  }
  return num;
}

function parseJsonArrayInput(value, fieldName) {
  if (value === undefined || value === null || value === '') {
    return undefined;
  }
  if (Array.isArray(value)) {
    return value;
  }
  if (typeof value === 'string') {
    const trimmed = value.trim();
    if (!trimmed) return undefined;
    let parsed;
    try {
      parsed = JSON.parse(trimmed);
    } catch {
      throw new Error(`${fieldName} must be a valid JSON array`);
    }
    if (!Array.isArray(parsed)) {
      throw new Error(`${fieldName} must be a JSON array`);
    }
    return parsed;
  }
  throw new Error(`${fieldName} must be a JSON array`);
}

function normalizeRoutePath(routePath) {
  const rawStr = String(routePath ?? '');
  if (CONTROL_CHAR_RE.test(rawStr)) {
    throw new Error('Route path must not include control characters');
  }
  const raw = rawStr.trim();
  if (!raw) {
    throw new Error('Route path is required');
  }
  if (CONTROL_CHAR_RE.test(raw) || /\s/.test(raw) || raw.includes('?') || raw.includes('#') || raw.includes('\\')) {
    throw new Error('Route path must not include query strings, fragments, backslashes, whitespace, or control characters');
  }
  if (/^[a-zA-Z][a-zA-Z0-9+.-]*:\/\//.test(raw)) {
    throw new Error('Route path must be relative to /v1/api/<vendor>/, not a full URL');
  }
  const trimmed = raw.replace(/^\/+/, '');
  if (!trimmed) {
    throw new Error('Route path must not be empty');
  }
  const segments = trimmed.split('/');
  for (const seg of segments) {
    if (!seg || seg === '.' || seg === '..' || ENCODED_TRAVERSAL_RE.test(seg)) {
      throw new Error('Route path contains invalid or traversal segment');
    }
    let decoded;
    try {
      decoded = decodeURIComponent(seg);
    } catch {
      throw new Error('Route path contains malformed percent-encoding');
    }
    if (decoded === '.' || decoded === '..' || decoded.includes('/') || decoded.includes('\\')) {
      throw new Error('Route path contains invalid encoded traversal segment');
    }
  }
  return trimmed;
}

function normalizeClientAppRoutes(routes, required = false) {
  const arr = parseJsonArrayInput(routes, 'routes');
  if (!arr || arr.length === 0) {
    if (required) {
      throw new Error('routes must be a non-empty array of {vendor, method, path} objects');
    }
    return undefined;
  }
  return arr.map((item, idx) => {
    if (!item || typeof item !== 'object' || Array.isArray(item)) {
      throw new Error(`routes[${idx}] must be an object with vendor, method, and path`);
    }
    const vendor = validateClientAppVendor(item.vendor);
    const method = validateHttpMethod(item.method);
    const routePath = normalizeRoutePath(item.path);
    return { vendor, method, path: routePath };
  });
}

function normalizeWebOrigins(origins) {
  if (origins === undefined || origins === null || origins === '') {
    return undefined;
  }
  let arr;
  if (Array.isArray(origins)) {
    arr = origins;
  } else if (typeof origins === 'string') {
    const trimmed = origins.trim();
    if (!trimmed) return undefined;
    arr = trimmed.startsWith('[')
      ? parseJsonArrayInput(trimmed, 'web_origins')
      : trimmed.split(/[\r\n,]+/).map((s) => s.trim()).filter(Boolean);
  } else {
    throw new Error('web_origins must be an array or newline/comma-separated list');
  }
  if (!arr || arr.length === 0) return undefined;
  return arr.map((origin, idx) => {
    const clean = String(origin ?? '').trim().replace(/\/+$/, '');
    if (!clean) {
      throw new Error(`web_origins[${idx}] must be a non-empty origin string`);
    }
    assertNoControlChars(clean, `web_origins[${idx}]`);
    return clean;
  });
}

function parseJsonObjectInput(value, fieldName) {
  if (value === undefined || value === null || value === '') {
    return undefined;
  }
  if (typeof value === 'object' && !Array.isArray(value)) {
    return value;
  }
  if (typeof value === 'string') {
    const trimmed = value.trim();
    if (!trimmed) {
      return undefined;
    }
    let parsed;
    try {
      parsed = JSON.parse(trimmed);
    } catch {
      throw new Error(`${fieldName} must be valid JSON`);
    }
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
      throw new Error(`${fieldName} must be a JSON object`);
    }
    return parsed;
  }
  throw new Error(`${fieldName} must be a JSON object`);
}

function sanitizeCustomHeaders(headers) {
  const out = {};
  if (!headers || typeof headers !== 'object') {
    return out;
  }
  for (const [k, v] of Object.entries(headers)) {
    const name = String(k || '').trim();
    if (!name || v === undefined || v === null || v === '') {
      continue;
    }
    if (CONTROL_CHAR_RE.test(name)) {
      throw new Error(`Invalid header name: ${name}`);
    }
    if (FORBIDDEN_CALLER_HEADERS.has(name.toLowerCase())) {
      continue;
    }
    const val = String(v);
    if (CONTROL_CHAR_RE.test(val)) {
      throw new Error(`Header "${name}" contains control characters`);
    }
    out[name] = val;
  }
  return out;
}

function normalizeProxyConfig(proxyConfig) {
  if (proxyConfig === undefined || proxyConfig === null || proxyConfig === '') {
    return undefined;
  }
  const obj = parseJsonObjectInput(proxyConfig, 'proxyConfig');
  if (!obj) {
    return undefined;
  }
  const clean = { ...obj };
  if (clean.apiclay !== undefined) {
    const proxyType = String(clean.apiclay).trim();
    if (!proxyType) {
      throw new Error('proxy.apiclay must be a non-empty string');
    }
    assertNoControlChars(proxyType, 'proxy.apiclay');
    clean.apiclay = proxyType;
  }
  if (clean.cap_bytes !== undefined) {
    const cap = parseOptionalInt(clean.cap_bytes, 'cap_bytes');
    if (cap === undefined) delete clean.cap_bytes;
    else clean.cap_bytes = cap;
  }
  if (clean.country !== undefined) {
    const c = String(clean.country).trim();
    if (!c) {
      delete clean.country;
    } else {
      assertNoControlChars(c, 'proxy.country');
      clean.country = c;
    }
  }
  if (clean.hostname !== undefined) {
    const h = String(clean.hostname).trim();
    assertNoControlChars(h, 'proxy.hostname');
    clean.hostname = h;
  }
  const serialized = JSON.stringify(clean);
  assertNoControlChars(serialized, 'proxyConfig');
  return clean;
}

function validateImportKind(kind) {
  if (kind === undefined || kind === null || String(kind).trim() === '') {
    return 'auto';
  }
  const clean = String(kind).trim();
  assertNoControlChars(clean, 'kind');
  return clean;
}

function validateApiCreatePayload(payload) {
  const obj = parseJsonObjectInput(payload, 'apiPayload');
  if (!obj) {
    throw new Error('API listing payload is required');
  }
  const out = { ...obj };
  if (typeof out.status === 'string') {
    out.status = out.status.trim();
  }
  return out;
}

function normalizeMonitorPayload(payload) {
  const obj = parseJsonObjectInput(payload, 'monitor');
  if (!obj) {
    throw new Error('Monitor configuration is required');
  }
  const out = { ...obj };
  if (out.name !== undefined) {
    out.name = String(out.name).trim();
  }
  if (out.target !== undefined) {
    const target = parseJsonObjectInput(out.target, 'target');
    if (target) {
      const cleanTarget = { ...target };
      if (target.vendor !== undefined) cleanTarget.vendor = validateVendor(target.vendor);
      if (target.path !== undefined) cleanTarget.path = normalizeRoutePath(target.path);
      if (target.method !== undefined) cleanTarget.method = validateHttpMethod(target.method);
      if (target.query !== undefined) cleanTarget.query = parseJsonObjectInput(target.query, 'target.query');
      if (target.body !== undefined) cleanTarget.body = parseJsonObjectInput(target.body, 'target.body');
      if (target.headers !== undefined) {
        cleanTarget.headers = sanitizeCustomHeaders(parseJsonObjectInput(target.headers, 'target.headers'));
      }
      out.target = cleanTarget;
    }
  }
  if (out.schedule !== undefined) {
    const schedule = parseJsonObjectInput(out.schedule, 'schedule');
    if (schedule) {
      const cleanSchedule = { ...schedule };
      if (cleanSchedule.interval_seconds !== undefined) {
        const interval = parseOptionalInt(cleanSchedule.interval_seconds, 'schedule.interval_seconds');
        if (interval === undefined) delete cleanSchedule.interval_seconds;
        else cleanSchedule.interval_seconds = interval;
      }
      out.schedule = cleanSchedule;
    }
  }
  if (out.diff !== undefined) {
    out.diff = parseJsonObjectInput(out.diff, 'diff');
  }
  if (out.webhook !== undefined) {
    const webhook = parseJsonObjectInput(out.webhook, 'webhook');
    if (webhook) {
      const cleanWebhook = { ...webhook };
      if (cleanWebhook.url !== undefined && cleanWebhook.url !== '') {
        cleanWebhook.url = validateExtractTargetUrl(cleanWebhook.url);
      }
      if (cleanWebhook.secret === '' || cleanWebhook.secret === null) {
        delete cleanWebhook.secret;
      }
      out.webhook = cleanWebhook;
    }
  }
  if (out.trigger_route !== undefined) out.trigger_route = parseJsonObjectInput(out.trigger_route, 'trigger_route');
  return out;
}

function buildMcpRequest({
  baseUrl = DEFAULT_BASE_URL,
  apiKey,
  method = 'tools/call',
  toolName,
  argumentsObj = {},
  id = 1,
}) {
  const cleanBase = normalizeBaseUrl(baseUrl);
  const cleanKey = validateApiKey(apiKey);
  let rpcPayload;

  if (method === 'ping') {
    rpcPayload = { jsonrpc: '2.0', id, method: 'ping' };
  } else if (method === 'tools/list') {
    rpcPayload = { jsonrpc: '2.0', id, method: 'tools/list' };
  } else if (method === 'tools/call') {
    if (!toolName) {
      throw new Error('MCP toolName is required for tools/call');
    }
    const cleanArgs = {};
    for (const [k, v] of Object.entries(argumentsObj || {})) {
      if (v !== undefined && v !== null && v !== '') {
        cleanArgs[k] = v;
      }
    }
    if (toolName === 'apiclay_search_apis') {
      if (cleanArgs.datasource_type !== undefined) {
        cleanArgs.datasource_type = assertNoControlChars(String(cleanArgs.datasource_type).trim(), 'datasource_type');
      }
      if (cleanArgs.limit !== undefined) {
        const lim = parseOptionalInt(cleanArgs.limit, 'limit');
        if (lim === undefined) delete cleanArgs.limit;
        else cleanArgs.limit = lim;
      }
    } else if (toolName === 'apiclay_describe_api') {
      cleanArgs.vendor = validateVendor(cleanArgs.vendor);
    } else if (toolName === 'apiclay_call_api') {
      cleanArgs.vendor = validateVendor(cleanArgs.vendor);
      cleanArgs.path = normalizeRoutePath(cleanArgs.path);
      cleanArgs.method = validateHttpMethod(cleanArgs.method);
      const queryObj = parseJsonObjectInput(cleanArgs.query, 'query');
      if (queryObj && Object.keys(queryObj).length > 0) {
        const strQuery = {};
        for (const [qk, qv] of Object.entries(queryObj)) {
          if (qv !== undefined && qv !== null) strQuery[qk] = String(qv);
        }
        cleanArgs.query = strQuery;
      } else {
        delete cleanArgs.query;
      }
      const bodyObj = parseJsonObjectInput(cleanArgs.body, 'body');
      if (bodyObj && cleanArgs.method !== 'GET') {
        cleanArgs.body = bodyObj;
      } else {
        delete cleanArgs.body;
      }
      const cleanHeaders = sanitizeCustomHeaders(parseJsonObjectInput(cleanArgs.headers, 'headers'));
      if (Object.keys(cleanHeaders).length > 0) {
        cleanArgs.headers = cleanHeaders;
      } else {
        delete cleanArgs.headers;
      }
    } else if (toolName === 'apiclay_client_apps_list') {
      if (cleanArgs.app_id !== undefined) {
        cleanArgs.app_id = validateAppId(cleanArgs.app_id);
      }
      if (cleanArgs.cursor !== undefined) {
        cleanArgs.cursor = String(cleanArgs.cursor).trim();
      }
    } else if (toolName === 'apiclay_client_app_create') {
      cleanArgs.request_id = validateClientAppRequestId(argumentsObj && argumentsObj.request_id);
      const name = String(cleanArgs.name || '').trim();
      if (!name) {
        throw new Error('Client App name is required');
      }
      cleanArgs.name = name;
      cleanArgs.platform = String(cleanArgs.platform || 'web').trim();
      cleanArgs.routes = normalizeClientAppRoutes(cleanArgs.routes, true);
      const origins = normalizeWebOrigins(cleanArgs.web_origins);
      if (origins) {
        cleanArgs.web_origins = origins;
      } else {
        delete cleanArgs.web_origins;
      }
    } else if (toolName === 'apiclay_client_app_add') {
      cleanArgs.app_id = validateAppId(cleanArgs.app_id);
      const routes = normalizeClientAppRoutes(cleanArgs.routes, false);
      const origins = normalizeWebOrigins(cleanArgs.web_origins);
      if (routes) cleanArgs.routes = routes;
      else delete cleanArgs.routes;
      if (origins) cleanArgs.web_origins = origins;
      else delete cleanArgs.web_origins;
      if (!routes && !origins) {
        throw new Error('Provide at least one route or web_origin to add');
      }
    } else if (toolName === 'apiclay_client_app_update') {
      cleanArgs.app_id = validateAppId(cleanArgs.app_id);
      const removeRoutes = normalizeClientAppRoutes(cleanArgs.remove_routes, false);
      const removeOrigins = normalizeWebOrigins(cleanArgs.remove_web_origins);
      if (removeRoutes) cleanArgs.remove_routes = removeRoutes;
      else delete cleanArgs.remove_routes;
      if (removeOrigins) cleanArgs.remove_web_origins = removeOrigins;
      else delete cleanArgs.remove_web_origins;
      if (cleanArgs.paused !== undefined) {
        if (typeof cleanArgs.paused !== 'boolean') {
          throw new Error('paused must be a boolean');
        }
      }
      if (cleanArgs.local_calls_per_hour !== undefined) {
        const lph = parseOptionalInt(cleanArgs.local_calls_per_hour, 'local_calls_per_hour');
        if (lph === undefined) delete cleanArgs.local_calls_per_hour;
        else cleanArgs.local_calls_per_hour = lph;
      }
      if (cleanArgs.spend_alert_credits_per_day !== undefined) {
        const sac = parseOptionalNumber(cleanArgs.spend_alert_credits_per_day, 'spend_alert_credits_per_day');
        if (sac === undefined) delete cleanArgs.spend_alert_credits_per_day;
        else cleanArgs.spend_alert_credits_per_day = sac;
      }
      const hasChange =
        cleanArgs.paused !== undefined ||
        cleanArgs.local_calls_per_hour !== undefined ||
        cleanArgs.spend_alert_credits_per_day !== undefined ||
        cleanArgs.remove_routes !== undefined ||
        cleanArgs.remove_web_origins !== undefined;
      if (!hasChange) {
        throw new Error('Provide at least one field to update (paused, local_calls_per_hour, spend_alert_credits_per_day, remove_routes, or remove_web_origins)');
      }
    } else if (toolName === 'apiclay_client_app_call') {
      cleanArgs.app_id = validateAppId(cleanArgs.app_id);
      cleanArgs.vendor = validateClientAppVendor(cleanArgs.vendor);
      cleanArgs.path = normalizeRoutePath(cleanArgs.path);
      cleanArgs.method = validateHttpMethod(cleanArgs.method);
      const queryObj = parseJsonObjectInput(cleanArgs.query, 'query');
      if (queryObj && Object.keys(queryObj).length > 0) {
        const strQuery = {};
        for (const [qk, qv] of Object.entries(queryObj)) {
          if (qv !== undefined && qv !== null) strQuery[qk] = String(qv);
        }
        cleanArgs.query = strQuery;
      } else {
        delete cleanArgs.query;
      }
      const bodyObj = parseJsonObjectInput(cleanArgs.body, 'body');
      if (bodyObj && cleanArgs.method !== 'GET') {
        cleanArgs.body = bodyObj;
      } else {
        delete cleanArgs.body;
      }
      delete cleanArgs.headers;
    } else if (toolName === 'apiclay_monitor_list') {
      if (cleanArgs.monitor_id !== undefined) {
        cleanArgs.monitor_id = validateBridgeId(cleanArgs.monitor_id, 'monitor_id');
      }
    } else if (toolName === 'apiclay_monitor_create') {
      Object.assign(cleanArgs, normalizeMonitorPayload(cleanArgs));
    } else if (toolName === 'apiclay_monitor_update') {
      const monitorId = validateBridgeId(cleanArgs.monitor_id, 'monitor_id');
      const normalized = normalizeMonitorPayload(cleanArgs);
      for (const k of Object.keys(cleanArgs)) delete cleanArgs[k];
      Object.assign(cleanArgs, { ...normalized, monitor_id: monitorId });
    } else if (toolName === 'apiclay_monitor_delete') {
      cleanArgs.monitor_id = validateBridgeId(cleanArgs.monitor_id, 'monitor_id');
    } else if (toolName === 'apiclay_webset_create') {
      const name = String(cleanArgs.name || '').trim();
      if (!name) {
        throw new Error('Webset name is required');
      }
      cleanArgs.name = name;
      const rows = parseJsonArrayInput(cleanArgs.rows, 'rows');
      if (!rows || rows.length === 0) {
        throw new Error('Webset rows must be a non-empty JSON array');
      }
      cleanArgs.rows = rows;
      if (cleanArgs.kind !== undefined) {
        cleanArgs.kind = String(cleanArgs.kind).trim();
      }
      if (cleanArgs.target !== undefined) cleanArgs.target = parseJsonObjectInput(cleanArgs.target, 'target');
      if (cleanArgs.mapping !== undefined) cleanArgs.mapping = parseJsonArrayInput(cleanArgs.mapping, 'mapping');
      if (cleanArgs.extract !== undefined) cleanArgs.extract = parseJsonObjectInput(cleanArgs.extract, 'extract');
      if (cleanArgs.concurrency !== undefined) {
        const conc = parseOptionalInt(cleanArgs.concurrency, 'concurrency');
        if (conc === undefined) delete cleanArgs.concurrency;
        else cleanArgs.concurrency = conc;
      }
      if (cleanArgs.max_cost_credits !== undefined) {
        const cap = parseOptionalNumber(cleanArgs.max_cost_credits, 'max_cost_credits');
        if (cap === undefined) delete cleanArgs.max_cost_credits;
        else cleanArgs.max_cost_credits = cap;
      }
    } else if (toolName === 'apiclay_webset_status') {
      if (cleanArgs.webset_id !== undefined) {
        cleanArgs.webset_id = validateBridgeId(cleanArgs.webset_id, 'webset_id');
      }
    } else if (toolName === 'apiclay_webset_results') {
      cleanArgs.webset_id = validateBridgeId(cleanArgs.webset_id, 'webset_id');
      if (cleanArgs.export !== undefined) {
        cleanArgs.export = validateUrlSegment(cleanArgs.export, 'export');
        delete cleanArgs.offset;
        delete cleanArgs.limit;
      } else {
        if (cleanArgs.offset !== undefined) {
          const offset = parseOptionalInt(cleanArgs.offset, 'offset');
          if (offset === undefined) delete cleanArgs.offset;
          else cleanArgs.offset = offset;
        }
        if (cleanArgs.limit !== undefined) {
          const limit = parseOptionalInt(cleanArgs.limit, 'limit');
          if (limit === undefined) delete cleanArgs.limit;
          else cleanArgs.limit = limit;
        }
      }
    } else if (toolName === 'apiclay_extract_url') {
      const hasUrl = cleanArgs.url !== undefined;
      const hasUrls = cleanArgs.urls !== undefined;
      if (hasUrl === hasUrls) {
        throw new Error('apiclay_extract_url requires either url (single) or urls (batch), not both');
      }
      if (hasUrl) {
        cleanArgs.url = validateExtractTargetUrl(cleanArgs.url);
      } else {
        let list = cleanArgs.urls;
        if (typeof list === 'string') {
          const trimmed = list.trim();
          list = trimmed.startsWith('[')
            ? parseJsonArrayInput(trimmed, 'urls')
            : trimmed.split(/\r?\n/).map((s) => s.trim()).filter(Boolean);
        }
        if (!Array.isArray(list) || list.length === 0) {
          throw new Error('urls must be a non-empty list of valid URLs');
        }
        cleanArgs.urls = list.map(validateExtractTargetUrl);
      }
      if (cleanArgs.format !== undefined) {
        cleanArgs.format = assertNoControlChars(String(cleanArgs.format).trim(), 'format');
      }
      if (cleanArgs.render !== undefined) {
        cleanArgs.render = assertNoControlChars(String(cleanArgs.render).trim(), 'render');
      }
      if (cleanArgs.proxy_type !== undefined) {
        cleanArgs.proxy_type = assertNoControlChars(String(cleanArgs.proxy_type).trim(), 'proxy_type');
      }
      if (cleanArgs.cap_bytes !== undefined) {
        const cap = parseOptionalInt(cleanArgs.cap_bytes, 'cap_bytes');
        if (cap === undefined) delete cleanArgs.cap_bytes;
        else cleanArgs.cap_bytes = cap;
      }
      if (cleanArgs.country !== undefined) {
        cleanArgs.country = assertNoControlChars(String(cleanArgs.country).trim(), 'country');
      }
    } else if (toolName === 'apiclay_import_spec') {
      const content = String(cleanArgs.content || '').trim();
      if (!content) {
        throw new Error('content is required for apiclay_import_spec');
      }
      cleanArgs.content = content;
      if (cleanArgs.kind !== undefined) {
        cleanArgs.kind = validateImportKind(cleanArgs.kind);
      }
    } else if (toolName === 'apiclay_api_create') {
      const validated = validateApiCreatePayload(cleanArgs);
      for (const k of Object.keys(cleanArgs)) delete cleanArgs[k];
      Object.assign(cleanArgs, validated);
    }
    rpcPayload = {
      jsonrpc: '2.0',
      id,
      method: 'tools/call',
      params: {
        name: toolName,
        arguments: cleanArgs,
      },
    };
  } else {
    throw new Error(`Unsupported MCP method: ${method}`);
  }

  return {
    url: `${cleanBase}/v1/mcp`,
    method: 'POST',
    headers: {
      Authorization: `Bearer ${cleanKey}`,
      'Content-Type': 'application/json',
      Accept: 'application/json',
      'MCP-Protocol-Version': MCP_PROTOCOL_VERSION,
    },
    body: JSON.stringify(rpcPayload),
  };
}

function unwrapMcpResult(rpcResponse) {
  if (!rpcResponse || typeof rpcResponse !== 'object') {
    throw new Error('Invalid MCP JSON-RPC response');
  }
  if (rpcResponse.error) {
    const code = rpcResponse.error.code !== undefined ? ` (${rpcResponse.error.code})` : '';
    throw new Error(`ApiClay MCP error${code}: ${rpcResponse.error.message || 'Unknown error'}`);
  }
  const result = rpcResponse.result;
  if (!result || typeof result !== 'object') {
    return result;
  }
  let data = result.structuredContent;
  if (data === undefined && Array.isArray(result.content)) {
    const textBlock = result.content.find((b) => b && b.type === 'text' && typeof b.text === 'string');
    if (textBlock) {
      try {
        data = JSON.parse(textBlock.text);
      } catch {
        data = { text: textBlock.text };
      }
    }
  }
  if (result.isError) {
    const errObj = data && data.error ? data.error : null;
    const msg = errObj
      ? `${errObj.code || 'ERROR'}: ${errObj.message || 'Tool execution failed'}`
      : 'ApiClay MCP tool returned an error';
    throw new Error(msg);
  }
  return data !== undefined ? data : result;
}

function buildGatewayRequest({
  baseUrl = DEFAULT_BASE_URL,
  apiKey,
  vendor,
  path,
  method = 'GET',
  query,
  body,
  headers,
  htmlMode,
  renderMode,
  waitUntil,
  htmlSelector,
  proxyConfig,
  requestId,
  asyncMode,
}) {
  const cleanBase = normalizeBaseUrl(baseUrl);
  const cleanKey = validateApiKey(apiKey);
  const cleanVendor = validateVendor(vendor);
  const cleanPath = normalizeRoutePath(path);
  const upperMethod = validateHttpMethod(method);

  const reqHeaders = {
    ...sanitizeCustomHeaders(parseJsonObjectInput(headers, 'headers')),
    Authorization: `Bearer ${cleanKey}`,
    Accept: 'application/json, text/plain;q=0.9, */*;q=0.5',
  };

  if (htmlMode && String(htmlMode).trim()) {
    reqHeaders['X-ApiClay-Html'] = assertNoControlChars(String(htmlMode).trim(), 'X-ApiClay-Html');
  }
  if (renderMode && String(renderMode).trim()) {
    reqHeaders['X-ApiClay-Render'] = assertNoControlChars(String(renderMode).trim(), 'X-ApiClay-Render');
  }
  if (waitUntil && String(waitUntil).trim()) {
    reqHeaders['X-ApiClay-Wait-Until'] = assertNoControlChars(String(waitUntil).trim(), 'X-ApiClay-Wait-Until');
  }
  if (htmlSelector && String(htmlSelector).trim()) {
    reqHeaders['X-ApiClay-Html-Selector'] = assertNoControlChars(String(htmlSelector).trim(), 'X-ApiClay-Html-Selector');
  }
  const cleanProxy = normalizeProxyConfig(proxyConfig);
  if (cleanProxy) {
    reqHeaders['X-Proxy-Config'] = JSON.stringify(cleanProxy);
  }
  if (requestId && String(requestId).trim()) {
    reqHeaders['X-Request-ID'] = assertNoControlChars(String(requestId).trim(), 'X-Request-ID');
  }
  if (asyncMode === true) {
    reqHeaders['X-ApiClay-Async'] = 'true';
  }

  const queryObj = parseJsonObjectInput(query, 'query');
  let url = `${cleanBase}/v1/api/${encodeURIComponent(cleanVendor)}/${cleanPath}`;
  if (queryObj && Object.keys(queryObj).length > 0) {
    const qs = new URLSearchParams();
    for (const [k, v] of Object.entries(queryObj)) {
      if (v === undefined || v === null) continue;
      if (Array.isArray(v)) {
        for (const item of v) {
          qs.append(k, String(item));
        }
      } else {
        qs.set(k, typeof v === 'object' ? JSON.stringify(v) : String(v));
      }
    }
    const encoded = qs.toString();
    if (encoded) {
      url += `?${encoded}`;
    }
  }

  let serializedBody;
  if (upperMethod !== 'GET') {
    const bodyObj = parseJsonObjectInput(body, 'body');
    if (bodyObj !== undefined) {
      reqHeaders['Content-Type'] = 'application/json';
      serializedBody = JSON.stringify(bodyObj);
    }
  }

  return {
    url,
    method: upperMethod,
    headers: reqHeaders,
    body: serializedBody,
  };
}

function validateExtractTargetUrl(targetUrl) {
  const rawStr = String(targetUrl || '');
  assertNoControlChars(rawStr, 'Target URL');
  const clean = rawStr.trim();
  let parsed;
  try {
    parsed = new URL(clean);
  } catch {
    throw new Error(`Invalid target URL: ${clean}`);
  }
  if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
    throw new Error('Target URL must use http:// or https://');
  }
  return clean;
}

function buildExtractRequest({
  baseUrl = DEFAULT_BASE_URL,
  apiKey,
  mode = 'single',
  url,
  urls,
  outputMode = 'markdown',
  renderMode = 'auto',
  waitUntil,
  htmlSelector,
  evalJs,
  interceptUrl,
  proxyConfig,
  extractSpec,
}) {
  const cleanBase = normalizeBaseUrl(baseUrl);
  const cleanKey = validateApiKey(apiKey);
  const cleanOutput = assertNoControlChars(String(outputMode || 'markdown').trim(), 'X-ApiClay-Html');
  const cleanRender = assertNoControlChars(String(renderMode || 'auto').trim(), 'X-ApiClay-Render');
  const cleanWaitUntil = waitUntil && String(waitUntil).trim()
    ? assertNoControlChars(String(waitUntil).trim(), 'X-ApiClay-Wait-Until')
    : '';
  const cleanProxy = normalizeProxyConfig(proxyConfig);
  const parsedExtractSpec = parseJsonObjectInput(extractSpec, 'extractSpec');

  if (mode === 'batch') {
    let urlList = urls;
    if (typeof urls === 'string') {
      const trimmed = urls.trim();
      if (trimmed.startsWith('[')) {
        try {
          urlList = JSON.parse(trimmed);
        } catch {
          throw new Error('Batch urls must be a JSON array or newline-separated URLs');
        }
      } else {
        urlList = trimmed.split(/\r?\n/).map((s) => s.trim()).filter(Boolean);
      }
    }
    if (!Array.isArray(urlList) || urlList.length === 0) {
      throw new Error('Batch extraction requires a non-empty list of URLs');
    }
    const cleanUrls = urlList.map(validateExtractTargetUrl);
    const payload = {
      urls: cleanUrls,
      output_mode: cleanOutput,
      render_mode: cleanRender,
    };
    if (cleanProxy) payload.proxy = cleanProxy;
    if (cleanWaitUntil) payload.wait_until = cleanWaitUntil;
    if (htmlSelector && String(htmlSelector).trim()) payload.html_selector = String(htmlSelector).trim();
    if (evalJs && String(evalJs).trim()) payload.eval_js = String(evalJs);
    if (interceptUrl && String(interceptUrl).trim()) payload.intercept_url = String(interceptUrl).trim();
    if (parsedExtractSpec) payload.extract = parsedExtractSpec;

    return {
      url: `${cleanBase}/v1/api/apiclay/extract`,
      method: 'POST',
      headers: {
        Authorization: `Bearer ${cleanKey}`,
        'Content-Type': 'application/json',
        Accept: 'application/x-ndjson, application/json',
      },
      body: JSON.stringify(payload),
      isBatch: true,
    };
  }

  const target = validateExtractTargetUrl(url);
  const headers = {
    Authorization: `Bearer ${cleanKey}`,
    'X-ApiClay-Html': cleanOutput,
    'X-ApiClay-Render': cleanRender,
    Accept: 'application/json, text/markdown, text/plain;q=0.9, */*;q=0.5',
  };
  if (cleanProxy) headers['X-Proxy-Config'] = JSON.stringify(cleanProxy);
  if (cleanWaitUntil) headers['X-ApiClay-Wait-Until'] = cleanWaitUntil;
  if (htmlSelector && String(htmlSelector).trim()) {
    headers['X-ApiClay-Html-Selector'] = assertNoControlChars(String(htmlSelector).trim(), 'X-ApiClay-Html-Selector');
  }
  if (evalJs && String(evalJs).trim()) {
    headers['X-ApiClay-Eval'] = assertNoControlChars(String(evalJs), 'X-ApiClay-Eval');
  }
  if (interceptUrl && String(interceptUrl).trim()) {
    headers['X-ApiClay-Intercept-Url'] = assertNoControlChars(String(interceptUrl).trim(), 'X-ApiClay-Intercept-Url');
  }
  if (parsedExtractSpec) {
    headers['X-ApiClay-Extract'] = assertNoControlChars(JSON.stringify(parsedExtractSpec), 'X-ApiClay-Extract');
  }

  const qs = new URLSearchParams({ url: target });
  return {
    url: `${cleanBase}/v1/api/apiclay/extract?${qs.toString()}`,
    method: 'GET',
    headers,
    isBatch: false,
  };
}

// -- ApiClay /v1/ REST API Request Builders ----------------------------------

function buildBridgeRequest({ baseUrl = DEFAULT_BASE_URL, apiKey, method = 'GET', path, query, body }) {
  const cleanBase = normalizeBaseUrl(baseUrl);
  const cleanKey = validateApiKey(apiKey);
  const upperMethod = validateHttpMethod(method);
  const cleanPath = String(path || '').trim();
  if (!cleanPath.startsWith('/v1/')) {
    throw new Error('API path must start with /v1/');
  }
  assertNoControlChars(cleanPath, 'API path');
  let url = `${cleanBase}${cleanPath}`;
  if (query && typeof query === 'object') {
    const qs = new URLSearchParams();
    for (const [k, v] of Object.entries(query)) {
      if (v !== undefined && v !== null && v !== '') {
        qs.set(k, String(v));
      }
    }
    const encoded = qs.toString();
    if (encoded) url += `?${encoded}`;
  }
  const headers = {
    Authorization: `Bearer ${cleanKey}`,
    Accept: 'application/json',
  };
  let serializedBody;
  if ((upperMethod === 'POST' || upperMethod === 'PUT' || upperMethod === 'PATCH') && body !== undefined) {
    headers['Content-Type'] = 'application/json';
    serializedBody = typeof body === 'string' ? body : JSON.stringify(body);
  }
  return { url, method: upperMethod, headers, body: serializedBody };
}

function buildMonitorListRequest({ baseUrl, apiKey }) {
  return buildBridgeRequest({ baseUrl, apiKey, method: 'GET', path: '/v1/monitors' });
}

function buildMonitorGetRequest({ baseUrl, apiKey, monitorId }) {
  const id = validateBridgeId(monitorId, 'monitorId');
  return buildBridgeRequest({ baseUrl, apiKey, method: 'GET', path: `/v1/monitors/${encodeURIComponent(id)}` });
}

function buildMonitorCreateRequest({ baseUrl, apiKey, monitor }) {
  const payload = normalizeMonitorPayload(monitor);
  return buildBridgeRequest({ baseUrl, apiKey, method: 'POST', path: '/v1/monitors', body: payload });
}

function buildMonitorUpdateRequest({ baseUrl, apiKey, monitorId, monitor }) {
  const id = validateBridgeId(monitorId, 'monitorId');
  const payload = normalizeMonitorPayload(monitor);
  return buildBridgeRequest({ baseUrl, apiKey, method: 'PUT', path: `/v1/monitors/${encodeURIComponent(id)}`, body: payload });
}

function buildMonitorDeleteRequest({ baseUrl, apiKey, monitorId }) {
  const id = validateBridgeId(monitorId, 'monitorId');
  return buildBridgeRequest({ baseUrl, apiKey, method: 'DELETE', path: `/v1/monitors/${encodeURIComponent(id)}` });
}

function buildMonitorRunRequest({ baseUrl, apiKey, monitorId }) {
  const id = validateBridgeId(monitorId, 'monitorId');
  return buildBridgeRequest({ baseUrl, apiKey, method: 'POST', path: `/v1/monitors/${encodeURIComponent(id)}/run` });
}

function buildMonitorDeliveriesRequest({ baseUrl, apiKey, monitorId }) {
  const id = validateBridgeId(monitorId, 'monitorId');
  return buildBridgeRequest({ baseUrl, apiKey, method: 'GET', path: `/v1/monitors/${encodeURIComponent(id)}/deliveries` });
}

function buildWebsetListRequest({ baseUrl, apiKey }) {
  return buildBridgeRequest({ baseUrl, apiKey, method: 'GET', path: '/v1/websets' });
}

function buildWebsetCreateRequest({ baseUrl, apiKey, webset }) {
  const obj = parseJsonObjectInput(webset, 'webset');
  if (!obj) throw new Error('Webset configuration object is required');
  const payload = { ...obj };
  if (payload.name !== undefined) payload.name = String(payload.name).trim();
  if (payload.rows !== undefined) {
    const rows = parseJsonArrayInput(payload.rows, 'rows');
    if (!rows || rows.length === 0) throw new Error('Webset rows must be a non-empty array');
    payload.rows = rows;
  }
  if (payload.concurrency !== undefined) {
    const conc = parseOptionalInt(payload.concurrency, 'concurrency');
    if (conc === undefined) delete payload.concurrency;
    else payload.concurrency = conc;
  }
  if (payload.max_cost_credits !== undefined) {
    const cap = parseOptionalNumber(payload.max_cost_credits, 'max_cost_credits');
    if (cap === undefined) delete payload.max_cost_credits;
    else payload.max_cost_credits = cap;
  }
  return buildBridgeRequest({ baseUrl, apiKey, method: 'POST', path: '/v1/websets', body: payload });
}

function buildWebsetGetRequest({ baseUrl, apiKey, websetId }) {
  const id = validateBridgeId(websetId, 'websetId');
  return buildBridgeRequest({ baseUrl, apiKey, method: 'GET', path: `/v1/websets/${encodeURIComponent(id)}` });
}

function buildWebsetRowsRequest({ baseUrl, apiKey, websetId, offset, limit }) {
  const id = validateBridgeId(websetId, 'websetId');
  const off = parseOptionalInt(offset, 'offset');
  const lim = parseOptionalInt(limit, 'limit');
  const query = {};
  if (off !== undefined) query.offset = off;
  if (lim !== undefined) query.limit = lim;
  return buildBridgeRequest({
    baseUrl,
    apiKey,
    method: 'GET',
    path: `/v1/websets/${encodeURIComponent(id)}/rows`,
    query,
  });
}

function buildWebsetExportRequest({ baseUrl, apiKey, websetId, format = 'jsonl' }) {
  const id = validateBridgeId(websetId, 'websetId');
  const fmt = validateUrlSegment(format || 'jsonl', 'format');
  return buildBridgeRequest({
    baseUrl,
    apiKey,
    method: 'GET',
    path: `/v1/websets/${encodeURIComponent(id)}/export.${encodeURIComponent(fmt)}`,
  });
}

function buildWebsetActionRequest({ baseUrl, apiKey, websetId, action }) {
  const id = validateBridgeId(websetId, 'websetId');
  const act = validateUrlSegment(action, 'action');
  return buildBridgeRequest({
    baseUrl,
    apiKey,
    method: 'POST',
    path: `/v1/websets/${encodeURIComponent(id)}/${encodeURIComponent(act)}`,
  });
}

function buildWebsetDeleteRequest({ baseUrl, apiKey, websetId }) {
  const id = validateBridgeId(websetId, 'websetId');
  return buildBridgeRequest({ baseUrl, apiKey, method: 'DELETE', path: `/v1/websets/${encodeURIComponent(id)}` });
}

function buildAccountStatusRequest({ baseUrl, apiKey, tz, includeAnalytics } = {}) {
  const query = {};
  if (tz && String(tz).trim()) query.tz = String(tz).trim();
  if (includeAnalytics === true || includeAnalytics === 'true' || includeAnalytics === '1') {
    query.include_analytics = 'true';
  }
  return buildBridgeRequest({ baseUrl, apiKey, method: 'GET', path: '/v1/account/status', query });
}

function buildPricingCatalogRequest({ baseUrl, apiKey } = {}) {
  return buildBridgeRequest({ baseUrl, apiKey, method: 'GET', path: '/v1/pricing/catalog' });
}

function buildAutomationsListRequest({ baseUrl, apiKey } = {}) {
  return buildBridgeRequest({ baseUrl, apiKey, method: 'GET', path: '/v1/automations' });
}

function buildAutomationCreateRequest({ baseUrl, apiKey, automation }) {
  const payload = parseJsonObjectInput(automation, 'automation');
  if (!payload) throw new Error('Automation payload JSON object is required');
  return buildBridgeRequest({ baseUrl, apiKey, method: 'POST', path: '/v1/automations', body: payload });
}

function buildAutomationRunsRequest({ baseUrl, apiKey, automationId, limit } = {}) {
  const query = {};
  if (automationId && String(automationId).trim()) {
    query.automation_id = validateBridgeId(automationId, 'automationId');
  }
  const lim = parseOptionalInt(limit, 'limit');
  if (lim !== undefined) {
    query.limit = lim;
  }
  return buildBridgeRequest({ baseUrl, apiKey, method: 'GET', path: '/v1/automations/runs', query });
}

function buildImportSpecRequest({ baseUrl, apiKey, content, kind = 'auto' }) {
  const text = String(content || '').trim();
  if (!text) throw new Error('Spec content is required');
  const cleanKind = validateImportKind(kind);
  return buildBridgeRequest({
    baseUrl,
    apiKey,
    method: 'POST',
    path: '/v1/import',
    body: { content: text, kind: cleanKind },
  });
}

function buildCreateApiRequest({ baseUrl, apiKey, apiPayload }) {
  const payload = validateApiCreatePayload(apiPayload);
  return buildBridgeRequest({ baseUrl, apiKey, method: 'POST', path: '/v1/apis', body: payload });
}

function buildCatalogSearchRequest({ baseUrl, apiKey, query, category, datasourceType, limit } = {}) {
  const qs = {};
  if (query && String(query).trim()) qs.q = String(query).trim();
  if (category && String(category).trim()) qs.category = String(category).trim();
  if (datasourceType && String(datasourceType).trim()) {
    qs.datasource_type = assertNoControlChars(String(datasourceType).trim(), 'datasource_type');
  }
  const lim = parseOptionalInt(limit, 'limit');
  if (lim !== undefined) qs.limit = lim;
  return buildBridgeRequest({ baseUrl, apiKey, method: 'GET', path: '/v1/catalog/search', query: qs });
}

function buildCatalogDescribeRequest({ baseUrl, apiKey, vendor }) {
  const cleanVendor = validateVendor(vendor);
  return buildBridgeRequest({
    baseUrl,
    apiKey,
    method: 'GET',
    path: `/v1/catalog/${encodeURIComponent(cleanVendor)}`,
  });
}

function parseNdjson(rawText) {
  const text = String(rawText || '');
  const lines = text.split(/\r?\n/).map((line) => line.trim()).filter(Boolean);
  return lines.map((line, idx) => {
    try {
      return JSON.parse(line);
    } catch {
      throw new Error(`Invalid NDJSON at line ${idx + 1}`);
    }
  });
}

function getHeaderCaseInsensitive(headers, targetName) {
  if (!headers || typeof headers !== 'object') {
    return '';
  }
  const needle = targetName.toLowerCase();
  for (const [k, v] of Object.entries(headers)) {
    if (k.toLowerCase() === needle) {
      return Array.isArray(v) ? String(v[0] || '') : String(v || '');
    }
  }
  return '';
}

function signMonitorPayload(secret, timestamp, rawBody) {
  const secretBuf = Buffer.isBuffer(secret) ? secret : Buffer.from(String(secret || ''), 'utf8');
  const bodyBuf = Buffer.isBuffer(rawBody) ? rawBody : Buffer.from(String(rawBody || ''), 'utf8');
  const prefixBuf = Buffer.from(`${String(timestamp)}.`, 'utf8');
  const digest = crypto.createHmac('sha256', secretBuf).update(Buffer.concat([prefixBuf, bodyBuf])).digest('hex');
  return `sha256=${digest}`;
}

function verifyMonitorWebhook({
  secret,
  headers,
  rawBody,
  toleranceSeconds = 300,
  expectedEvent = WEBHOOK_EVENT,
  nowSeconds = Math.floor(Date.now() / 1000),
}) {
  const cleanSecret = String(secret || '');
  if (!cleanSecret) {
    return { valid: false, reason: 'Webhook secret is not configured' };
  }

  const event = getHeaderCaseInsensitive(headers, WEBHOOK_HEADERS.EVENT).trim();
  const deliveryId = getHeaderCaseInsensitive(headers, WEBHOOK_HEADERS.DELIVERY).trim();
  const timestampRaw = getHeaderCaseInsensitive(headers, WEBHOOK_HEADERS.TIMESTAMP).trim();
  const signature = getHeaderCaseInsensitive(headers, WEBHOOK_HEADERS.SIGNATURE).trim();

  if (expectedEvent && event && event !== expectedEvent) {
    return { valid: false, reason: `Unexpected event "${event}"; expected "${expectedEvent}"`, event, deliveryId };
  }
  if (!timestampRaw || !STRICT_INT_RE.test(timestampRaw)) {
    return { valid: false, reason: 'Missing or invalid X-ApiClay-Timestamp header', event, deliveryId };
  }
  const timestamp = Number.parseInt(timestampRaw, 10);
  if (!Number.isSafeInteger(timestamp)) {
    return { valid: false, reason: 'Out-of-range X-ApiClay-Timestamp header', event, deliveryId };
  }
  if (typeof toleranceSeconds === 'number' && toleranceSeconds > 0) {
    if (Math.abs(nowSeconds - timestamp) > toleranceSeconds) {
      return {
        valid: false,
        reason: `Webhook timestamp outside ${toleranceSeconds}s tolerance window`,
        event,
        deliveryId,
        timestamp,
      };
    }
  }
  if (!signature || !signature.startsWith('sha256=')) {
    return { valid: false, reason: 'Missing or malformed X-ApiClay-Signature-256 header', event, deliveryId, timestamp };
  }

  const bodyBuf = Buffer.isBuffer(rawBody)
    ? rawBody
    : Buffer.from(typeof rawBody === 'string' ? rawBody : JSON.stringify(rawBody || {}), 'utf8');
  const expected = signMonitorPayload(cleanSecret, timestampRaw, bodyBuf);
  const expectedBuf = Buffer.from(expected, 'utf8');
  const receivedBuf = Buffer.from(signature, 'utf8');

  if (expectedBuf.length !== receivedBuf.length || !crypto.timingSafeEqual(expectedBuf, receivedBuf)) {
    return { valid: false, reason: 'Webhook HMAC-SHA256 signature mismatch', event, deliveryId, timestamp };
  }

  return {
    valid: true,
    reason: '',
    event: event || WEBHOOK_EVENT,
    deliveryId,
    timestamp,
  };
}

function extractApiClayMetaHeaders(headersObj) {
  const meta = {};
  if (!headersObj) return meta;
  const entries = typeof headersObj.entries === 'function' ? headersObj.entries() : Object.entries(headersObj);
  for (const [k, v] of entries) {
    const lk = k.toLowerCase();
    if (lk.startsWith('x-apiclay-') || lk === 'x-request-id' || lk === 'content-type' || lk === 'retry-after') {
      meta[lk] = v;
    }
  }
  return meta;
}

async function executeApiClayRequest(reqSpec, fetchImpl = globalThis.fetch) {
  if (typeof fetchImpl !== 'function') {
    throw new Error('No fetch implementation available');
  }
  const resp = await fetchImpl(reqSpec.url, {
    method: reqSpec.method,
    headers: reqSpec.headers,
    body: reqSpec.body,
  });
  const metaHeaders = extractApiClayMetaHeaders(resp.headers);
  const contentType = String(metaHeaders['content-type'] || '').toLowerCase();
  const rawText = await resp.text();

  if (!resp.ok) {
    let message = `HTTP ${resp.status}`;
    try {
      const errJson = JSON.parse(rawText);
      if (errJson && typeof errJson === 'object') {
        const code = errJson.code || (errJson.error && errJson.error.code) || '';
        const detail = errJson.message || (errJson.error && errJson.error.message) || errJson.error || '';
        if (code || detail) {
          message = `HTTP ${resp.status}${code ? ` (${code})` : ''}: ${detail}`;
        }
      }
    } catch {
      if (rawText) {
        message = `HTTP ${resp.status}: ${rawText.slice(0, 300)}`;
      }
    }
    const err = new Error(message);
    err.status = resp.status;
    err.headers = metaHeaders;
    throw err;
  }

  let data;
  if (reqSpec.isBatch || contentType.includes('application/x-ndjson')) {
    data = { batched: true, results: parseNdjson(rawText) };
  } else if (contentType.includes('application/json') || contentType.includes('+json')) {
    data = rawText ? JSON.parse(rawText) : null;
  } else {
    data = rawText;
  }

  return {
    status: resp.status,
    contentType,
    headers: metaHeaders,
    data,
  };
}

module.exports = {
  DEFAULT_BASE_URL,
  MCP_PROTOCOL_VERSION,
  WEBHOOK_EVENT,
  WEBHOOK_HEADERS,
  VALID_METHODS,
  VALID_DATASOURCE_TYPES,
  VALID_EXTRACT_OUTPUT_MODES,
  VALID_HTML_OUTPUT_MODES,
  VALID_RENDER_MODES,
  VALID_WAIT_UNTIL_MODES,
  VALID_APICLAY_PROXY_TYPES,
  VALID_CLIENT_APP_PLATFORMS,
  VALID_IMPORT_KINDS,
  VALID_API_STATUSES,
  VALID_WEBSET_KINDS,
  VALID_WEBSET_EXPORTS,
  VALID_WEBSET_ACTIONS,
  VALID_DIFF_MODES,
  MCP_TOOL_NAMES,
  normalizeBaseUrl,
  validateApiKey,
  validateUrlSegment,
  validateVendor,
  validateClientAppVendor,
  validateAppId,
  validateBridgeId,
  validateClientAppRequestId,
  validateHttpMethod,
  parseOptionalInt,
  parseOptionalNumber,
  normalizeRoutePath,
  normalizeClientAppRoutes,
  normalizeWebOrigins,
  parseJsonObjectInput,
  parseJsonArrayInput,
  sanitizeCustomHeaders,
  normalizeProxyConfig,
  validateImportKind,
  validateApiCreatePayload,
  normalizeMonitorPayload,
  buildMcpRequest,
  unwrapMcpResult,
  buildGatewayRequest,
  buildExtractRequest,
  buildBridgeRequest,
  buildMonitorListRequest,
  buildMonitorGetRequest,
  buildMonitorCreateRequest,
  buildMonitorUpdateRequest,
  buildMonitorDeleteRequest,
  buildMonitorRunRequest,
  buildMonitorDeliveriesRequest,
  buildWebsetListRequest,
  buildWebsetCreateRequest,
  buildWebsetGetRequest,
  buildWebsetRowsRequest,
  buildWebsetExportRequest,
  buildWebsetActionRequest,
  buildWebsetDeleteRequest,
  buildAccountStatusRequest,
  buildPricingCatalogRequest,
  buildAutomationsListRequest,
  buildAutomationCreateRequest,
  buildAutomationRunsRequest,
  buildImportSpecRequest,
  buildCreateApiRequest,
  buildCatalogSearchRequest,
  buildCatalogDescribeRequest,
  parseNdjson,
  signMonitorPayload,
  verifyMonitorWebhook,
  executeApiClayRequest,
};
