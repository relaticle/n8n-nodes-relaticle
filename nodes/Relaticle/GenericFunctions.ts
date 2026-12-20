import type {
	IDataObject,
	IExecuteFunctions,
	IHttpRequestMethods,
	IHttpRequestOptions,
	ILoadOptionsFunctions,
	IPollFunctions,
	JsonObject,
} from 'n8n-workflow';
import { NodeApiError } from 'n8n-workflow';

type Context = IExecuteFunctions | ILoadOptionsFunctions | IPollFunctions;

export interface ApiRecord {
	id: string;
	type: string;
	attributes: IDataObject;
	relationships?: IDataObject;
}

interface ListPage {
	data: ApiRecord[];
	meta?: { next_cursor?: string | null };
}

export async function relaticleApiRequest(
	this: Context,
	method: IHttpRequestMethods,
	path: string,
	body?: IDataObject,
	qs?: IDataObject,
	headers?: IDataObject,
): Promise<IDataObject> {
	const credentials = await this.getCredentials('relaticleApi');
	const baseUrl = String(credentials.baseUrl).replace(/\/+$/, '');

	const options: IHttpRequestOptions = {
		method,
		url: `${baseUrl}/v1${path}`,
		headers: { Accept: 'application/json', ...headers },
		qs,
		json: true,
	};

	if (body !== undefined) {
		options.body = body;
	}

	try {
		return (await this.helpers.httpRequestWithAuthentication.call(
			this,
			'relaticleApi',
			options,
		)) as IDataObject;
	} catch (error) {
		throw new NodeApiError(this.getNode(), error as JsonObject);
	}
}

export async function relaticleApiList(
	this: Context,
	path: string,
	qs: IDataObject,
	limit?: number,
): Promise<ApiRecord[]> {
	const records: ApiRecord[] = [];
	let cursor: string = 'true';

	do {
		const perPage = limit === undefined ? 100 : Math.min(100, limit - records.length);
		const page = (await relaticleApiRequest.call(this, 'GET', path, undefined, {
			...qs,
			per_page: perPage,
			cursor,
		})) as unknown as ListPage;

		records.push(...page.data);
		cursor = page.meta?.next_cursor ?? '';
	} while (cursor !== '' && (limit === undefined || records.length < limit));

	return records;
}

export function simplify(record: ApiRecord): IDataObject {
	const flat: IDataObject = { id: record.id, ...record.attributes };

	if (record.relationships !== undefined) {
		flat.relationships = record.relationships;
	}

	return flat;
}
