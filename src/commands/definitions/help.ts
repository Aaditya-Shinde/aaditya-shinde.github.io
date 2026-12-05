import type { TerminalCommand } from '../types';

export const helpCommand: TerminalCommand = {
  name: 'help',
  summary: 'List all available terminal commands',
  manual: {
    synopsis: 'help',
    description:
      'Displays a summary of every registered command available in this terminal. Click any command name to inspect its manual page.',
    examples: [{ cmd: 'help', desc: 'List all supported commands' }],
  },
  execute(_args, ctx) {
    // Deduplicate aliases so each primary command is listed once
    const uniqueCommands = Array.from(new Set(Object.values(ctx.commands)));

    const rows = uniqueCommands
      .map((cmd) => {
        const paddedName = cmd.name.padEnd(10, ' ');
        return `  <span class="clickable-item" data-cmd="man ${cmd.name}" style="color: #58a6ff; font-weight: bold;">${paddedName}</span> ${cmd.summary}`;
      })
      .join('\n');

    ctx.printHTML(
      `<pre style="margin: 0; font-family: inherit; white-space: pre-wrap;">Available commands (click any command or run 'man &lt;cmd&gt;' for details):\n\n${rows}</pre>`
    );
  },
};