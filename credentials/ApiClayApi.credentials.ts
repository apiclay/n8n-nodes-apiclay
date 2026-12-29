import type {
  IAuthenticateGeneric,
  ICredentialTestRequest,
  ICredentialType,
  INodeProperties,
} from 'n8n-workflow';

export class ApiClayApi implements ICredentialType {
  name = 'apiClayApi';

  displayName = 'ApiClay API';

  documentationUrl = 'https://apiclay.com/dashboard/keys';

  properties: INodeProperties[] = [
    {
      displayName: 'API Key',
      name: 'apiKey',
      type: 'string',
      typeOptions: { password: true },
      default: '',
      required: true,
      placeholder: 'apiclay_...',
      description: 'Your buyer API key from https://apiclay.com/dashboard/keys.',
    },
    {
      displayName: 'Gateway Base URL',
      name: 'baseUrl',
      type: 'string',
      default: 'https://api.apiclay.com',
      required: false,
      description: 'Leave as https://api.apiclay.com unless using a dedicated deployment.',
    },
    {
      displayName: 'Own Proxy Host and Port',
      name: 'proxyHostname',
      type: 'string',
      default: '',
      required: false,
      placeholder: 'proxy.example.com:8080',
      description: 'Optional. Host and port of your own proxy (without http://) when enabling "Use My Own Proxy" in a step.',
    },
    {
      displayName: 'Own Proxy Username',
      name: 'proxyUsername',
      type: 'string',
      default: '',
      required: false,
      description: 'Optional username for your own proxy.',
    },
    {
      displayName: 'Own Proxy Password',
      name: 'proxyPassword',
      type: 'string',
      typeOptions: { password: true },
      default: '',
      required: false,
      description: 'Optional password for your own proxy. Stored encrypted by n8n and only sent to the matching proxy host.',
    },
  ];

  authenticate: IAuthenticateGeneric = {
    type: 'generic',
    properties: {
      headers: {
        Authorization: '=Bearer {{$credentials.apiKey}}',
      },
    },
  };

  test: ICredentialTestRequest = {
    request: {
      baseURL: '={{$credentials.baseUrl}}',
      url: '/v1/mcp',
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Accept: 'application/json',
        'MCP-Protocol-Version': '2025-06-18',
      },
      body: {
        jsonrpc: '2.0',
        id: 1,
        method: 'ping',
      },
    },
  };
}
