import type { Knex } from 'knex';
import NotFoundError from '../../../../common/errors/base/NotFoundError';
import Repository from '../../Repository';
import CollectionInputModel, { CollectionInputModelWithoutOrder } from './CollectionInputModel';

export interface CollectionInputTable {
  id: string
  collectionId: string
  input: string
  name: string
  fieldName: string
  description: string
  required: boolean
  inputConfig: Record<string, any>
  order: number
}

export default class CollectionInputRepository extends Repository {
  constructor(db: Knex) {
    super(db, 'collection_inputs');
  }

  private parseInputConfig(inputConfig: Record<string, any> | string): Record<string, any> {
    if (typeof inputConfig === 'string') {
      return JSON.parse(inputConfig);
    }

    return inputConfig || {};
  }

  async getAllCollectionInputs(collectionId: string): Promise<CollectionInputModel[]> {
    const results = await this.db<CollectionInputTable>(this.table)
      .select(
        'id',
        'collectionId',
        'name',
        'description',
        'fieldName',
        'input',
        'inputConfig',
        'required',
        'order'
      )
      .where('collectionId', collectionId)
      .orderBy('order', 'asc');

    return results.map((result) => this.adaptInput(result));
  }

  private adaptInput(result: CollectionInputTable): CollectionInputModel {
    return new CollectionInputModel(
      result.id,
      result.collectionId,
      result.input,
      result.name,
      result.fieldName,
      result.description,
      Boolean(result.required),
      this.parseInputConfig(result.inputConfig),
      result.order
    );
  }

  /**
   * Fetches a Collection Input by ID without verifying its owning Collection.
   * Callers must verify ownership, or use getCollectionInputForCollection where
   * possible.
   * @param id Input ID
   */
  async getCollectionInput(id: string): Promise<CollectionInputModel> {
    const result = await this.db<CollectionInputTable>(this.table)
      .select(
        'id',
        'collectionId',
        'name',
        'description',
        'fieldName',
        'input',
        'inputConfig',
        'required',
        'order'
      )
      .where({
        id
      })
      .orderBy('order', 'asc')
      .first();

    if (!result) {
      throw new NotFoundError('Collection Input not found');
    }

    return this.adaptInput(result);
  }

  async getCollectionInputForCollection(
    id: string,
    collectionId: string
  ): Promise<CollectionInputModel | null> {
    const result = await this.db<CollectionInputTable>(this.table)
      .select(
        'id',
        'collectionId',
        'name',
        'description',
        'fieldName',
        'input',
        'inputConfig',
        'required',
        'order'
      )
      .where({
        id,
        collectionId
      })
      .first();

    if (!result) return null;
    return this.adaptInput(result);
  }

  async create(input: CollectionInputModelWithoutOrder): Promise<void> {
    await this.db.transaction(async (trx) => {
      const lastRecordOrder = (
        (
          await trx<CollectionInputTable>()
            .first('order')
            .from('collection_inputs')
            .where({
              collectionId: input.getCollectionId()
            })
            .orderBy('order', 'desc')
            .limit(1)
        )?.order
      ) ?? -1;

      await trx<CollectionInputTable>(this.table)
        .insert({
          id: input.getId(),
          collectionId: input.getCollectionId(),
          name: input.getName(),
          description: input.getDescription(),
          fieldName: input.getFieldName(),
          input: input.getInput(),
          inputConfig: JSON.stringify(input.getInputConfig()) as any,
          required: input.isRequired(),
          order: lastRecordOrder + 1
        });
    });
  }

  async update(input: CollectionInputModelWithoutOrder): Promise<void> {
    // Order intentionally excluded from update. Use reorder() method instead.
    const updateData: Partial<CollectionInputTable> = {
      name: input.getName(),
      description: input.getDescription(),
      fieldName: input.getFieldName(),
      input: input.getInput(),
      inputConfig: JSON.stringify(input.getInputConfig()) as any,
      required: input.isRequired()
    };

    const updated = await this.db<CollectionInputTable>(this.table)
      .where({
        id: input.getId(),
        collectionId: input.getCollectionId()
      })
      .update(updateData);

    if (updated === 0) {
      throw new NotFoundError('Collection Input not found');
    }
  }

  async reorder(inputId: string, collectionId: string, newPosition: number): Promise<void> {
    const oldPositionResult = await this.db<CollectionInputTable>(this.table)
      .select('order')
      .where({
        id: inputId,
        collectionId
      })
      .first();

    if (!oldPositionResult) {
      throw new NotFoundError('Collection Input not found');
    }

    const oldPosition = oldPositionResult.order;

    if (newPosition === oldPosition) return;

    if (newPosition > oldPosition) {
      await this.db<CollectionInputTable>()
        .table(this.table)
        .decrement('order', 1)
        .where({
          collectionId
        })
        .andWhere('order', '>', oldPosition)
        .andWhere('order', '<=', newPosition);
    } else {
      await this.db<CollectionInputTable>()
        .table(this.table)
        .increment('order', 1)
        .where({
          collectionId
        })
        .andWhere('order', '>=', newPosition)
        .andWhere('order', '<=', oldPosition);
    }

    const updated = await this.db<CollectionInputTable>()
      .table(this.table)
      .update({
        order: newPosition
      })
      .where({
        id: inputId,
        collectionId
      });

    if (updated === 0) {
      throw new NotFoundError('Collection Input not found');
    }
  }

  /**
   * Deletes all Collection Inputs for a Collection.
   * @param collectionId Collection ID
   */
  async deleteAllForCollection(collectionId: string): Promise<void> {
    await this.db('collection_entry_inputs')
      .innerJoin('collection_inputs', 'collection_inputs.id', 'collection_entry_inputs.inputId')
      .where({
        collectionId
      })
      .delete();

    await this.db<CollectionInputTable>(this.table)
      .where({
        collectionId
      })
      .delete();
  }

  /**
   * Deletes a Collection Input and reorders remaining Collection Inputs
   * consecutively. The calling method should first unset the Collection
   * title and/or slug if referencing the deleted Collection Input.
   * @param id Input ID
   * @param collectionId Collection ID
   */
  async delete(id: string, collectionId: string): Promise<void> {
    // Read the current order with a locking read so concurrent reorders cannot
    // make the decrement use a stale transaction snapshot.
    const input = await this.db<CollectionInputTable>(this.table)
      .select('order')
      .where({
        id,
        collectionId
      })
      .forUpdate()
      .first();
    if (!input) {
      throw new NotFoundError('Collection Input not found');
    }

    await this.db<CollectionInputTable>('collection_inputs')
      .decrement('order', 1)
      .where({
        collectionId
      })
      .andWhere('order', '>', input.order);

    await this.db('collection_entry_inputs')
      .where({
        inputId: id
      })
      .delete();

    const deleted = await this.db<CollectionInputTable>(this.table)
      .where({
        id,
        collectionId
      })
      .delete();

    if (deleted === 0) {
      throw new NotFoundError('Collection Input not found');
    }
  }
}
