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

const DEFAULT_TOLERANCE_SECONDS = 300;
const EXPECTED_WEBHOOK_EVENT = 'monitor.changed';

export class ApiClayTrigger implements INodeType {
  description: INodeTypeDescription = {
    displayName: 'ApiClay Monitor Trigger',
    name: 'apiClayTrigger',
    icon: 'file:apiclay.svg',
    group: ['trigger'],
    version: 1,
    description:
      'Starts a workflow when an API or web page watched by a scheduled monitor changes.',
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
        displayName: 'Auto-Manage Monitor',
        name: 'autoManageMonitor',
        type: 'boolean',
        default: true,
        description:
          'When enabled, n8n creates the scheduled monitor on workflow activation with an auto-generated signing secret and deletes it on deactivation.',
      },
      {
        displayName: 'Monitor Name',
        name: 'monitorName',
        type: 'string',
        required: true,
        default: 'n8n Monitor',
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
        displayName: 'Target Query Parameters',
        name: 'targetQueryUi',
        type: 'fixedCollection',
        typeOptions: { multipleValues: true },
        placeholder: 'Add Parameter',
        default: {},
        description: 'Optional query parameters sent when the monitor polls the route.',
        displayOptions: { show: { autoManageMonitor: [true] } },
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
        displayName: 'Target Request Body (JSON)',
        name: 'targetBody',
        type: 'json',
        default: '{}',
        description: 'Optional JSON body sent when Target HTTP Method is POST.',
        displayOptions: { show: { autoManageMonitor: [true], targetMethod: ['POST'] } },
      },
      {
        displayName: 'Target Custom Headers',
        name: 'targetHeadersUi',
        type: 'fixedCollection',
        typeOptions: { multipleValues: true },
        placeholder: 'Add Header',
        default: {},
        description: 'Optional public headers declared by the target route.',
        displayOptions: { show: { autoManageMonitor: [true] } },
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
        displayName: 'Check Interval (Seconds)',
        name: 'intervalSeconds',
        type: 'number',
        default: 3600,
        description: 'How often the route is checked, in seconds.',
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
        displayName: 'JSONPath Expressions',
        name: 'diffPaths',
        type: 'string',
        typeOptions: { rows: 3 },
        default: '',
        placeholder: 'data.items[0].price\ndata.status',
        description: 'One JSONPath expression per line to watch for changes.',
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
          'Only needed when Auto-Manage Monitor is turned off. Enter the signing secret from your ApiClay dashboard monitor.',
        displayOptions: { show: { autoManageMonitor: [false] } },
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
        const storedMonitorId = staticData.monitorId ? String(staticData.monitorId) : '';
        const exact = storedMonitorId
          ? monitors.find((m: Record<string, unknown>) => m && String(m.monitor_id || '') === storedMonitorId)
          : undefined;
        const sameUrl = monitors.filter(
          (m: Record<string, unknown>) =>
            m && m.webhook && (m.webhook as Record<string, unknown>).url === webhookUrl,
        );

        const deleteMonitorSafe = async (id: string): Promise<void> => {
          try {
            await core.executeApiClayRequest(
              core.buildMonitorDeleteRequest({ baseUrl, apiKey, monitorId: id }),
            );
          } catch (err) {
            if (!err || (err as { status?: number }).status !== 404) {
              throw err;
            }
          }
        };

        if (exact && exact.monitor_id && staticData.webhookSecret) {
          const keepId = String(exact.monitor_id);
          // Delete any duplicate monitors pointing at the same webhookUrl so only the verified monitor fires
          for (const dup of sameUrl) {
            const dupId = dup && dup.monitor_id ? String(dup.monitor_id) : '';
            if (dupId && dupId !== keepId) {
              await deleteMonitorSafe(dupId);
            }
          }
          staticData.monitorId = keepId;
          return true;
        }

        // No exact stored monitor+secret match: delete all orphaned monitors for this webhookUrl before recreating
        const orphanIds = new Set<string>();
        for (const m of sameUrl) {
          if (m && m.monitor_id) orphanIds.add(String(m.monitor_id));
        }
        if (exact && exact.monitor_id) {
          orphanIds.add(String(exact.monitor_id));
        }
        for (const orphanId of orphanIds) {
          await deleteMonitorSafe(orphanId);
        }
        delete staticData.monitorId;
        delete staticData.webhookSecret;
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

        const generatedSecret = core.generateWebhookSecret();
        const method = this.getNodeParameter('targetMethod', 'GET') as string;
        const diffMode = this.getNodeParameter('diffMode', 'sha256') as string;
        const diff: Record<string, unknown> = { mode: diffMode };
        if (diffMode === 'jsonpath') {
          const paths = core.parseEntries(this.getNodeParameter('diffPaths', ''), 'JSONPath Expressions');
          if (paths) diff.paths = paths;
        }

        const queryUi = this.getNodeParameter('targetQueryUi', {}) as IDataObject;
        const headersUi = this.getNodeParameter('targetHeadersUi', {}) as IDataObject;
        const target: Record<string, unknown> = {
          vendor: this.getNodeParameter('targetVendor', '') as string,
          path: this.getNodeParameter('targetPath', '') as string,
          method,
        };
        const parsedQuery = core.parsePairs(queryUi, 'Target Query Parameters');
        if (parsedQuery) target.query = parsedQuery;
        const parsedHeaders = core.parsePairs(headersUi, 'Target Custom Headers');
        if (parsedHeaders) target.headers = parsedHeaders;
        if (method !== 'GET') {
          const parsedBody = core.parseRequestBody(
            method,
            this.getNodeParameter('targetBody', '{}'),
            'Target Request Body (JSON)',
          );
          if (parsedBody && Object.keys(parsedBody).length > 0) target.body = parsedBody;
        }

        const monitor = {
          name: this.getNodeParameter('monitorName', 'n8n Monitor') as string,
          target,
          schedule: {
            interval_seconds: this.getNodeParameter('intervalSeconds', 3600) as number,
          },
          diff,
          webhook: {
            url: webhookUrl,
            secret: generatedSecret,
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
        staticData.webhookSecret = generatedSecret;
        return true;
      },

      async delete(this: IHookFunctions): Promise<boolean> {
        const autoManage = this.getNodeParameter('autoManageMonitor', true) as boolean;
        if (!autoManage) return true;
        const staticData = this.getWorkflowStaticData('node');
        const monitorId = staticData.monitorId ? String(staticData.monitorId) : '';
        delete staticData.webhookSecret;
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

    const autoManage = this.getNodeParameter('autoManageMonitor', true) as boolean;
    const staticData = this.getWorkflowStaticData('node');
    const webhookSecret = autoManage
      ? String(staticData.webhookSecret || '')
      : String(this.getNodeParameter('webhookSecret', '') || '');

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
      toleranceSeconds: DEFAULT_TOLERANCE_SECONDS,
      expectedEvent: EXPECTED_WEBHOOK_EVENT,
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

    const normalized = core.withIsoDates(payload) as IDataObject;
    return {
      workflowData: [
        this.helpers.returnJsonArray([
          {
            ...normalized,
            _apiclay: {
              verified: true,
              event: verification.event,
              deliveryId: verification.deliveryId,
              timestamp: core.isoTime(verification.timestamp),
            },
          },
        ]),
      ],
    };
  }
}
