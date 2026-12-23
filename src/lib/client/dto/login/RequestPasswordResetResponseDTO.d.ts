import SuccessResponseDTO from '../SuccessResponseDTO';

export default class RequestPasswordResetResponseDTO extends SuccessResponseDTO {
  static fromJSON(json: any): RequestPasswordResetResponseDTO;
  clone(): RequestPasswordResetResponseDTO;
}
