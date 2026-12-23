import CreateResponseDTO from '../../CreateResponseDTO';

export default class CreateCollectionEntryResponseDTO extends CreateResponseDTO {
  static fromJSON(json: any): CreateCollectionEntryResponseDTO;
  clone(): CreateCollectionEntryResponseDTO;
}
