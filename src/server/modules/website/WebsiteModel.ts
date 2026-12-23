import Model from '../Model';

export default class WebsiteModel extends Model {
  private id: string;
  private name: string;
  private hook: string;

  constructor(id: string, name: string, hook?: string) {
    super();
    this.id = id;
    this.name = name;
    this.hook = hook;
  }

  getId(): string {
    return this.id;
  }

  getName(): string {
    return this.name;
  }

  setName(name: string): void {
    this.name = name;
  }

  getHook(): string {
    return this.hook;
  }

  setHook(hook: string): void {
    this.hook = hook;
  }
}
