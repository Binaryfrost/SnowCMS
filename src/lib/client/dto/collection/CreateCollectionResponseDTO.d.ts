import CreateResponseDTO from '../CreateResponseDTO';

export default class CreateCollectionResponseDTO extends CreateResponseDTO {
  static fromJSON(json: any): CreateCollectionResponseDTO;
  clone(): CreateCollectionResponseDTO;
}
