import CreateResponseDTO from '../CreateResponseDTO';

export default class ConfirmMediaUploadResponseDTO extends CreateResponseDTO {
  static fromJSON(json: any): ConfirmMediaUploadResponseDTO;
  clone(): ConfirmMediaUploadResponseDTO;
}
