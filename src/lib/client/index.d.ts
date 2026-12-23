export * from './dto/index';
export { PaginatedQueryClient } from './PaginatedQueryClient';
export type { PaginatedQueryOpts } from './PaginatedQueryClient';

import type { PaginatedQueryClient, PaginatedQueryOpts } from './PaginatedQueryClient';
import type CollectionEntryDTO from './dto/collection/entry/CollectionEntryDTO';
import type CollectionEntryWithMetadataDTO from './dto/collection/entry/CollectionEntryWithMetadataDTO';
import type CollectionEntryWithRenderedDataDTO from './dto/collection/entry/CollectionEntryWithRenderedDataDTO';

export default class SnowCMSClient {
  constructor(url: string, websiteId: string, apiKey: string);

  getCollectionEntry<
    T extends CollectionEntryWithRenderedDataDTO = CollectionEntryWithRenderedDataDTO
  >(collection: string, entry: string): Promise<T>;

  getCollectionEntries<
    T extends CollectionEntryWithMetadataDTO = CollectionEntryWithMetadataDTO
  >(collection: string, opts?: PaginatedQueryOpts): PaginatedQueryClient<T>;

  getCollectionEntriesData(
    entries: CollectionEntryDTO[]
  ): Promise<CollectionEntryWithRenderedDataDTO[]>;
}
