import CreateResponseDTO from '../CreateResponseDTO';

export default class CreateUserResponseDTO extends CreateResponseDTO {
  static fromJSON(json: any): CreateUserResponseDTO;
  clone(): CreateUserResponseDTO;
}
