import type { INodeProperties, INodePropertyOptions } from 'n8n-workflow';

export type ResourceKey = 'company' | 'person' | 'opportunity' | 'task' | 'note';

interface LinkField {
	name: string;
	displayName: string;
	apiField: string;
	list: boolean;
	description: string;
}

interface ResourceConfig {
	label: string;
	plural: string;
	path: string;
	titleField: 'name' | 'title';
	upsertExample?: string;
	links: LinkField[];
}

const companyIds: LinkField = {
	name: 'companyIds',
	displayName: 'Company IDs',
	apiField: 'company_ids',
	list: true,
	description: 'Comma-separated IDs of the companies to link',
};

const personIds: LinkField = {
	name: 'personIds',
	displayName: 'Person IDs',
	apiField: 'people_ids',
	list: true,
	description: 'Comma-separated IDs of the people to link',
};

const opportunityIds: LinkField = {
	name: 'opportunityIds',
	displayName: 'Opportunity IDs',
	apiField: 'opportunity_ids',
	list: true,
	description: 'Comma-separated IDs of the opportunities to link',
};

export const RESOURCES: Record<ResourceKey, ResourceConfig> = {
	company: {
		label: 'Company',
		plural: 'companies',
		path: '/companies',
		titleField: 'name',
		upsertExample: 'domains',
		links: [
			{
				name: 'accountOwnerId',
				displayName: 'Account Owner ID',
				apiField: 'account_owner_id',
				list: false,
				description: 'ID of the workspace member who owns the company',
			},
		],
	},
	person: {
		label: 'Person',
		plural: 'people',
		path: '/people',
		titleField: 'name',
		upsertExample: 'emails',
		links: [
			{
				name: 'companyId',
				displayName: 'Company ID',
				apiField: 'company_id',
				list: false,
				description: 'ID of the company the person works at',
			},
		],
	},
	opportunity: {
		label: 'Opportunity',
		plural: 'opportunities',
		path: '/opportunities',
		titleField: 'name',
		links: [
			{
				name: 'companyId',
				displayName: 'Company ID',
				apiField: 'company_id',
				list: false,
				description: 'ID of the company the opportunity belongs to',
			},
			{
				name: 'contactId',
				displayName: 'Point of Contact ID',
				apiField: 'contact_id',
				list: false,
				description: 'ID of the person who is the point of contact',
			},
		],
	},
	task: {
		label: 'Task',
		plural: 'tasks',
		path: '/tasks',
		titleField: 'title',
		links: [
			companyIds,
			personIds,
			opportunityIds,
			{
				name: 'assigneeIds',
				displayName: 'Assignee IDs',
				apiField: 'assignee_ids',
				list: true,
				description: 'Comma-separated IDs of the workspace members to assign',
			},
		],
	},
	note: {
		label: 'Note',
		plural: 'notes',
		path: '/notes',
		titleField: 'title',
		links: [companyIds, personIds, opportunityIds],
	},
};

export const RESOURCE_KEYS = Object.keys(RESOURCES) as ResourceKey[];

const titleLabel = (key: ResourceKey): string =>
	RESOURCES[key].titleField === 'name' ? 'Name' : 'Title';

function operations(key: ResourceKey): INodePropertyOptions[] {
	const { label, plural } = RESOURCES[key];
	const lower = label.toLowerCase();
	const article = /^[aeiou]/.test(lower) ? 'an' : 'a';

	const options: INodePropertyOptions[] = [
		{
			name: 'Create',
			value: 'create',
			description: `Create ${article} ${lower}`,
			action: `Create ${article} ${lower}`,
		},
		{
			name: 'Delete',
			value: 'delete',
			description: `Delete ${article} ${lower}`,
			action: `Delete ${article} ${lower}`,
		},
		{
			name: 'Get',
			value: 'get',
			description: `Get ${article} ${lower} by ID`,
			action: `Get ${article} ${lower}`,
		},
		{
			name: 'Get Many',
			value: 'getAll',
			description: `Get many ${plural}`,
			action: `Get many ${plural}`,
		},
		{
			name: 'Update',
			value: 'update',
			description: `Update ${article} ${lower}`,
			action: `Update ${article} ${lower}`,
		},
	];

	if (RESOURCES[key].upsertExample !== undefined) {
		options.splice(1, 0, {
			name: 'Create or Update',
			value: 'upsert',
			description: 'Create a new record, or update the current one if it already exists (upsert)',
			action: `Create or update ${article} ${lower}`,
		});
	}

	return options;
}

function writeFields(key: ResourceKey): INodeProperties[] {
	return [
		...RESOURCES[key].links.map(
			(link): INodeProperties => ({
				displayName: link.displayName,
				name: link.name,
				type: 'string',
				default: '',
				description: link.description,
			}),
		),
		{
			displayName: 'Custom Attributes (JSON)',
			name: 'customFields',
			type: 'json',
			default: '{}',
			description:
				'Custom attribute values keyed by attribute code, such as {"industry": "Software"}. The API reference at relaticle.com/developers/rest-api lists the format of each attribute type.',
		},
	];
}

function resourceProperties(key: ResourceKey): INodeProperties[] {
	const show = { resource: [key] };
	const { label, plural, upsertExample } = RESOURCES[key];
	const lower = label.toLowerCase();

	const properties: INodeProperties[] = [
		{
			displayName: 'Operation',
			name: 'operation',
			type: 'options',
			noDataExpression: true,
			displayOptions: { show },
			options: operations(key),
			default: 'create',
		},
		{
			displayName: `${label} ID`,
			name: 'recordId',
			type: 'string',
			required: true,
			default: '',
			displayOptions: { show: { ...show, operation: ['get', 'update', 'delete'] } },
			description: `ID of the ${lower}`,
		},
		{
			displayName: titleLabel(key),
			name: 'title',
			type: 'string',
			required: true,
			default: '',
			displayOptions: { show: { ...show, operation: ['create', 'upsert'] } },
			description: `${titleLabel(key)} of the ${lower}`,
		},
	];

	if (upsertExample !== undefined) {
		properties.push(
			{
				displayName: 'Match Attribute Code',
				name: 'matchField',
				type: 'string',
				required: true,
				default: upsertExample,
				displayOptions: { show: { ...show, operation: ['upsert'] } },
				description: `Code of a custom attribute marked unique, such as ${upsertExample}`,
			},
			{
				displayName: 'Match Value',
				name: 'matchValue',
				type: 'string',
				required: true,
				default: '',
				displayOptions: { show: { ...show, operation: ['upsert'] } },
				description:
					'Value that identifies the existing record. Matched case-insensitively, also inside multi-value attributes.',
			},
		);
	}

	properties.push(
		{
			displayName: 'Additional Fields',
			name: 'additionalFields',
			type: 'collection',
			placeholder: 'Add Field',
			default: {},
			displayOptions: { show: { ...show, operation: ['create', 'upsert'] } },
			options: (
				[
					...writeFields(key),
					{
						displayName: 'Idempotency Key',
						name: 'idempotencyKey',
						type: 'string',
						default: '',
						description:
							'Optional key sent as the Idempotency-Key header so retried requests replay the original response instead of creating duplicates',
					},
				] satisfies INodeProperties[]
			).sort((a, b) => a.displayName.localeCompare(b.displayName)),
		},
		{
			displayName: 'Update Fields',
			name: 'updateFields',
			type: 'collection',
			placeholder: 'Add Field',
			default: {},
			displayOptions: { show: { ...show, operation: ['update'] } },
			options: [
				{
					displayName: titleLabel(key),
					name: 'title',
					type: 'string',
					default: '',
					description: `New ${titleLabel(key).toLowerCase()} of the ${lower}`,
				},
				...writeFields(key),
			],
		},
		{
			displayName: 'Return All',
			name: 'returnAll',
			type: 'boolean',
			default: false,
			displayOptions: { show: { ...show, operation: ['getAll'] } },
			description: 'Whether to return all results or only up to a given limit',
		},
		{
			displayName: 'Limit',
			name: 'limit',
			type: 'number',
			typeOptions: { minValue: 1 },
			default: 50,
			displayOptions: { show: { ...show, operation: ['getAll'], returnAll: [false] } },
			description: 'Max number of results to return',
		},
		{
			displayName: 'Filters',
			name: 'filters',
			type: 'collection',
			placeholder: 'Add Filter',
			default: {},
			displayOptions: { show: { ...show, operation: ['getAll'] } },
			options: [
				{
					displayName: 'Created After',
					name: 'createdAfter',
					type: 'dateTime',
					default: '',
					description: `Only ${plural} created at or after this time`,
				},
				{
					displayName: `${titleLabel(key)} Contains`,
					name: 'titleContains',
					type: 'string',
					default: '',
					description: `Only ${plural} whose ${titleLabel(key).toLowerCase()} contains this text`,
				},
				{
					displayName: 'Sort',
					name: 'sort',
					type: 'options',
					default: '-created_at',
					options: [
						{ name: 'Newest First', value: '-created_at' },
						{ name: 'Oldest First', value: 'created_at' },
						{ name: 'Recently Updated First', value: '-updated_at' },
						{ name: `${titleLabel(key)} A to Z`, value: RESOURCES[key].titleField },
					],
				},
				{
					displayName: 'Updated After',
					name: 'updatedAfter',
					type: 'dateTime',
					default: '',
					description: `Only ${plural} updated at or after this time`,
				},
			],
		},
	);

	return properties;
}

export const resourceSelector: INodeProperties = {
	displayName: 'Resource',
	name: 'resource',
	type: 'options',
	noDataExpression: true,
	options: RESOURCE_KEYS.map((key) => ({ name: RESOURCES[key].label, value: key })),
	default: 'company',
};

export const resourceDescriptions: INodeProperties[] = RESOURCE_KEYS.flatMap(resourceProperties);
