import DeleteResponseDTO from '../DeleteResponseDTO';

export default class DeleteMediaResponseDTO extends DeleteResponseDTO {
  static fromJSON(json: any): DeleteMediaResponseDTO;
  clone(): DeleteMediaResponseDTO;
}
