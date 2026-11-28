import CreateResponseDTO from '../../CreateResponseDTO';

export default class ResetApiKeyResponseDTO extends CreateResponseDTO {
  get key(): string;

  constructor(message: string, id: string, key: string);

  static fromJSON(json: any): ResetApiKeyResponseDTO;
  clone(): ResetApiKeyResponseDTO;
  toJSON(): {
    message: string
    id?: string
    key: string
  };
}
