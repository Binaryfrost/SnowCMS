import { beforeEach, describe, expect, it, vi } from 'vitest';
import SnowCMSClient from '@binaryfrost/snowcms-client';
import CollectionEntryWithRenderedDataDTO from '@binaryfrost/snowcms-client/dto/collection/entry/CollectionEntryWithRenderedDataDTO';
import CreateUpdateCollectionEntryDTO from '@binaryfrost/snowcms-client/dto/collection/entry/CreateUpdateCollectionEntryDTO';
import CollectionEntryDraftDTO from '@binaryfrost/snowcms-client/dto/collection/entry/draft/CollectionEntryDraftDTO';
import CreateUpdateCollectionEntryDraftDTO from '@binaryfrost/snowcms-client/dto/collection/entry/draft/CreateUpdateCollectionEntryDraftDTO';

const BASE_URL = 'https://cms.example.com';
const WEBSITE_ID = 'w1';
const API_KEY = 'key-secret';

const collection = {
  id: 'c1',
  websiteId: WEBSITE_ID,
  name: 'Posts',
  callHook: true,
  title: null,
  slug: null,
  backdatingEnabled: false
};

const input = {
  id: 'i1',
  collectionId: 'c1',
  input: 'text',
  name: 'Title',
  fieldName: 'title',
  description: '',
  required: true,
  inputConfig: {}
};

const media = {
  id: 'm1',
  websiteId: WEBSITE_ID,
  origFileName: 'photo.png',
  fileName: 'm1-photo.png',
  fileSize: 1024,
  fileType: 'image/png',
  thumbName: null,
  timestamp: 1234,
  url: 'https://cdn.example.com/m1-photo.png',
  thumbUrl: null
};

const website = {
  id: WEBSITE_ID,
  name: 'Website',
  hook: null
};

const principal = {
  id: 'k1',
  email: 'apikey@snowcms',
  role: 'USER',
  active: true,
  websites: [WEBSITE_ID]
};

const apiKey = {
  id: 'k1',
  userId: 'u1',
  name: 'Key',
  role: 'ADMIN',
  active: true,
  websites: [WEBSITE_ID]
};

function mockResponse(body: any, status = 200) {
  const text = body === undefined ? '' : JSON.stringify(body);
  return {
    ok: status >= 200 && status < 300,
    status,
    statusText: status === 200 ? 'OK' : 'Error',
    text: vi.fn().mockResolvedValue(text)
  };
}

function stubFetch(body: any, status = 200) {
  const fetchMock = vi.fn().mockResolvedValue(mockResponse(body, status));
  vi.stubGlobal('fetch', fetchMock);
  return fetchMock;
}

function lastCall(fetchMock: ReturnType<typeof vi.fn>) {
  const [url, init] = fetchMock.mock.calls.at(-1)!;
  return {
    url: url as string,
    init: init as RequestInit,
    headers: init.headers as Record<string, string>,
    body: init.body ? JSON.parse(init.body as string) : undefined
  };
}

describe('SnowCMSClient', () => {
  let client: SnowCMSClient;

  beforeEach(() => {
    client = new SnowCMSClient(BASE_URL, WEBSITE_ID, API_KEY);
  });

  it('fetches and parses a rendered collection entry', async () => {
    const rendered = {
      id: 'e1',
      collectionId: 'c1',
      createdAt: 100,
      updatedAt: 200,
      data: { title: 'Hello' }
    };
    const fetchMock = stubFetch(rendered);

    const result = await client.getCollectionEntry('c1', 'e1');

    const { url, init, headers } = lastCall(fetchMock);
    expect(url).toBe(
      `${BASE_URL}/api/websites/${WEBSITE_ID}/collections/c1/entries/e1?render=true`
    );
    expect(init.method).toBe('GET');
    expect(init.redirect).toBe('error');
    expect(headers.Authorization).toBe(`Bearer ${API_KEY}`);
    expect(result).toEqual(rendered);
  });

  it('parses unrendered collection entries and entry-by-slug responses', async () => {
    const unrendered = {
      id: 'e1',
      collectionId: 'c1',
      createdAt: 100,
      updatedAt: 200,
      data: [{ entryId: 'e1', inputId: 'i1', data: 'Hello' }]
    };
    const fetchMock = stubFetch(unrendered);

    const result = await client.getCollectionEntry('c1', 'e1', { render: false });
    expect(lastCall(fetchMock).url).toContain('/entries/e1?render=false');
    expect(result).toEqual(unrendered);

    const rendered = {
      id: 'e1',
      collectionId: 'c1',
      createdAt: 100,
      updatedAt: 200,
      data: { title: 'Hello' }
    };
    fetchMock.mockResolvedValue(mockResponse(rendered));
    const bySlug = await client.getCollectionEntryBySlug('c1', 'hello');
    expect(lastCall(fetchMock).url).toContain('/entries/slug/hello?render=true');
    expect(bySlug).toEqual(rendered);
  });

  it('validates response data with DTO fromJSON', async () => {
    stubFetch({ id: 'incomplete' });
    await expect(client.getCollectionEntry('c1', 'e1')).rejects.toThrow();
  });

  it('serializes request DTOs and parses collection responses', async () => {
    const fetchMock = stubFetch(collection);
    const result = await client.getCollection('c1');
    expect(result).toEqual(collection);

    fetchMock.mockResolvedValue(mockResponse({ message: 'Collection created', id: 'c1' }));
    const created = await client.createCollection({ name: 'Posts', callHook: true });
    expect(lastCall(fetchMock).body).toEqual({ name: 'Posts', callHook: true });
    expect(created).toEqual({ message: 'Collection created', id: 'c1' });

    fetchMock.mockResolvedValue(mockResponse({ message: 'Collection edited' }));
    await client.updateCollection('c1', {
      name: 'Posts',
      callHook: false,
      title: 'Title',
      slug: 'posts',
      backdatingEnabled: true
    });
    expect(lastCall(fetchMock).init.method).toBe('PUT');
    expect(lastCall(fetchMock).url).toBe(`${BASE_URL}/api/websites/${WEBSITE_ID}/collections/c1`);
  });

  it('handles collection inputs including reorder', async () => {
    const fetchMock = stubFetch({ inputs: [input] });
    const inputs = await client.getCollectionInputs('c1');
    expect(inputs).toEqual([input]);

    fetchMock.mockResolvedValue(mockResponse({ message: 'Moved input to position 2' }));
    await client.reorderCollectionInput('c1', 'i1', 2);
    const { url, init, body } = lastCall(fetchMock);
    expect(url).toBe(`${BASE_URL}/api/websites/${WEBSITE_ID}/collections/c1/inputs/i1/order`);
    expect(init.method).toBe('PATCH');
    expect(body).toEqual({ order: 2 });
  });

  it('handles entry CRUD responses', async () => {
    const fetchMock = stubFetch({ message: 'Collection Entry created', id: 'e1' });
    const created = await client.createCollectionEntry(
      'c1',
      { data: { title: 'Hello' } },
      { createdAt: 123 }
    );
    expect(created).toEqual({ message: 'Collection Entry created', id: 'e1' });
    expect(lastCall(fetchMock).url).toContain('/entries?createdAt=123');
    expect(lastCall(fetchMock).body).toEqual({ data: { title: 'Hello' } });

    fetchMock.mockResolvedValue(mockResponse({ message: 'Collection Entry edited' }));
    const updated = await client.updateCollectionEntry('c1', 'e1', { data: { title: 'Hi' } });
    expect(updated).toEqual({ message: 'Collection Entry edited' });
    expect(lastCall(fetchMock).init.method).toBe('PATCH');

    fetchMock.mockResolvedValue(mockResponse({ message: 'Collection Entry deleted' }));
    await client.deleteCollectionEntry('c1', 'e1');
    expect(lastCall(fetchMock).init.method).toBe('DELETE');
  });

  it('fetches collection entries data using each entry collection', async () => {
    const rendered1 = {
      id: 'e1',
      collectionId: 'c1',
      createdAt: 100,
      updatedAt: 200,
      data: { title: 'One' }
    };
    const rendered2 = {
      id: 'e2',
      collectionId: 'c2',
      createdAt: 100,
      updatedAt: 200,
      data: { title: 'Two' }
    };
    const fetchMock = vi.fn()
      .mockResolvedValueOnce(mockResponse(rendered1))
      .mockResolvedValueOnce(mockResponse(rendered2));
    vi.stubGlobal('fetch', fetchMock);

    const result = await client.getCollectionEntriesData([
      {
        id: 'e1', collectionId: 'c1', createdAt: 100, updatedAt: 200
      },
      {
        id: 'e2', collectionId: 'c2', createdAt: 100, updatedAt: 200
      }
    ]);

    expect(result).toEqual([rendered1, rendered2]);
    expect(fetchMock.mock.calls[0][0]).toContain('/collections/c1/entries/e1');
    expect(fetchMock.mock.calls[1][0]).toContain('/collections/c2/entries/e2');
    await expect(client.getCollectionEntriesData([])).resolves.toEqual([]);
  });

  it('handles draft routes', async () => {
    const fetchMock = stubFetch({
      id: 'd1',
      entryId: null,
      collectionId: 'c1',
      createdAt: 100,
      updatedAt: 200,
      data: [{ entryId: null, inputId: 'i1', data: 'Draft' }]
    });
    const draft = await client.getCollectionEntryDraft('c1', 'd1');
    expect(draft).toEqual({
      id: 'd1',
      entryId: null,
      collectionId: 'c1',
      createdAt: 100,
      updatedAt: 200,
      data: [{ entryId: null, inputId: 'i1', data: 'Draft' }]
    });

    fetchMock.mockResolvedValue(mockResponse({ message: 'Draft created', id: 'd1' }));
    await client.createCollectionEntryDraft('c1', { data: { title: 'Draft' } }, { entry: 'e1' });
    expect(lastCall(fetchMock).url).toContain('/drafts?entry=e1');
    expect(lastCall(fetchMock).body).toEqual({ data: { title: 'Draft' } });
  });

  it('handles media routes including upload serialization', async () => {
    const upload = {
      name: 'photo.png',
      size: 1024,
      type: 'image/png',
      thumbnail: { size: 128, type: 'image/png' }
    };
    const fetchMock = stubFetch({
      id: 'm1',
      image: { name: 'm1-photo.png', origFileName: 'photo.png', url: 'https://upload' },
      thumbnail: null,
      hmac: 'abc'
    });
    const uploadResp = await client.uploadMedia(upload);
    expect(uploadResp.id).toBe('m1');
    expect(lastCall(fetchMock).body).toEqual(upload);

    fetchMock.mockResolvedValue(mockResponse(media));
    const mediaItem = await client.getMedia('m1');
    expect(mediaItem).toEqual(media);

    fetchMock.mockResolvedValue(mockResponse({ message: 'File deleted' }));
    await client.deleteMedia('m1');
    expect(lastCall(fetchMock).init.method).toBe('DELETE');
  });

  it('handles root website, account, and API key routes', async () => {
    const fetchMock = stubFetch({ ...website });
    const gotWebsite = await client.getWebsite('w1');
    expect(lastCall(fetchMock).url).toBe(`${BASE_URL}/api/websites/w1`);
    expect(gotWebsite).toEqual(website);

    fetchMock.mockResolvedValue(mockResponse({ ...principal }));
    const current = await client.getCurrentPrincipal();
    expect(lastCall(fetchMock).url).toBe(`${BASE_URL}/api/accounts/me`);
    expect(current).toEqual(principal);

    fetchMock.mockResolvedValue(mockResponse({ message: 'Created account', id: 'u1' }));
    const createdAccount = await client.createAccount({
      email: 'user@example.com',
      role: 'ADMIN',
      password: 'password',
      active: true,
      websites: ['w1']
    });
    expect(createdAccount).toEqual({ message: 'Created account', id: 'u1' });
    expect(lastCall(fetchMock).body).toEqual({
      email: 'user@example.com',
      role: 'ADMIN',
      password: 'password',
      active: true,
      websites: ['w1']
    });

    fetchMock.mockResolvedValue(mockResponse({ ...apiKey }));
    const key = await client.getApiKey('u1', 'k1');
    expect(lastCall(fetchMock).url).toBe(`${BASE_URL}/api/accounts/u1/keys/k1`);
    expect(key).toEqual(apiKey);

    fetchMock.mockResolvedValue(mockResponse({ message: 'Edited API key' }));
    await client.updateApiKey('u1', 'k1', {
      name: 'Key',
      role: 'ADMIN',
      active: false,
      websites: []
    });
    expect(lastCall(fetchMock).init.method).toBe('PUT');
  });

  it('paginates and parses DTO responses for website and root routes', async () => {
    const fetchMock = stubFetch({
      _metadata: { page: 2, pages: 4 },
      collections: [collection]
    });

    const collections = client.getCollections({
      page: 2,
      limit: 5,
      query: { search: 'post' }
    });
    const result = await collections.fetch();
    expect(result).toEqual([collection]);
    expect(lastCall(fetchMock).url).toBe(
      `${BASE_URL}/api/websites/${WEBSITE_ID}/collections?page=2&limit=5&sort=asc&search=post`
    );
    expect(collections.currentPage).toBe(2);
    await expect(collections.getPages()).resolves.toBe(4);

    fetchMock.mockResolvedValue(mockResponse({
      _metadata: { page: 1, pages: 2 },
      websites: [website]
    }));
    const websites = client.getWebsites();
    await expect(websites.fetch()).resolves.toEqual([website]);
    expect(lastCall(fetchMock).url).toBe(
      `${BASE_URL}/api/websites?page=1&limit=10&sort=asc`
    );
    await expect(websites.getPages()).resolves.toBe(2);
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });

  it('supports system routes and throws server error messages', async () => {
    const fetchMock = stubFetch({ status: 'OK' });
    await expect(client.healthcheck()).resolves.toEqual({ status: 'OK' });

    fetchMock.mockResolvedValue(mockResponse({ timezones: ['UTC'] }));
    await expect(client.getTimezones()).resolves.toEqual({ timezones: ['UTC'] });

    fetchMock.mockResolvedValue(mockResponse({ safe: true, hostname: 'example.com' }));
    await expect(client.checkUrl('https://example.com')).resolves.toEqual({
      safe: true,
      hostname: 'example.com'
    });
    expect(lastCall(fetchMock).body).toEqual({ url: 'https://example.com' });

    fetchMock.mockResolvedValue(mockResponse({ error: 'Not found' }, 404));
    await expect(client.getMediaConfig()).rejects.toThrow('Failed to fetch data from CMS: Not found');
  });

  it('rejects request paths outside the configured CMS API before fetching', async () => {
    const fetchMock = vi.fn();
    vi.stubGlobal('fetch', fetchMock);

    await expect(client.request('GET', 'https://evil.example/api/accounts'))
      .rejects.toThrow('Request path must target the CMS API');
    await expect(client.request('GET', '//evil.example/api/accounts'))
      .rejects.toThrow('Request path must target the CMS API');
    await expect(client.request('GET', '/healthcheck'))
      .rejects.toThrow('Request path must target the CMS API');
    await expect(client.request('GET', '/api/../../outside'))
      .rejects.toThrow('Request path must stay within the CMS API');

    expect(fetchMock).not.toHaveBeenCalled();
  });
});

// Compile-time check: rendered entries resolve to plain JSON, not DTO instances.
async function assertRenderedEntryType(client: SnowCMSClient) {
  const entry = await client.getCollectionEntry('c1', 'e1');
  // @ts-expect-error returned value is JSON produced by toJSON(), without DTO methods
  entry.clone();
}
export { assertRenderedEntryType };

interface TypedEntryData {
  title: string
  views: number
}

export async function assertTypedEntriesData(client: SnowCMSClient) {
  const entries = await client.getCollectionEntriesData<TypedEntryData>([]);
  const { data }: { data: TypedEntryData } = entries[0];
  // @ts-expect-error typed data is not a string
  const { data: wrong }: { data: string } = entries[0];
  return [data, wrong];
}

export async function assertDefaultEntriesData(client: SnowCMSClient) {
  const entries = await client.getCollectionEntriesData([]);
  const { data }: { data: Record<string, any> } = entries[0];
  return data;
}

export function assertGenericDtoTypes(json: any) {
  const rendered = CollectionEntryWithRenderedDataDTO.fromJSON<TypedEntryData>(json);
  const renderedData: TypedEntryData = rendered.toJSON().data;

  const entry = CreateUpdateCollectionEntryDTO.fromJSON<TypedEntryData>(json);
  const entryData: TypedEntryData = entry.toJSON().data;

  const draft = CollectionEntryDraftDTO.fromJSON<TypedEntryData>(json);
  const draftData: TypedEntryData = draft.toJSON().data;

  const draftInput = CreateUpdateCollectionEntryDraftDTO.fromJSON<TypedEntryData>(json);
  const draftInputData: TypedEntryData = draftInput.toJSON().data;

  return [renderedData, entryData, draftData, draftInputData];
}
