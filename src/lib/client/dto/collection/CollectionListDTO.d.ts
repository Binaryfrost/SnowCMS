import PaginatedDTO from '../PaginatedDTO';
import type CollectionDTO from './CollectionDTO';

export default class CollectionListDTO extends PaginatedDTO {
  readonly _metadata: {
    page: number
    pages: number
  };
  readonly collections: CollectionDTO[];

  constructor(page: number, pages: number, collections: CollectionDTO[]);

  static fromJSON(json: any): CollectionListDTO;
  clone(): CollectionListDTO;
  toJSON(): {
    _metadata: { page: number, pages: number }
    collections: ReturnType<CollectionDTO['toJSON']>[]
  };
}
