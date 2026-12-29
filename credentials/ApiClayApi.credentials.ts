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
      description: 'Your buyer API key from https://apiclay.com/dashboard/keys (sent as Authorization: Bearer).',
    },
    {
      displayName: 'Gateway Base URL',
      name: 'baseUrl',
      type: 'string',
      default: 'https://api.apiclay.com',
      required: true,
      description: 'ApiClay execution gateway origin. Leave as https://api.apiclay.com unless using a dedicated deployment.',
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
