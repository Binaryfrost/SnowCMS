import SuccessResponseDTO from '../SuccessResponseDTO';

export default class PasswordResetTokenResponseDTO extends SuccessResponseDTO {
  static fromJSON(json: any): PasswordResetTokenResponseDTO;
  clone(): PasswordResetTokenResponseDTO;
}
