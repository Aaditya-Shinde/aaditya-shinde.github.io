import type { ImageMode, TerminalCommand } from '../types';

function parseViewerArgs(args: string[]): {
  file?: string;
  imageMode?: ImageMode;
  error?: string;
} {
  let file: string | undefined;
  let imageMode: ImageMode | undefined;

  for (let i = 0; i < args.length; i++) {
    const token = args[i];

    if (token === '--image-type' || token === '-image-type') {
      const next = args[++i];
      if (next === 'standard' || next === 'retro') {
        imageMode = next;
      } else {
        return {
          error: `nano: invalid argument '${next ?? ''}' for '${token}' (expected 'standard' or 'retro')`,
        };
      }
    } else if (token.startsWith('--image-type=')) {
      const val = token.slice('--image-type='.length);
      if (val === 'standard' || val === 'retro') {
        imageMode = val;
      } else {
        return {
          error: `nano: invalid image type '${val}' (expected 'standard' or 'retro')`,
        };
      }
    } else if (token.startsWith('-')) {
      return { error: `nano: unrecognized option '${token}'` };
    } else if (!file) {
      file = token;
    }
  }

  return { file, imageMode };
}

export const nanoCommand: TerminalCommand = {
  name: 'nano',
  aliases: ['pico'],
  summary: 'Open a webpage inside the Pico/Nano terminal buffer viewer',
  manual: {
    synopsis: 'nano [--image-type <standard|retro>] <FILE>',
    description:
      'Opens an HTML page in the UW PICO / Nano read-only viewer with keyboard and touch shortcuts (^X Exit, ^W Search, ^Y/^V Page Scroll, ^C Position). Defaults to retro image mode (black-and-white with a static glitch effect).',
    examples: [
      { cmd: 'nano about.html', desc: 'Open about.html in Nano mode with retro images' },
      {
        cmd: 'nano --image-type standard projects/project1',
        desc: 'Open project1.html in Nano mode with full-color standard images',
      },
    ],
  },
  execute(args, ctx) {
    const parsed = parseViewerArgs(args);
    if (parsed.error) {
      ctx.printText(parsed.error);
      return;
    }

    if (!parsed.file) {
      ctx.printText('nano: missing file operand (try: nano about.html)');
      return;
    }

    let targetPath = ctx.resolvePath(parsed.file);
    if (!ctx.vfs[targetPath] && !targetPath.endsWith('.html') && ctx.vfs[`${targetPath}.html`]) {
      targetPath = `${targetPath}.html`;
    }

    const node = ctx.vfs[targetPath];
    if (node && node.type === 'file' && node.content !== undefined) {
      ctx.openViewer(node.content, targetPath, {
        mode: 'nano',
        imageMode: parsed.imageMode ?? 'retro',
        pushHistory: true,
      });
    } else if (node && node.type === 'dir') {
      ctx.printText(`nano: '${parsed.file}' is a directory`);
    } else {
      ctx.printText(`nano: cannot open '${parsed.file}': No such file`);
    }
  },
};