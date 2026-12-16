import SuccessResponseDTO from './SuccessResponseDTO';

export default class CreateResponseDTO extends SuccessResponseDTO {
  constructor(message: string, id: string);

  static fromJSON(json: any): CreateResponseDTO;
  clone(): CreateResponseDTO;
}
