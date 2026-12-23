import DeleteResponseDTO from '../DeleteResponseDTO';

export default class DeleteCollectionResponseDTO extends DeleteResponseDTO {
  static fromJSON(json: any): DeleteCollectionResponseDTO;
  clone(): DeleteCollectionResponseDTO;
}
