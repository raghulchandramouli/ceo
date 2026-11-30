export const probedCommand = (command: string): string =>
  /\(eval '([^]*?)'\)\n__cos_rc=/.exec(command)?.[1]?.replaceAll(`'\\''`, "'") ?? command;
