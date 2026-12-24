import DTO from '../../../DTO';

export default class CreateUpdateCollectionEntryDraftDTO<
  T extends Record<string, any> = Record<string, string>
> extends DTO {
  data: T;

  constructor(data: T);

  static fromJSON<U extends Record<string, any> = Record<string, string>>(
    json: any
  ): CreateUpdateCollectionEntryDraftDTO<U>;

  clone(): CreateUpdateCollectionEntryDraftDTO<T>;
  toJSON(): {
    data: T
  };
}
