import type { TerminalCommand } from '../types';

function escapeHtml(str: string): string {
  return str.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
}

export const treeCommand: TerminalCommand = {
  name: 'tree',
  summary: 'Display the virtual filesystem in a tree structure',
  manual: {
    synopsis: 'tree [PATH]',
    description:
      'Recursively lists directories and files in an indented tree layout starting at PATH (defaults to current directory). Click any node to open or navigate to it.',
    examples: [
      { cmd: 'tree', desc: 'Show full tree from current directory' },
      { cmd: 'tree /', desc: 'Show the entire website filesystem from root' },
    ],
  },
  execute(args, ctx) {
    const arg = args[0] || '';
    const startPath = arg ? ctx.resolvePath(arg) : ctx.getPwd();
    const rootNode = ctx.vfs[startPath];

    if (!rootNode) {
      ctx.printText(`tree: '${arg}': No such file or directory`);
      return;
    }

    if (rootNode.type === 'file') {
      ctx.printHTML(
        `<span class="ls-file clickable-item" data-cmd="nano ${startPath}">${escapeHtml(arg)}</span>`
      );
      return;
    }

    let dirCount = 0;
    let fileCount = 0;
    const lines: string[] = [];

    const rootLabel = startPath === '/' ? '.' : escapeHtml(arg || startPath);
    lines.push(`<span class="ls-dir">${rootLabel}</span>`);

    const walk = (dirPath: string, prefix: string) => {
      const node = ctx.vfs[dirPath];
      if (!node || node.type !== 'dir' || !node.children) return;

      // Sort directories first, then alphabetical
      const sorted = [...node.children].sort((a, b) => {
        const aIsDir = ctx.vfs[ctx.resolvePath(`${dirPath}/${a}`)]?.type === 'dir';
        const bIsDir = ctx.vfs[ctx.resolvePath(`${dirPath}/${b}`)]?.type === 'dir';
        if (aIsDir !== bIsDir) return aIsDir ? -1 : 1;
        return a.localeCompare(b);
      });

      sorted.forEach((child, index) => {
        const isLast = index === sorted.length - 1;
        const connector = isLast ? '└── ' : '├── ';
        const childPrefix = prefix + (isLast ? '    ' : '│   ');
        const childPath = ctx.resolvePath(`${dirPath}/${child}`);
        const childNode = ctx.vfs[childPath];
        const isDir = childNode?.type === 'dir';

        if (isDir) {
          dirCount++;
          lines.push(
            `${escapeHtml(prefix + connector)}<span class="ls-dir clickable-item" data-cmd="cd ${childPath}">${escapeHtml(child)}</span>`
          );
          walk(childPath, childPrefix);
        } else {
          fileCount++;
          lines.push(
            `${escapeHtml(prefix + connector)}<span class="ls-file clickable-item" data-cmd="nano ${childPath}">${escapeHtml(child)}</span>`
          );
        }
      });
    };

    walk(startPath, '');
    lines.push('');
    lines.push(
      `${dirCount} ${dirCount === 1 ? 'directory' : 'directories'}, ${fileCount} ${fileCount === 1 ? 'file' : 'files'}`
    );

    ctx.printHTML(`<pre class="tree-output" style="margin: 0; font-family: inherit;">${lines.join('\n')}</pre>`);
  },
};