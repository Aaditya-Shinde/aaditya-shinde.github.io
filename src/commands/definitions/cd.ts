import type { TerminalCommand } from '../types';

export const cdCommand: TerminalCommand = {
  name: 'cd',
  summary: 'Change the current working directory',
  manual: {
    synopsis: 'cd [DIRECTORY]',
    description:
      'Changes the shell working directory to DIRECTORY. Supports relative paths, absolute paths, ".." for parent directory, and "~" or no arguments to return to home.',
    examples: [
      { cmd: 'cd projects', desc: 'Move into the projects directory' },
      { cmd: 'cd ..', desc: 'Move up one directory level' },
      { cmd: 'cd ~', desc: 'Return to the home (~) root directory' },
    ],
  },
  execute(args, ctx) {
    const arg = args[0];
    if (!arg || arg === '~') {
      ctx.setPwd('/');
      return;
    }

    const targetPath = ctx.resolvePath(arg);
    const node = ctx.vfs[targetPath];

    if (node && node.type === 'dir') {
      ctx.setPwd(targetPath);
    } else if (node && node.type === 'file') {
      ctx.printText(`cd: not a directory: ${arg}`);
    } else {
      ctx.printText(`cd: no such directory: ${arg}`);
    }
  },
};