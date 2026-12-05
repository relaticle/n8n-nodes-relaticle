import type {
	IAuthenticateGeneric,
	Icon,
	ICredentialTestRequest,
	ICredentialType,
	INodeProperties,
} from 'n8n-workflow';

export class RelaticleApi implements ICredentialType {
	name = 'relaticleApi';

	displayName = 'Relaticle API';

	icon: Icon = {
		light: 'file:../nodes/Relaticle/relaticle.svg',
		dark: 'file:../nodes/Relaticle/relaticle.dark.svg',
	};

	documentationUrl = 'https://github.com/relaticle/n8n-nodes-relaticle?tab=readme-ov-file#credentials';

	properties: INodeProperties[] = [
		{
			displayName: 'Access Token',
			name: 'accessToken',
			type: 'string',
			typeOptions: { password: true },
			required: true,
			default: '',
			description:
				'Create one in Relaticle under Settings, Access Tokens. Give it the abilities the workflow needs: read, create, update or delete.',
		},
		{
			displayName: 'API URL',
			name: 'baseUrl',
			type: 'string',
			required: true,
			default: 'https://api.relaticle.com',
			description:
				'Keep the default for Relaticle Cloud. For a self-hosted install, enter your app URL followed by /api, such as https://crm.example.com/api.',
		},
	];

	authenticate: IAuthenticateGeneric = {
		type: 'generic',
		properties: {
			headers: {
				Authorization: '=Bearer {{$credentials.accessToken}}',
			},
		},
	};

	test: ICredentialTestRequest = {
		request: {
			baseURL: '={{$credentials.baseUrl}}',
			url: '/v1/user',
			headers: { Accept: 'application/json' },
		},
	};
}
