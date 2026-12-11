import DeleteResponseDTO from '../../DeleteResponseDTO';

export default class DeleteCollectionEntryResponseDTO extends DeleteResponseDTO {
  static fromJSON(json: any): DeleteCollectionEntryResponseDTO;
  clone(): DeleteCollectionEntryResponseDTO;
}
