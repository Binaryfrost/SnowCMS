import CreateResponseDTO from '../../CreateResponseDTO';

export default class CreateApiKeyResponseDTO extends CreateResponseDTO {
  get key(): string;

  constructor(message: string, id: string, key: string);

  static fromJSON(json: any): CreateApiKeyResponseDTO;
  clone(): CreateApiKeyResponseDTO;
  toJSON(): {
    message: string
    id?: string
    key: string
  };
}
