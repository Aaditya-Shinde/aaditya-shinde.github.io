import type { TerminalCommand } from '../types';

export const pwdCommand: TerminalCommand = {
  name: 'pwd',
  summary: 'Print the current working directory',
  manual: {
    synopsis: 'pwd',
    description: 'Prints the full virtual path of the current working directory.',
    examples: [{ cmd: 'pwd', desc: 'Display current directory path' }],
  },
  execute(_args, ctx) {
    ctx.printText(ctx.getPwd());
  },
};