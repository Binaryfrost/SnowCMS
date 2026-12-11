import DeleteResponseDTO from '../DeleteResponseDTO';

export default class DeleteUserResponseDTO extends DeleteResponseDTO {
  static fromJSON(json: any): DeleteUserResponseDTO;
  clone(): DeleteUserResponseDTO;
}
