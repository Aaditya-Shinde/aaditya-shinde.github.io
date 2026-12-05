import type { TerminalCommand } from './types';
import { lsCommand } from './definitions/ls';
import { cdCommand } from './definitions/cd';
import { pwdCommand } from './definitions/pwd';
import { treeCommand } from './definitions/tree';
import { nanoCommand } from './definitions/nano';
import { renderCommand } from './definitions/render';
import { clearCommand } from './definitions/clear';
import { manCommand } from './definitions/man';
import { helpCommand } from './definitions/help';

const ALL_COMMANDS: TerminalCommand[] = [
  lsCommand,
  cdCommand,
  pwdCommand,
  treeCommand,
  nanoCommand,
  renderCommand,
  clearCommand,
  manCommand,
  helpCommand,
];

export const COMMAND_REGISTRY: Record<string, TerminalCommand> = {};

for (const cmd of ALL_COMMANDS) {
  COMMAND_REGISTRY[cmd.name] = cmd;
  if (cmd.aliases) {
    for (const alias of cmd.aliases) {
      COMMAND_REGISTRY[alias] = cmd;
    }
  }
}

export const PRIMARY_COMMAND_NAMES: string[] = ALL_COMMANDS.map((c) => c.name);