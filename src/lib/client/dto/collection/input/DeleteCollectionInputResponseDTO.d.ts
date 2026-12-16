import DeleteResponseDTO from '../../DeleteResponseDTO';

export default class DeleteCollectionInputResponseDTO extends DeleteResponseDTO {
  static fromJSON(json: any): DeleteCollectionInputResponseDTO;
  clone(): DeleteCollectionInputResponseDTO;
}
