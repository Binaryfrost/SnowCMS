import CreateResponseDTO from '../../CreateResponseDTO';

export default class CreateCollectionInputResponseDTO extends CreateResponseDTO {
  static fromJSON(json: any): CreateCollectionInputResponseDTO;
  clone(): CreateCollectionInputResponseDTO;
}
