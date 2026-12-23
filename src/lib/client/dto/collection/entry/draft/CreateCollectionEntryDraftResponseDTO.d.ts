import CreateResponseDTO from '../../../CreateResponseDTO';

export default class CreateCollectionEntryDraftResponseDTO extends CreateResponseDTO {
  static fromJSON(json: any): CreateCollectionEntryDraftResponseDTO;
  clone(): CreateCollectionEntryDraftResponseDTO;
}
