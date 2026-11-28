import SuccessResponseDTO from '../SuccessResponseDTO';

export default class ResetPasswordResponseDTO extends SuccessResponseDTO {
  static fromJSON(json: any): ResetPasswordResponseDTO;
  clone(): ResetPasswordResponseDTO;
}
