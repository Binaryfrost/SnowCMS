import DeleteResponseDTO from '../../../DeleteResponseDTO';

export default class DeleteCollectionEntryDraftResponseDTO extends DeleteResponseDTO {
  static fromJSON(json: any): DeleteCollectionEntryDraftResponseDTO;
  clone(): DeleteCollectionEntryDraftResponseDTO;
}
