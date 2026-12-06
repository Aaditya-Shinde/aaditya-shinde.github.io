import type { VFSTree } from '../core/vfsLoader';

export type ViewerMode = 'nano' | 'render';
export type ImageMode = 'standard' | 'retro';

export interface OpenViewerOptions {
  mode: ViewerMode;
  imageMode?: ImageMode;
  pushHistory?: boolean;
}

export interface CommandManual {
  synopsis: string;
  description: string;
  examples: { cmd: string; desc: string }[];
}

export interface CommandContext {
  vfs: VFSTree;
  getPwd: () => string;
  setPwd: (newPwd: string) => void;
  resolvePath: (target: string) => string;
  printText: (text: string) => void;
  printHTML: (html: string) => void;
  clearTerminal: () => void;
  openViewer: (content: string, filename: string, options: OpenViewerOptions) => void;
  runCommand: (rawCmd: string) => void; // Used by clickable elements
  commands: Record<string, TerminalCommand>;
}

export interface TerminalCommand {
  name: string;
  aliases?: string[];
  summary: string;
  manual: CommandManual;
  execute: (args: string[], ctx: CommandContext) => void;
}