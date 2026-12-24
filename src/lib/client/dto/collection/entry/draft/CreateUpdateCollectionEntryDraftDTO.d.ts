import DTO from '../../../DTO';

export default class CreateUpdateCollectionEntryDraftDTO<T = Record<string, string>> extends DTO {
  data: T;

  constructor(data: T);

  static fromJSON<U = Record<string, string>>(json: any): CreateUpdateCollectionEntryDraftDTO<U>;
  clone(): CreateUpdateCollectionEntryDraftDTO<T>;
  toJSON(): {
    data: T
  };
}
