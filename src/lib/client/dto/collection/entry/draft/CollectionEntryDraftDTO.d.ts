import DTO from '../../../DTO';

export default class CollectionEntryDraftDTO<
  T extends Record<string, any> = Record<string, string>
> extends DTO {
  get id(): string;
  get entryId(): string | null;
  set entryId(value: string | null);
  get collectionId(): string;
  get createdAt(): number;
  get updatedAt(): number;
  get data(): T;
  set data(value: T);

  constructor(
    id: string,
    entryId: string | null,
    collectionId: string,
    createdAt: number,
    updatedAt: number,
    data: T
  );

  static fromJSON<U extends Record<string, any> = Record<string, string>>(
    json: any
  ): CollectionEntryDraftDTO<U>;

  clone(): CollectionEntryDraftDTO<T>;
  toJSON(): {
    id: string
    entryId: string | null
    collectionId: string
    createdAt: number
    updatedAt: number
    data: T
  };
}
