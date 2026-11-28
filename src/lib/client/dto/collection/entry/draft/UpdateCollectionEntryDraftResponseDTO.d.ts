import CreateResponseDTO from '../../../CreateResponseDTO';

export default class UpdateCollectionEntryDraftResponseDTO extends CreateResponseDTO {
  static fromJSON(json: any): UpdateCollectionEntryDraftResponseDTO;
  clone(): UpdateCollectionEntryDraftResponseDTO;
}
