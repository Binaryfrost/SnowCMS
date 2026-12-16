import SuccessResponseDTO from './SuccessResponseDTO';

export default class DeleteResponseDTO extends SuccessResponseDTO {
  static fromJSON(json: any): DeleteResponseDTO;
  clone(): DeleteResponseDTO;
}
