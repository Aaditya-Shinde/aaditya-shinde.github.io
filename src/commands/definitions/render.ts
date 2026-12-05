import type { TerminalCommand } from '../types';

export const renderCommand: TerminalCommand = {
  name: 'render',
  aliases: ['show'],
  summary: 'Render a webpage in clean, full-color standard web mode',
  manual: {
    synopsis: 'render <FILE>',
    description:
      'Displays an HTML page in a clean, modern webpage viewport with standard typography and full-color images instead of the Nano terminal frame.',
    examples: [
      { cmd: 'render about.html', desc: 'View about.html as a standard webpage' },
      { cmd: 'render projects/project1', desc: 'View project1.html (.html extension is optional)' },
    ],
  },
  execute(args, ctx) {
    const arg = args[0];
    if (!arg) {
      ctx.printText('render: missing file operand (try: render about.html)');
      return;
    }

    let targetPath = ctx.resolvePath(arg);
    if (!ctx.vfs[targetPath] && !targetPath.endsWith('.html') && ctx.vfs[`${targetPath}.html`]) {
      targetPath = `${targetPath}.html`;
    }

    const node = ctx.vfs[targetPath];
    if (node && node.type === 'file' && node.content !== undefined) {
      ctx.openViewer(node.content, targetPath, 'render');
    } else if (node && node.type === 'dir') {
      ctx.printText(`render: '${arg}' is a directory`);
    } else {
      ctx.printText(`render: cannot open '${arg}': No such file`);
    }
  },
};