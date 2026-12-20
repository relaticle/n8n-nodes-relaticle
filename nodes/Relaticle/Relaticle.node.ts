import {
	NodeConnectionTypes,
	NodeOperationError,
	type IDataObject,
	type IExecuteFunctions,
	type INodeExecutionData,
	type INodeType,
	type INodeTypeDescription,
} from 'n8n-workflow';
import { relaticleApiList, relaticleApiRequest, simplify, type ApiRecord } from './GenericFunctions';
import { RESOURCES, resourceDescriptions, resourceSelector, type ResourceKey } from './resources';

export class Relaticle implements INodeType {
	description: INodeTypeDescription = {
		displayName: 'Relaticle',
		name: 'relaticle',
		icon: { light: 'file:relaticle.svg', dark: 'file:relaticle.dark.svg' },
		group: ['transform'],
		version: 1,
		subtitle: '={{$parameter["operation"] + ": " + $parameter["resource"]}}',
		description: 'Create, read, update and delete companies, people, opportunities, tasks and notes in Relaticle',
		defaults: {
			name: 'Relaticle',
		},
		usableAsTool: true,
		inputs: [NodeConnectionTypes.Main],
		outputs: [NodeConnectionTypes.Main],
		credentials: [{ name: 'relaticleApi', required: true }],
		properties: [resourceSelector, ...resourceDescriptions],
	};

	async execute(this: IExecuteFunctions): Promise<INodeExecutionData[][]> {
		const items = this.getInputData();
		const returnData: INodeExecutionData[] = [];

		for (let i = 0; i < items.length; i++) {
			try {
				const resource = this.getNodeParameter('resource', i) as ResourceKey;
				const operation = this.getNodeParameter('operation', i) as string;
				const records = await runOperation.call(this, resource, operation, i);

				returnData.push(
					...records.map((json) => ({ json, pairedItem: { item: i } })),
				);
			} catch (error) {
				if (this.continueOnFail()) {
					returnData.push({ json: { error: (error as Error).message }, pairedItem: { item: i } });
					continue;
				}
				throw new NodeOperationError(this.getNode(), error as Error, { itemIndex: i });
			}
		}

		return [returnData];
	}
}

async function runOperation(
	this: IExecuteFunctions,
	resource: ResourceKey,
	operation: string,
	i: number,
): Promise<IDataObject[]> {
	const config = RESOURCES[resource];
	const recordPath = () =>
		`${config.path}/${encodeURIComponent(this.getNodeParameter('recordId', i) as string)}`;

	switch (operation) {
		case 'create': {
			const additionalFields = this.getNodeParameter('additionalFields', i) as IDataObject;
			const body = writeBody.call(this, resource, additionalFields, i);
			body[config.titleField] = this.getNodeParameter('title', i) as string;
			return [
				unwrap(
					await relaticleApiRequest.call(
						this,
						'POST',
						config.path,
						body,
						undefined,
						idempotencyHeaders(additionalFields),
					),
				),
			];
		}
		case 'upsert': {
			const additionalFields = this.getNodeParameter('additionalFields', i) as IDataObject;
			const body = writeBody.call(this, resource, additionalFields, i);
			body[config.titleField] = this.getNodeParameter('title', i) as string;
			body.match = {
				field: this.getNodeParameter('matchField', i) as string,
				value: this.getNodeParameter('matchValue', i) as string,
			};
			return [
				unwrap(
					await relaticleApiRequest.call(
						this,
						'POST',
						`${config.path}/upsert`,
						body,
						undefined,
						idempotencyHeaders(additionalFields),
					),
				),
			];
		}
		case 'get':
			return [unwrap(await relaticleApiRequest.call(this, 'GET', recordPath()))];
		case 'update': {
			const fields = this.getNodeParameter('updateFields', i) as IDataObject;
			const body = writeBody.call(this, resource, fields, i);
			if (typeof fields.title === 'string' && fields.title !== '') {
				body[config.titleField] = fields.title;
			}
			if (Object.keys(body).length === 0) {
				throw new NodeOperationError(this.getNode(), 'Add at least one field to update', { itemIndex: i });
			}
			return [unwrap(await relaticleApiRequest.call(this, 'PUT', recordPath(), body))];
		}
		case 'delete':
			await relaticleApiRequest.call(this, 'DELETE', recordPath());
			return [{ id: this.getNodeParameter('recordId', i) as string, deleted: true }];
		case 'getAll': {
			const returnAll = this.getNodeParameter('returnAll', i) as boolean;
			const limit = returnAll ? undefined : (this.getNodeParameter('limit', i) as number);
			const filters = this.getNodeParameter('filters', i) as IDataObject;
			const records = await relaticleApiList.call(this, config.path, listQuery(resource, filters), limit);
			return records.map(simplify);
		}
	}

	throw new NodeOperationError(this.getNode(), `Unsupported operation "${operation}"`, { itemIndex: i });
}

function writeBody(
	this: IExecuteFunctions,
	resource: ResourceKey,
	fields: IDataObject,
	i: number,
): IDataObject {
	const body: IDataObject = {};

	for (const link of RESOURCES[resource].links) {
		const value = fields[link.name];
		if (typeof value !== 'string' || value.trim() === '') {
			continue;
		}
		body[link.apiField] = link.list
			? value.split(',').map((id) => id.trim()).filter((id) => id !== '')
			: value.trim();
	}

	if (fields.customFields !== undefined) {
		const customAttributes = parseJson.call(this, fields.customFields, i);
		if (Object.keys(customAttributes).length > 0) {
			body.custom_attributes = customAttributes;
		}
	}

	return body;
}

function parseJson(this: IExecuteFunctions, value: unknown, i: number): IDataObject {
	if (typeof value === 'object' && value !== null && !Array.isArray(value)) {
		return value as IDataObject;
	}

	try {
		const parsed: unknown = JSON.parse(String(value));
		if (typeof parsed === 'object' && parsed !== null && !Array.isArray(parsed)) {
			return parsed as IDataObject;
		}
	} catch {
		// Reported below with the field name.
	}

	throw new NodeOperationError(this.getNode(), 'Custom Attributes (JSON) must be a JSON object', {
		itemIndex: i,
	});
}

function listQuery(resource: ResourceKey, filters: IDataObject): IDataObject {
	const qs: IDataObject = { sort: (filters.sort as string) || '-created_at' };
	const titleField = RESOURCES[resource].titleField;

	if (typeof filters.titleContains === 'string' && filters.titleContains !== '') {
		qs[`filter[${titleField}][$contains]`] = filters.titleContains;
	}
	if (typeof filters.createdAfter === 'string' && filters.createdAfter !== '') {
		qs['filter[created_at][$gte]'] = new Date(filters.createdAfter).toISOString();
	}
	if (typeof filters.updatedAfter === 'string' && filters.updatedAfter !== '') {
		qs['filter[updated_at][$gte]'] = new Date(filters.updatedAfter).toISOString();
	}

	return qs;
}

function idempotencyHeaders(fields: IDataObject): IDataObject | undefined {
	const value = fields.idempotencyKey;

	if (typeof value !== 'string' || value.trim() === '') {
		return undefined;
	}

	return { 'Idempotency-Key': value.trim() };
}

function unwrap(response: IDataObject): IDataObject {
	return simplify(response.data as unknown as ApiRecord);
}
