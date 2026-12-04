import SuccessResponseDTO from '../SuccessResponseDTO';

export default class UpdateUserResponseDTO extends SuccessResponseDTO {
  static fromJSON(json: any): UpdateUserResponseDTO;
  clone(): UpdateUserResponseDTO;
}
