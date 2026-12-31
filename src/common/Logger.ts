/**
 * A logger that logs the name of the calling object. Where possible,
 * prefer creating an instance and using the non-static methods.
 * Static methods are available as a convenience for once-off logs.
 */
export default class Logger {
  private readonly name: string;

  public constructor(name: string) {
    this.name = name;
  }

  public log(...msg: any[]) {
    console.log(`[${this.name}]`, ...msg);
  }

  public static log(name: string, ...msg: any[]) {
    console.log(`[${name}]`, ...msg);
  } 

  public warn(...msg: any[]) {
    console.warn(`[${this.name}]`, ...msg);
  }

  public static warn(name: string, ...msg: any[]) {
    console.warn(`[${name}]`, ...msg);
  }

  public error(...msg: any[]) {
    console.error(`[${this.name}]`, ...msg);
  }

  public static error(name: string, ...msg: any[]) {
    console.error(`[${name}]`, ...msg);
  }
}
