import DTO from '../DTO';
export default class CreateCollectionDTO extends DTO {
  name: string;
  callHook: boolean;

  constructor(name: string, callHook: boolean);

  static fromJSON(json: any): CreateCollectionDTO;
  clone(): CreateCollectionDTO;
  toJSON(): {
    name: string
    callHook: boolean
  };
}
