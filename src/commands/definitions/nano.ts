import type { TerminalCommand } from '../types';

export const nanoCommand: TerminalCommand = {
  name: 'nano',
  aliases: ['pico'],
  summary: 'Open a webpage inside the Pico/Nano terminal buffer viewer',
  manual: {
    synopsis: 'nano <FILE>',
    description:
      'Opens an HTML page in the retro UW PICO / Nano read-only viewer with keyboard and touch shortcuts (^X Exit, ^W Search, ^Y/^V Page Scroll, ^C Position) and terminal styling.',
    examples: [
      { cmd: 'nano about.html', desc: 'Open about.html in the Nano viewer' },
      { cmd: 'nano projects/project1', desc: 'Open project1.html (.html extension is optional)' },
    ],
  },
  execute(args, ctx) {
    const arg = args[0];
    if (!arg) {
      ctx.printText('nano: missing file operand (try: nano about.html)');
      return;
    }

    let targetPath = ctx.resolvePath(arg);
    if (!ctx.vfs[targetPath] && !targetPath.endsWith('.html') && ctx.vfs[`${targetPath}.html`]) {
      targetPath = `${targetPath}.html`;
    }

    const node = ctx.vfs[targetPath];
    if (node && node.type === 'file' && node.content !== undefined) {
      ctx.openViewer(node.content, targetPath, 'nano');
    } else if (node && node.type === 'dir') {
      ctx.printText(`nano: '${arg}' is a directory`);
    } else {
      ctx.printText(`nano: cannot open '${arg}': No such file`);
    }
  },
};