import type { TerminalCommand } from '../types';

export const lsCommand: TerminalCommand = {
  name: 'ls',
  summary: 'List directory contents',
  manual: {
    synopsis: 'ls [PATH]',
    description:
      'Lists files and subdirectories in the specified PATH, or the current working directory if omitted. Directories appear in blue; html files can be opened with nano or render.',
    examples: [
      { cmd: 'ls', desc: 'List items in the current directory' },
      { cmd: 'ls projects', desc: 'List items inside the projects folder' },
    ],
  },
  execute(args, ctx) {
    const arg = args[0] || '';
    const targetPath = arg ? ctx.resolvePath(arg) : ctx.getPwd();
    const node = ctx.vfs[targetPath];

    if (node && node.type === 'dir' && node.children) {
      if (node.children.length === 0) {
        ctx.printText('(empty directory)');
        return;
      }

      const formattedItems = node.children.map((childName) => {
        const childPath = ctx.resolvePath(`${targetPath}/${childName}`);
        const childNode = ctx.vfs[childPath];
        const isDir = childNode && childNode.type === 'dir';
        const className = isDir ? 'ls-dir clickable-item' : 'ls-file clickable-item';
        const actionCmd = isDir ? `cd ${childPath}` : `nano ${childPath}`;

        return `<span class="${className}" data-cmd="${actionCmd}" title="Run: ${actionCmd}">${childName}</span>`;
      });

      ctx.printHTML(`<div class="ls-output-line">${formattedItems.join('  ')}</div>`);

      const hasFiles = node.children.some((child) => {
        const childPath = ctx.resolvePath(`${targetPath}/${child}`);
        return ctx.vfs[childPath]?.type === 'file';
      });

      if (hasFiles) {
        ctx.printHTML(
          `<span style="color: #8b949e; font-style: italic; display: block; margin-top: 4px;">Tip: Click any item or run 'nano &lt;file&gt;' / 'render &lt;file&gt;'.</span>`
        );
      }
    } else if (node && node.type === 'file') {
      ctx.printHTML(
        `<span class="ls-file clickable-item" data-cmd="nano ${targetPath}">${arg}</span>`
      );
    } else {
      ctx.printText(`ls: cannot access '${arg}': No such file or directory`);
    }
  },
};