import CollectionEntryDTO from './CollectionEntryDTO';

export default class CollectionEntryWithRenderedDataDTO<
  T extends Record<string, any> = Record<string, any>
> extends CollectionEntryDTO {
  readonly data: T;

  constructor(
    id: string,
    collectionId: string,
    createdAt: number,
    updatedAt: number,
    data: T
  );

  static fromJSON<U extends Record<string, any> = Record<string, any>>(
    json: any
  ): CollectionEntryWithRenderedDataDTO<U>;

  clone(): CollectionEntryWithRenderedDataDTO<T>;
  toJSON(): {
    id: string
    collectionId: string
    createdAt: number
    updatedAt: number
    data: T
  };
}
