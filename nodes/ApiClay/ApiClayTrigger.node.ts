import type {
  IDataObject,
  IHookFunctions,
  INodeType,
  INodeTypeDescription,
  IWebhookFunctions,
  IWebhookResponseData,
} from 'n8n-workflow';

// eslint-disable-next-line @typescript-eslint/no-var-requires
const core = require('../../lib/apiclay-core');

export class ApiClayTrigger implements INodeType {
  description: INodeTypeDescription = {
    displayName: 'ApiClay Monitor Trigger',
    name: 'apiClayTrigger',
    icon: 'file:apiclay.svg',
    group: ['trigger'],
    version: 1,
    description:
      'Starts a workflow when an ApiClay Scheduled Monitor fires a signed monitor.changed webhook (supports auto-registration via /v1/monitors)',
    defaults: {
      name: 'ApiClay Monitor Trigger',
    },
    inputs: [],
    outputs: ['main'],
    credentials: [
      {
        name: 'apiClayApi',
        required: false,
      },
    ],
    webhooks: [
      {
        name: 'default',
        httpMethod: 'POST',
        responseMode: 'onReceived',
        path: 'apiclay-monitor',
      },
    ],
    properties: [
      {
        displayName: 'Auto-Manage Monitor via /v1/monitors',
        name: 'autoManageMonitor',
        type: 'boolean',
        default: true,
        description:
          'When enabled, n8n automatically creates the ApiClay Scheduled Monitor via POST /v1/monitors on activation and deletes it via DELETE /v1/monitors/<id> on deactivation.',
      },
      {
        displayName: 'Monitor Name',
        name: 'monitorName',
        type: 'string',
        required: true,
        default: 'n8n ApiClay Monitor',
        displayOptions: { show: { autoManageMonitor: [true] } },
      },
      {
        displayName: 'Target Vendor Username',
        name: 'targetVendor',
        type: 'string',
        required: true,
        default: '',
        placeholder: 'acme-data',
        displayOptions: { show: { autoManageMonitor: [true] } },
      },
      {
        displayName: 'Target Route Path',
        name: 'targetPath',
        type: 'string',
        required: true,
        default: '',
        placeholder: 'pricing',
        displayOptions: { show: { autoManageMonitor: [true] } },
      },
      {
        displayName: 'Target HTTP Method',
        name: 'targetMethod',
        type: 'options',
        options: [
          { name: 'GET', value: 'GET' },
          { name: 'POST', value: 'POST' },
        ],
        default: 'GET',
        displayOptions: { show: { autoManageMonitor: [true] } },
      },
      {
        displayName: 'Target Query Parameters (JSON)',
        name: 'targetQuery',
        type: 'json',
        default: '{}',
        displayOptions: { show: { autoManageMonitor: [true] } },
      },
      {
        displayName: 'Check Interval (Seconds)',
        name: 'intervalSeconds',
        type: 'number',
        default: 3600,
        description: 'How often ApiClay polls the route in seconds.',
        displayOptions: { show: { autoManageMonitor: [true] } },
      },
      {
        displayName: 'Diff Mode',
        name: 'diffMode',
        type: 'options',
        options: [
          { name: 'Full Response (sha256)', value: 'sha256' },
          { name: 'JSONPath Subset (jsonpath)', value: 'jsonpath' },
        ],
        default: 'sha256',
        displayOptions: { show: { autoManageMonitor: [true] } },
      },
      {
        displayName: 'JSONPath Expressions (Comma-Separated)',
        name: 'diffPaths',
        type: 'string',
        default: '',
        placeholder: 'data.items[0].price, data.status',
        displayOptions: { show: { autoManageMonitor: [true], diffMode: ['jsonpath'] } },
      },
      {
        displayName: 'Webhook Secret',
        name: 'webhookSecret',
        type: 'string',
        typeOptions: { password: true },
        required: true,
        default: '',
        description:
          'Signing secret (8-256 characters) registered with ApiClay Scheduled Monitors and verified against X-ApiClay-Signature-256.',
      },
      {
        displayName: 'Timestamp Tolerance (Seconds)',
        name: 'toleranceSeconds',
        type: 'number',
        typeOptions: { minValue: 0, maxValue: 3600 },
        default: 300,
        description: 'Reject webhooks whose X-ApiClay-Timestamp differs from current time by more than this many seconds (0 disables replay check).',
      },
      {
        displayName: 'Expected Event',
        name: 'expectedEvent',
        type: 'string',
        default: 'monitor.changed',
        description: 'Only accept deliveries matching this X-ApiClay-Event header value.',
      },
    ],
  };

  webhookMethods = {
    default: {
      async checkExists(this: IHookFunctions): Promise<boolean> {
        const autoManage = this.getNodeParameter('autoManageMonitor', true) as boolean;
        if (!autoManage) return true;
        const staticData = this.getWorkflowStaticData('node');
        const webhookUrl = this.getNodeWebhookUrl('default') as string;
        const credentials = await this.getCredentials('apiClayApi');
        const apiKey = String(credentials.apiKey || '');
        const baseUrl = String(credentials.baseUrl || core.DEFAULT_BASE_URL);

        const res = await core.executeApiClayRequest(core.buildMonitorListRequest({ baseUrl, apiKey }));
        const monitors = Array.isArray(res.data && res.data.monitors) ? res.data.monitors : [];
        const existing = monitors.find(
          (m: Record<string, unknown>) =>
            (staticData.monitorId && m.monitor_id === staticData.monitorId) ||
            (m.webhook && (m.webhook as Record<string, unknown>).url === webhookUrl),
        );
        if (existing && existing.monitor_id) {
          staticData.monitorId = existing.monitor_id;
          return true;
        }
        delete staticData.monitorId;
        return false;
      },

      async create(this: IHookFunctions): Promise<boolean> {
        const autoManage = this.getNodeParameter('autoManageMonitor', true) as boolean;
        if (!autoManage) return true;
        const staticData = this.getWorkflowStaticData('node');
        const webhookUrl = this.getNodeWebhookUrl('default') as string;
        const credentials = await this.getCredentials('apiClayApi');
        const apiKey = String(credentials.apiKey || '');
        const baseUrl = String(credentials.baseUrl || core.DEFAULT_BASE_URL);

        const diffMode = this.getNodeParameter('diffMode', 'sha256') as string;
        const diff: Record<string, unknown> = { mode: diffMode };
        if (diffMode === 'jsonpath') {
          const rawPaths = String(this.getNodeParameter('diffPaths', '') || '');
          diff.paths = rawPaths.split(',').map((s) => s.trim()).filter(Boolean);
        }

        const monitor = {
          name: this.getNodeParameter('monitorName', 'n8n ApiClay Monitor') as string,
          target: {
            vendor: this.getNodeParameter('targetVendor', '') as string,
            path: this.getNodeParameter('targetPath', '') as string,
            method: this.getNodeParameter('targetMethod', 'GET') as string,
            query: core.parseJsonObjectInput(this.getNodeParameter('targetQuery', '{}'), 'targetQuery'),
          },
          schedule: {
            interval_seconds: this.getNodeParameter('intervalSeconds', 3600) as number,
          },
          diff,
          webhook: {
            url: webhookUrl,
            secret: this.getNodeParameter('webhookSecret', '') as string,
          },
          active: true,
        };

        const req = core.buildMonitorCreateRequest({ baseUrl, apiKey, monitor });
        const res = await core.executeApiClayRequest(req);
        const monitorId = res.data && (res.data.monitor_id || (res.data.monitor && res.data.monitor.monitor_id));
        if (!monitorId) {
          return false;
        }
        staticData.monitorId = monitorId;
        return true;
      },

      async delete(this: IHookFunctions): Promise<boolean> {
        const autoManage = this.getNodeParameter('autoManageMonitor', true) as boolean;
        if (!autoManage) return true;
        const staticData = this.getWorkflowStaticData('node');
        const monitorId = staticData.monitorId ? String(staticData.monitorId) : '';
        if (!monitorId) return true;
        const credentials = await this.getCredentials('apiClayApi');
        const apiKey = String(credentials.apiKey || '');
        const baseUrl = String(credentials.baseUrl || core.DEFAULT_BASE_URL);

        try {
          const req = core.buildMonitorDeleteRequest({ baseUrl, apiKey, monitorId });
          await core.executeApiClayRequest(req);
        } catch (err) {
          if (!err || (err as { status?: number }).status !== 404) {
            throw err;
          }
        }
        delete staticData.monitorId;
        return true;
      },
    },
  };

  async webhook(this: IWebhookFunctions): Promise<IWebhookResponseData> {
    const req = this.getRequestObject() as {
      headers: Record<string, string | string[] | undefined>;
      rawBody?: Buffer | string;
      body?: unknown;
    };
    const res = this.getResponseObject();

    const webhookSecret = this.getNodeParameter('webhookSecret', '') as string;
    const toleranceSeconds = this.getNodeParameter('toleranceSeconds', 300) as number;
    const expectedEvent = this.getNodeParameter('expectedEvent', 'monitor.changed') as string;

    const rawBody =
      req.rawBody !== undefined
        ? req.rawBody
        : typeof req.body === 'string' || Buffer.isBuffer(req.body)
          ? req.body
          : JSON.stringify(req.body ?? {});

    const verification = core.verifyMonitorWebhook({
      secret: webhookSecret,
      headers: req.headers,
      rawBody,
      toleranceSeconds,
      expectedEvent,
    });

    if (!verification.valid) {
      res.status(401).json({
        error: 'INVALID_SIGNATURE',
        message: verification.reason,
      });
      return { noWebhookResponse: true };
    }

    let payload: IDataObject;
    if (req.body && typeof req.body === 'object' && !Buffer.isBuffer(req.body)) {
      payload = req.body as IDataObject;
    } else {
      try {
        payload = JSON.parse(Buffer.isBuffer(rawBody) ? rawBody.toString('utf8') : String(rawBody)) as IDataObject;
      } catch {
        res.status(400).json({ error: 'INVALID_JSON', message: 'Webhook body is not valid JSON' });
        return { noWebhookResponse: true };
      }
    }

    return {
      workflowData: [
        this.helpers.returnJsonArray([
          {
            ...payload,
            _apiclay: {
              verified: true,
              event: verification.event,
              deliveryId: verification.deliveryId,
              timestamp: verification.timestamp,
            },
          },
        ]),
      ],
    };
  }
}
