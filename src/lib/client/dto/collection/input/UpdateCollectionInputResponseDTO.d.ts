import SuccessResponseDTO from '../../SuccessResponseDTO';

export default class UpdateCollectionInputResponseDTO extends SuccessResponseDTO {
  static fromJSON(json: any): UpdateCollectionInputResponseDTO;
  clone(): UpdateCollectionInputResponseDTO;
}
