import type { Knex } from 'knex';
import PaginatedQuery, { PaginatedQueryOpts } from '../../database/PaginatedQuery';
import Repository from '../Repository';
import CollectionModel from './CollectionModel';
import NotFoundError from '../../../common/errors/base/NotFoundError';

export interface CollectionsTable {
  id: string
  websiteId: string
  name: string
  callHook: boolean
  title: string | null
  slug: string | null
  backdatingEnabled: boolean
}

export default class CollectionRepository extends Repository {
  constructor(db: Knex) {
    super(db, 'collections');
  }

  async getAllCollections(
    websiteId: string,
    opts?: PaginatedQueryOpts
  ): Promise<PaginatedQuery<CollectionModel>> {
    const query = this.db<CollectionsTable>(this.table)
      .select('id', 'websiteId', 'name', 'callHook', 'title', 'slug', 'backdatingEnabled')
      .where({
        websiteId
      });

    return new PaginatedQuery<CollectionModel>(
      this.db,
      query,
      opts,
      (row) => new CollectionModel(
        row.id,
        row.websiteId,
        row.name,
        Boolean(row.callHook),
        row.title,
        row.slug,
        Boolean(row.backdatingEnabled)
      )
    );
  }

  private adaptCollection(row: CollectionsTable | undefined) {
    if (!row) return null;
    const { id, websiteId, name, callHook, title, slug, backdatingEnabled } = row;
    return new CollectionModel(
      id,
      websiteId,
      name,
      Boolean(callHook),
      title,
      slug,
      Boolean(backdatingEnabled)
    );
  }

  /**
   * Fetches a Collection by ID without verifying its owning website. Callers must
   * verify website ownership, or use getCollectionForWebsite where possible.
   * @param collectionId Collection ID
   */
  async getCollection(collectionId: string) {
    const query = await this.db<CollectionsTable>(this.table)
      .first('id', 'websiteId', 'name', 'callHook', 'title', 'slug', 'backdatingEnabled')
      .where({
        id: collectionId
      });

    return this.adaptCollection(query);
  }

  async getCollectionForWebsite(collectionId: string, websiteId: string) {
    const query = await this.db<CollectionsTable>(this.table)
      .first('id', 'websiteId', 'name', 'callHook', 'title', 'slug', 'backdatingEnabled')
      .where({
        id: collectionId,
        websiteId
      });

    return this.adaptCollection(query);
  }

  async create(collection: CollectionModel) {
    await this.db<CollectionsTable>(this.table)
      .insert({
        id: collection.getId(),
        websiteId: collection.getWebsiteId(),
        name: collection.getName(),
        callHook: collection.shouldCallHook(),
        title: collection.getTitle(),
        slug: collection.getSlug(),
        backdatingEnabled: collection.isBackdatingEnabled()
      });
  }

  async update(collection: CollectionModel) {
    const existing = await this.getCollectionForWebsite(
      collection.getId(), collection.getWebsiteId()
    );
    if (!existing) {
      throw new NotFoundError('Collection not found');
    }

    const updateData: Partial<CollectionsTable> = {
      name: collection.getName(),
      callHook: collection.shouldCallHook(),
      title: collection.getTitle(),
      slug: collection.getSlug(),
      backdatingEnabled: collection.isBackdatingEnabled()
    };

    await this.db<CollectionsTable>(this.table)
      .update(updateData)
      .where({
        id: collection.getId(),
        websiteId: collection.getWebsiteId()
      });
  }

  async removeInputReferences(inputId: string) {
    await this.db<CollectionsTable>(this.table)
      .update({
        title: null
      })
      .where({
        title: inputId
      });

    await this.db<CollectionsTable>(this.table)
      .update({
        slug: null
      })
      .where({
        slug: inputId
      });
  }

  /**
   * Unsets the title and slug so that Collection Inputs can be deleted without
   * violating the collections -> collection_inputs foreign keys.
   * @param collectionId Collection ID
   */
  async clearInputReferences(collectionId: string) {
    await this.db<CollectionsTable>(this.table)
      .update({
        title: null,
        slug: null
      })
      .where({
        id: collectionId
      });
  }

  async delete(id: string, websiteId: string) {
    const existing = await this.getCollectionForWebsite(id, websiteId);
    if (!existing) {
      throw new NotFoundError('Collection not found');
    }

    const deleted = await this.db<CollectionsTable>(this.table)
      .where({
        id,
        websiteId
      })
      .delete();

    if (deleted === 0) {
      throw new NotFoundError('Collection not found');
    }
  }
}
