import type { TerminalCommand } from '../types';

function escapeHtml(str: string): string {
  return str.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
}

export const manCommand: TerminalCommand = {
  name: 'man',
  summary: 'Display the manual page for a command',
  manual: {
    synopsis: 'man <COMMAND>',
    description:
      'Formats and displays the on-line manual page for any built-in terminal command, including syntax, behavior in this portfolio, and usage examples.',
    examples: [
      { cmd: 'man tree', desc: 'Read the manual for the tree command' },
      { cmd: 'man render', desc: 'Learn how render differs from nano' },
    ],
  },
  execute(args, ctx) {
    const targetName = args[0]?.toLowerCase();
    if (!targetName) {
      ctx.printText('What manual page do you want? For example, try "man ls".');
      return;
    }

    const cmd = ctx.commands[targetName];
    if (!cmd) {
      ctx.printText(`No manual entry for ${targetName}`);
      return;
    }

    const examplesHtml = cmd.manual.examples
      .map(
        (ex) =>
          `  <span class="clickable-item" data-cmd="${escapeHtml(ex.cmd)}" style="color: #58a6ff;">$ ${escapeHtml(ex.cmd)}</span>\n      ${escapeHtml(ex.desc)}`
      )
      .join('\n');

    const aliasLine =
      cmd.aliases && cmd.aliases.length > 0
        ? `\n<strong>ALIASES</strong>\n  ${cmd.aliases.join(', ')}\n`
        : '';

    const html = `<pre style="margin: 0; font-family: inherit; white-space: pre-wrap;">
<strong>NAME</strong>
  ${escapeHtml(cmd.name)} - ${escapeHtml(cmd.summary)}

<strong>SYNOPSIS</strong>
  ${escapeHtml(cmd.manual.synopsis)}
${aliasLine}
<strong>DESCRIPTION</strong>
  ${escapeHtml(cmd.manual.description)}

<strong>EXAMPLES</strong>
${examplesHtml}
</pre>`;

    ctx.printHTML(html);
  },
};