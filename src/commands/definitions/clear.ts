import type { TerminalCommand } from '../types';

export const clearCommand: TerminalCommand = {
  name: 'clear',
  summary: 'Clear the terminal screen',
  manual: {
    synopsis: 'clear',
    description: 'Clears all previous command output from the terminal scrollback buffer.',
    examples: [{ cmd: 'clear', desc: 'Clear the terminal output' }],
  },
  execute(_args, ctx) {
    ctx.clearTerminal();
  },
};