import SuccessResponseDTO from '../../SuccessResponseDTO';

export default class ReorderCollectionInputResponseDTO extends SuccessResponseDTO {
  static fromJSON(json: any): ReorderCollectionInputResponseDTO;
  clone(): ReorderCollectionInputResponseDTO;
}
