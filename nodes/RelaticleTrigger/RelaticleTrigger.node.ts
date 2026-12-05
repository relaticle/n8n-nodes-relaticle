import {
	NodeConnectionTypes,
	type IDataObject,
	type INodeExecutionData,
	type INodeType,
	type INodeTypeDescription,
	type IPollFunctions,
} from 'n8n-workflow';
import { relaticleApiList, simplify, type ApiRecord } from '../Relaticle/GenericFunctions';
import { RESOURCES, RESOURCE_KEYS, type ResourceKey } from '../Relaticle/resources';

interface PollState {
	since?: string;
	seen?: string[];
}

export class RelaticleTrigger implements INodeType {
	description: INodeTypeDescription = {
		displayName: 'Relaticle Trigger',
		name: 'relaticleTrigger',
		icon: { light: 'file:relaticle.svg', dark: 'file:relaticle.dark.svg' },
		group: ['trigger'],
		version: 1,
		subtitle: '={{$parameter["event"] + ": " + $parameter["resource"]}}',
		description: 'Starts the workflow when a record is created or updated in Relaticle',
		defaults: {
			name: 'Relaticle Trigger',
		},
		polling: true,
		inputs: [],
		outputs: [NodeConnectionTypes.Main],
		credentials: [{ name: 'relaticleApi', required: true }],
		properties: [
			{
				displayName: 'Resource',
				name: 'resource',
				type: 'options',
				noDataExpression: true,
				options: RESOURCE_KEYS.map((key) => ({ name: RESOURCES[key].label, value: key })),
				default: 'company',
			},
			{
				displayName: 'Event',
				name: 'event',
				type: 'options',
				noDataExpression: true,
				options: [
					{
						name: 'Record Created',
						value: 'created',
						description: 'Triggers when a record is created',
					},
					{
						name: 'Record Created or Updated',
						value: 'updated',
						description: 'Triggers when a record is created or any of its fields changes',
					},
				],
				default: 'created',
			},
		],
	};

	async poll(this: IPollFunctions): Promise<INodeExecutionData[][] | null> {
		const resource = this.getNodeParameter('resource') as ResourceKey;
		const event = this.getNodeParameter('event') as string;
		const column = event === 'created' ? 'created_at' : 'updated_at';
		const path = RESOURCES[resource].path;
		const state = this.getWorkflowStaticData('node') as PollState;

		if (this.getMode() === 'manual') {
			const latest = await relaticleApiList.call(this, path, { sort: `-${column}` }, 1);
			return latest.length > 0 ? [this.helpers.returnJsonArray(latest.map(simplify))] : null;
		}

		if (state.since === undefined) {
			const latest = await relaticleApiList.call(this, path, { sort: `-${column}` }, 1);
			state.since = latest.length > 0 ? stamp(latest[0], column) : new Date(0).toISOString();
			state.seen = latest.map((record) => key(record, column));
			return null;
		}

		const records = await relaticleApiList.call(this, path, {
			sort: column,
			[`filter[${column}][$gte]`]: state.since,
		});
		const seen = new Set(state.seen ?? []);
		const fresh = records.filter((record) => !seen.has(key(record, column)));

		if (fresh.length === 0) {
			return null;
		}

		const newest = fresh.reduce((max, record) => (stamp(record, column) > max ? stamp(record, column) : max), state.since);
		const boundary = records.filter((record) => stamp(record, column) === newest).map((record) => key(record, column));

		state.seen = newest === state.since ? Array.from(new Set([...seen, ...boundary])) : boundary;
		state.since = newest;

		return [this.helpers.returnJsonArray(fresh.map(simplify) as IDataObject[])];
	}
}

function stamp(record: ApiRecord, column: string): string {
	return new Date(String(record.attributes[column])).toISOString();
}

function key(record: ApiRecord, column: string): string {
	return `${record.id}@${stamp(record, column)}`;
}
