import DTO from './DTO';
export class SuccessResponseDTOBuilder extends DTO {
  withMessage(message: string): this;
  withId(id: string): this;
  build(): SuccessResponseDTO;
}

export default class SuccessResponseDTO extends DTO {
  get message(): string;
  get id(): string | null;

  constructor(message: string, id?: string | null);

  static fromJSON(json: any): SuccessResponseDTO;
  clone(): SuccessResponseDTO;
  toJSON(): {
    message: string
    id?: string
  };
}
