import type { ImageMode, TerminalCommand } from '../types';

function parseRenderArgs(args: string[]): {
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
          error: `render: invalid argument '${next ?? ''}' for '${token}' (expected 'standard' or 'retro')`,
        };
      }
    } else if (token.startsWith('--image-type=')) {
      const val = token.slice('--image-type='.length);
      if (val === 'standard' || val === 'retro') {
        imageMode = val;
      } else {
        return {
          error: `render: invalid image type '${val}' (expected 'standard' or 'retro')`,
        };
      }
    } else if (token.startsWith('-')) {
      return { error: `render: unrecognized option '${token}'` };
    } else if (!file) {
      file = token;
    }
  }

  return { file, imageMode };
}

export const renderCommand: TerminalCommand = {
  name: 'render',
  aliases: ['show'],
  summary: 'Render a webpage in clean standard web mode',
  manual: {
    synopsis: 'render [--image-type <standard|retro>] <FILE>',
    description:
      'Displays an HTML page in a standard webpage viewport. Defaults to standard image mode (images rendered as-is); pass --image-type retro for black-and-white images with a static glitch effect.',
    examples: [
      { cmd: 'render about.html', desc: 'View about.html with standard images' },
      {
        cmd: 'render --image-type retro projects/project1',
        desc: 'View project1.html with retro B&W static-glitch images',
      },
    ],
  },
  execute(args, ctx) {
    const parsed = parseRenderArgs(args);
    if (parsed.error) {
      ctx.printText(parsed.error);
      return;
    }

    if (!parsed.file) {
      ctx.printText('render: missing file operand (try: render about.html)');
      return;
    }

    let targetPath = ctx.resolvePath(parsed.file);
    if (!ctx.vfs[targetPath] && !targetPath.endsWith('.html') && ctx.vfs[`${targetPath}.html`]) {
      targetPath = `${targetPath}.html`;
    }

    const node = ctx.vfs[targetPath];
    if (node && node.type === 'file' && node.content !== undefined) {
      ctx.openViewer(node.content, targetPath, {
        mode: 'render',
        imageMode: parsed.imageMode ?? 'standard',
        pushHistory: true,
      });
    } else if (node && node.type === 'dir') {
      ctx.printText(`render: '${parsed.file}' is a directory`);
    } else {
      ctx.printText(`render: cannot open '${parsed.file}': No such file`);
    }
  },
};