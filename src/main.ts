import { buildVFSFromModules } from './core/vfsLoader';
import { COMMAND_REGISTRY, PRIMARY_COMMAND_NAMES } from './commands';
import type { CommandContext, OpenViewerOptions, ViewerMode } from './commands/types';

// Initialize the Virtual File System and load the welcome message
const { vfs: VFS, welcomeMessage } = buildVFSFromModules();

let pwd = '/';
let inViewerMode = false;

// Command History State
const commandHistory: string[] = [];
let historyIndex = -1;

// Search State
let searchMatches: HTMLElement[] = [];
let currentMatchIndex = 0;
let lastSearchQuery = '';

const terminalContainer = document.getElementById('terminal-container')!;
const terminalOutput = document.getElementById('terminal-output')!;
const commandInput = document.getElementById('command-input') as HTMLInputElement;
const promptPathEl = document.getElementById('prompt-path')!;
const viewerContainer = document.getElementById('viewer-container')!;
const viewerContent = document.getElementById('viewer-content')!;
const viewerFilename = document.getElementById('viewer-filename')!;
const viewerStatus = document.getElementById('viewer-status')!;
const viewerContentWrapper = document.getElementById('viewer-content-wrapper')!;

function syncInputCapability() {
  const isTouch =
    window.matchMedia('(pointer: coarse)').matches ||
    window.matchMedia('(hover: none)').matches ||
    navigator.maxTouchPoints > 0;

  document.documentElement.dataset.input = isTouch ? 'touch' : 'pointer';
}

syncInputCapability();
window.matchMedia('(pointer: coarse)').addEventListener('change', syncInputCapability);

function dirToHashPath(dirPath: string): string {
  const normalized = normalizeVfsDir(dirPath);
  return normalized === '/' ? '#/~' : `#${normalized}`;
}

function fileToHashPath(filePath: string, mode: ViewerMode): string {
  const normalizedFile = filePath.startsWith('/') ? filePath : `/${filePath}`;
  const lastSlash = normalizedFile.lastIndexOf('/');
  const parentDir = lastSlash > 0 ? normalizedFile.slice(0, lastSlash) : '/';
  const fileName = normalizedFile.slice(lastSlash + 1);

  return parentDir === '/'
    ? `#/${mode}/${fileName}`
    : `#${parentDir}/${mode}/${fileName}`;
}

let isApplyingHashRoute = false;

function setUrlHash(nextHash: string, mode: 'push' | 'replace' = 'push') {
  if (window.location.hash === nextHash) return;
  if (mode === 'push') {
    history.pushState(null, '', nextHash);
  } else {
    history.replaceState(null, '', nextHash);
  }
}

function getFormattedPath(): string {
  return pwd === '/' ? '~' : pwd;
}

function updatePrompt() {
  promptPathEl.textContent = getFormattedPath();
}

function printText(text: string) {
  const line = document.createElement('div');
  line.textContent = text;
  terminalOutput.appendChild(line);
  terminalContainer.scrollTop = terminalContainer.scrollHeight;
}

function printHTML(htmlString: string) {
  const line = document.createElement('div');
  line.innerHTML = htmlString;
  terminalOutput.appendChild(line);
  terminalContainer.scrollTop = terminalContainer.scrollHeight;
}

function printExecutedCommand(cmdText: string) {
  const path = getFormattedPath();
  const html = `<span class="prompt-user">user@raspberrypi</span><span class="prompt-colon">:</span><span class="prompt-path">${path}</span><span class="prompt-symbol">$ </span>${cmdText}`;
  printHTML(html);
}

function resolvePath(target: string): string {
  if (!target || target === '.' || target === './') return pwd;
  if (target === '/' || target === '~') return '/';

  const path = target.startsWith('/') ? target : pwd === '/' ? `/${target}` : `${pwd}/${target}`;
  const parts = path.split('/').filter(Boolean);
  const stack: string[] = [];

  for (const part of parts) {
    if (part === '..') {
      stack.pop();
    } else if (part !== '.') {
      stack.push(part);
    }
  }

  return '/' + stack.join('/');
}

// Track the directory to land in when exiting a file opened via hash
let viewerExitDir: string | null = null;

interface ParsedHashRoute {
  kind: 'file' | 'dir';
  dirPath: string;
  filePath?: string;
  mode?: ViewerMode;
}

function normalizeVfsDir(dir: string): string {
  if (!dir || dir === '/' || dir === '~') return '/';
  const parts = dir.split('/').filter(Boolean);
  const stack: string[] = [];
  for (const part of parts) {
    if (part === '..') stack.pop();
    else if (part !== '.') stack.push(part);
  }
  return '/' + stack.join('/');
}

function parseHashRoute(rawHash: string): ParsedHashRoute | null {
  // Strip leading '#' and optional leading '/'
  const cleaned = rawHash.replace(/^#\/?/, '').trim();
  if (!cleaned || cleaned === '~') {
    return { kind: 'dir', dirPath: '/' };
  }

  const withoutTildePrefix = cleaned.startsWith('~/') ? cleaned.slice(2) : cleaned;
  const segments = withoutTildePrefix.split('/').filter(Boolean);
  if (segments.length === 0) {
    return { kind: 'dir', dirPath: '/' };
  }

  // Look for a viewer mode segment ('nano' or 'render') followed by a filename
  const modeIndex = segments.findIndex(
    (seg, idx) => (seg === 'nano' || seg === 'render') && idx < segments.length - 1
  );

  if (modeIndex !== -1) {
    const mode = segments[modeIndex] as ViewerMode;
    const dirSegments = segments.slice(0, modeIndex);
    const fileSegments = segments.slice(modeIndex + 1);

    const dirPath = dirSegments.length > 0 ? '/' + dirSegments.join('/') : '/';
    let filePath =
      dirSegments.length > 0
        ? '/' + [...dirSegments, ...fileSegments].join('/')
        : '/' + fileSegments.join('/');

    if (!VFS[filePath] && !filePath.endsWith('.html') && VFS[`${filePath}.html`]) {
      filePath = `${filePath}.html`;
    }

    return {
      kind: 'file',
      dirPath: normalizeVfsDir(dirPath),
      filePath,
      mode,
    };
  }

  // Otherwise treat the hash as a directory or direct file path
  let candidatePath = '/' + segments.join('/');
  if (!VFS[candidatePath] && !candidatePath.endsWith('.html') && VFS[`${candidatePath}.html`]) {
    candidatePath = `${candidatePath}.html`;
  }

  const node = VFS[candidatePath];
  if (node?.type === 'file') {
    const lastSlash = candidatePath.lastIndexOf('/');
    const dirPath = lastSlash > 0 ? candidatePath.slice(0, lastSlash) : '/';
    return {
      kind: 'file',
      dirPath: normalizeVfsDir(dirPath),
      filePath: candidatePath,
      mode: 'nano',
    };
  }

  return {
    kind: 'dir',
    dirPath: normalizeVfsDir(candidatePath),
  };
}

function applyHashRoute(rawHash: string) {
  isApplyingHashRoute = true;
  try {
    const route = parseHashRoute(rawHash);
    if (!route) return;

    if (route.kind === 'file' && route.filePath && route.mode) {
      const node = VFS[route.filePath];
      if (node && node.type === 'file' && node.content !== undefined) {
        pwd = route.dirPath;
        updatePrompt();
        viewerExitDir = route.dirPath;
        openViewer(node.content, route.filePath, {
          mode: route.mode,
          pushHistory: false,
        });
        return;
      }
      printText(`hash route: cannot open '${route.filePath}': No such file`);
      pwd = route.dirPath;
      updatePrompt();
      return;
    }

    if (route.kind === 'dir') {
      if (inViewerMode) {
        clearSearchHighlights();
        inViewerMode = false;
        viewerContainer.classList.add('hidden');
        viewerExitDir = null;
      }

      const dirNode = VFS[route.dirPath];
      if (dirNode && dirNode.type === 'dir') {
        pwd = route.dirPath;
        updatePrompt();
      } else {
        printText(`hash route: no such directory: ${route.dirPath}`);
      }
    }
  } finally {
    isApplyingHashRoute = false;
  }
}

function clearSearchHighlights() {
  const highlights = viewerContent.querySelectorAll('.pico-highlight');
  highlights.forEach((el) => {
    const parent = el.parentNode;
    if (parent) {
      parent.replaceChild(document.createTextNode(el.textContent || ''), el);
      parent.normalize();
    }
  });
  searchMatches = [];
  currentMatchIndex = 0;
  lastSearchQuery = '';
}

function performSearch(query: string): boolean {
  clearSearchHighlights();
  if (!query.trim()) return false;

  const walker = document.createTreeWalker(viewerContent, NodeFilter.SHOW_TEXT, null);
  const textNodes: Text[] = [];
  let node: Node | null;

  while ((node = walker.nextNode())) {
    if (node.nodeValue && node.nodeValue.toLowerCase().includes(query.toLowerCase())) {
      textNodes.push(node as Text);
    }
  }

  if (textNodes.length === 0) return false;

  textNodes.forEach((textNode) => {
    const text = textNode.nodeValue || '';
    const lowerText = text.toLowerCase();
    const lowerQuery = query.toLowerCase();

    const fragment = document.createDocumentFragment();
    let lastIdx = 0;
    let matchIndex = lowerText.indexOf(lowerQuery);

    while (matchIndex !== -1) {
      if (matchIndex > lastIdx) {
        fragment.appendChild(document.createTextNode(text.substring(lastIdx, matchIndex)));
      }

      const mark = document.createElement('mark');
      mark.className = 'pico-highlight';
      mark.textContent = text.substring(matchIndex, matchIndex + query.length);

      fragment.appendChild(mark);
      searchMatches.push(mark);

      lastIdx = matchIndex + query.length;
      matchIndex = lowerText.indexOf(lowerQuery, lastIdx);
    }

    if (lastIdx < text.length) {
      fragment.appendChild(document.createTextNode(text.substring(lastIdx)));
    }

    if (textNode.parentNode) {
      textNode.parentNode.replaceChild(fragment, textNode);
    }
  });

  lastSearchQuery = query;
  return searchMatches.length > 0;
}

function jumpToMatch(index: number) {
  if (searchMatches.length === 0) return;

  searchMatches.forEach((m, i) => {
    if (i === index) {
      m.classList.add('pico-highlight-active');
    } else {
      m.classList.remove('pico-highlight-active');
    }
  });

  searchMatches[index].scrollIntoView({ block: 'center', behavior: 'smooth' });
}

function openViewer(
  content: string,
  filename: string,
  options: OpenViewerOptions = { mode: 'nano' }
) {
  const { mode, imageMode = mode === 'nano' ? 'retro' : 'standard', pushHistory = true } =
    options;

  inViewerMode = true;
  commandInput.blur();
  clearSearchHighlights();

  viewerContainer.dataset.mode = mode;
  viewerContainer.dataset.imageMode = imageMode;
  viewerContent.innerHTML = content;
  viewerFilename.textContent = `File: ${filename}`;
  viewerStatus.textContent = '';

  if (pushHistory) {
    setUrlHash(fileToHashPath(filename, mode), 'push');
  }

  viewerContainer.classList.remove('hidden');
  viewerContentWrapper.scrollTop = 0;
  requestAnimationFrame(() => {
    viewerContentWrapper.scrollTop = 0;
  });
}

function closeViewer() {
  clearSearchHighlights();
  inViewerMode = false;
  viewerContainer.classList.add('hidden');

  if (viewerExitDir !== null) {
    pwd = viewerExitDir;
    updatePrompt();
    viewerExitDir = null;
  }

  setUrlHash(dirToHashPath(pwd));
  commandInput.focus();
}

const viewerRenderFooter = document.getElementById('viewer-render-footer')!;
viewerRenderFooter.addEventListener('click', () => {
  if (inViewerMode) {
    closeViewer();
  }
});

const viewerFooter = document.getElementById('viewer-footer')!;

function openSearchPrompt() {
  viewerStatus.innerHTML = `Search: <input type="text" id="viewer-search-input" autocomplete="off" spellcheck="false" style="background:transparent; color:#fff; border:none; outline:none; font-family:inherit; font-size:inherit; width: 60%;">`;

  const searchInput = document.getElementById('viewer-search-input') as HTMLInputElement;

  searchInput.addEventListener('keydown', (searchEvent) => {
    searchEvent.stopPropagation();

    if (searchEvent.key === 'Enter') {
      const query = searchInput.value;

      if (query) {
        if (query === lastSearchQuery && searchMatches.length > 0) {
          currentMatchIndex = (currentMatchIndex + 1) % searchMatches.length;
          jumpToMatch(currentMatchIndex);
          viewerStatus.textContent = `Search: "${query}" [Match ${currentMatchIndex + 1} of ${searchMatches.length}]`;
        } else {
          const found = performSearch(query);
          if (found) {
            currentMatchIndex = 0;
            jumpToMatch(0);
            viewerStatus.textContent = `Search: "${query}" [Match 1 of ${searchMatches.length}]`;
          } else {
            viewerStatus.textContent = `[ Not found: "${query}" ]`;
          }
        }
      } else {
        clearSearchHighlights();
        viewerStatus.textContent = '';
      }
    } else if (searchEvent.key === 'Escape') {
      clearSearchHighlights();
      viewerStatus.textContent = '';
    }
  });

  searchInput.focus();
}

function handlePicoKeyAction(rawKey: string): boolean {
  const key = rawKey.toLowerCase();
  const activeKeys = ['x', 'g', 'y', 'v', 'c', 'w', 'f'];
  const inactiveKeys = ['o', 'r', 'k', 'j', 'u', 't'];

  if (!activeKeys.includes(key) && !inactiveKeys.includes(key)) {
    return false;
  }

  if (key === 'x') {
    closeViewer();
  } else if (key === 'g') {
    viewerStatus.textContent = 'Help: Use ^X to exit, ^W to search, ^Y/^V to scroll.';
  } else if (key === 'y') {
    viewerContentWrapper.scrollTop -= viewerContentWrapper.clientHeight;
    viewerStatus.textContent = '';
  } else if (key === 'v') {
    viewerContentWrapper.scrollTop += viewerContentWrapper.clientHeight;
    viewerStatus.textContent = '';
  } else if (key === 'c') {
    const maxScroll = Math.max(
      1,
      viewerContentWrapper.scrollHeight - viewerContentWrapper.clientHeight
    );
    const pct = Math.round((viewerContentWrapper.scrollTop / maxScroll) * 100);
    viewerStatus.textContent = `Current Position: ${pct}% of document`;
  } else if (key === 'w' || key === 'f') {
    if (searchMatches.length > 0) {
      currentMatchIndex = (currentMatchIndex + 1) % searchMatches.length;
      jumpToMatch(currentMatchIndex);
      viewerStatus.textContent = `Search: "${lastSearchQuery}" [Match ${currentMatchIndex + 1} of ${searchMatches.length}]`;
      return true;
    }
    openSearchPrompt();
  } else if (inactiveKeys.includes(key)) {
    viewerStatus.textContent = `[ ^${key.toUpperCase()} is disabled in read-only web mode ]`;
  }

  return true;
}

viewerFooter.addEventListener('click', (e) => {
  if (!inViewerMode) return;
  const shortcutEl = (e.target as HTMLElement).closest('[data-pico-key]') as HTMLElement | null;
  if (shortcutEl?.dataset.picoKey) {
    e.stopPropagation();
    handlePicoKeyAction(shortcutEl.dataset.picoKey);
  }
});

// Build shared execution context for all modular commands
const commandContext: CommandContext = {
  vfs: VFS,
  getPwd: () => pwd,
  setPwd: (newPwd: string) => {
    pwd = newPwd;
    updatePrompt();
    if (!isApplyingHashRoute) {
      setUrlHash(dirToHashPath(pwd), 'push');
    }
  },
  resolvePath,
  printText,
  printHTML,
  clearTerminal: () => {
    terminalOutput.innerHTML = '';
  },
  openViewer,
  runCommand: (rawCmd: string) => {
    executeRawCommand(rawCmd);
  },
  commands: COMMAND_REGISTRY,
};

function executeRawCommand(rawInput: string) {
  const trimmed = rawInput.trim();
  if (!trimmed) return;

  commandHistory.push(trimmed);
  historyIndex = -1;

  printExecutedCommand(trimmed);

  const [cmdName, ...args] = trimmed.split(/\s+/);
  const command = COMMAND_REGISTRY[cmdName.toLowerCase()];

  if (command) {
    command.execute(args, commandContext);
  } else {
    printText(`command not found: ${cmdName} (type 'help' for available commands)`);
  }

  terminalContainer.scrollTop = terminalContainer.scrollHeight;
}

// Display welcome banner immediately on terminal startup
if (welcomeMessage) {
  printText(welcomeMessage);
}

// Handle initial URL hash if present, or initialize to #/~
if (window.location.hash) {
  applyHashRoute(window.location.hash);
} else {
  setUrlHash('#/~', 'replace');
}

const onRouteChange = () => {
  if (!isApplyingHashRoute) {
    applyHashRoute(window.location.hash);
  }
};

window.addEventListener('hashchange', onRouteChange);
window.addEventListener('popstate', onRouteChange);

// Autocomplete Helper Logic
function handleTabAutocomplete() {
  const inputVal = commandInput.value;
  const parts = inputVal.split(' ');

  // 1. Autocomplete initial command name
  if (parts.length === 1) {
    const query = parts[0].toLowerCase();
    const matches = PRIMARY_COMMAND_NAMES.filter((cmd) => cmd.startsWith(query));

    if (matches.length === 1) {
      commandInput.value = `${matches[0]} `;
    } else if (matches.length > 1) {
      printExecutedCommand(inputVal);
      printText(matches.join('  '));
    }
    return;
  }

  // 2. Autocomplete command names for `man <cmd>`
  if (parts.length === 2 && parts[0].toLowerCase() === 'man') {
    const query = parts[1].toLowerCase();
    const matches = PRIMARY_COMMAND_NAMES.filter((cmd) => cmd.startsWith(query));

    if (matches.length === 1) {
      commandInput.value = `man ${matches[0]} `;
    } else if (matches.length > 1) {
      printExecutedCommand(inputVal);
      printText(matches.join('  '));
    }
    return;
  }

  // 3. Autocomplete file/directory paths
  if (parts.length >= 2) {
    const cmd = parts[0];
    const rawArg = parts[1];
    const lastSlash = rawArg.lastIndexOf('/');

    let searchDir = pwd;
    let query = rawArg;

    if (lastSlash !== -1) {
      searchDir = resolvePath(rawArg.substring(0, lastSlash));
      query = rawArg.substring(lastSlash + 1);
    }

    const currentNode = VFS[searchDir];

    if (currentNode && currentNode.type === 'dir' && currentNode.children) {
      const matches = currentNode.children.filter((child) => child.startsWith(query));

      if (matches.length === 1) {
        const match = matches[0];
        const fullMatchPath = resolvePath(`${searchDir}/${match}`);
        const isDir = VFS[fullMatchPath]?.type === 'dir';
        const prefix = lastSlash !== -1 ? rawArg.substring(0, lastSlash + 1) : '';
        const suffix = isDir ? '/' : ' ';

        commandInput.value = `${cmd} ${prefix}${match}${suffix}`;
      } else if (matches.length > 1) {
        printExecutedCommand(inputVal);
        printText(matches.join('  '));
      }
    }
  }
}

// Clickable terminal items (for mobile & desktop tap navigation) + focus management
terminalContainer.addEventListener('click', (e) => {
  if (inViewerMode) return;

  const target = e.target as HTMLElement;
  const clickable = target.closest('[data-cmd]') as HTMLElement | null;

  if (clickable && clickable.dataset.cmd) {
    e.stopPropagation();
    executeRawCommand(clickable.dataset.cmd);
    return;
  }

  if (window.getSelection()?.toString() === '') {
    commandInput.focus();
  }
});

// Terminal Key Listener
commandInput.addEventListener('keydown', (e) => {
  if (inViewerMode) {
    e.preventDefault();
    return;
  }

  if (e.key === 'Tab') {
    e.preventDefault();
    handleTabAutocomplete();
    return;
  }

  if (e.key === 'ArrowUp') {
    e.preventDefault();
    if (commandHistory.length === 0) return;

    if (historyIndex === -1) {
      historyIndex = commandHistory.length - 1;
    } else if (historyIndex > 0) {
      historyIndex--;
    }

    commandInput.value = commandHistory[historyIndex];
    setTimeout(() => {
      commandInput.selectionStart = commandInput.selectionEnd = commandInput.value.length;
    }, 0);
    return;
  }

  if (e.key === 'ArrowDown') {
    e.preventDefault();
    if (historyIndex === -1) return;

    if (historyIndex < commandHistory.length - 1) {
      historyIndex++;
      commandInput.value = commandHistory[historyIndex];
    } else {
      historyIndex = -1;
      commandInput.value = '';
    }
    return;
  }

  if (e.key === 'Enter') {
    const rawInput = commandInput.value;
    commandInput.value = '';
    executeRawCommand(rawInput);
  }
});

// Window Key Listener for Viewer Commands
window.addEventListener(
  'keydown',
  (e) => {
    if (!inViewerMode) return;

    if (e.ctrlKey) {
      const key = e.key.toLowerCase();
      const activeKeys = ['x', 'g', 'y', 'v', 'c', 'w', 'f'];
      const inactiveKeys = ['o', 'r', 'k', 'j', 'u', 't'];

      if (activeKeys.includes(key) || inactiveKeys.includes(key)) {
        e.preventDefault();
        e.stopPropagation();

        if (key === 'x') {
          closeViewer();
        } else if (key === 'g') {
          viewerStatus.textContent = 'Help: Use ^X to exit, ^W to search, ^Y/^V to scroll.';
        } else if (key === 'y') {
          viewerContentWrapper.scrollTop -= viewerContentWrapper.clientHeight;
          viewerStatus.textContent = '';
        } else if (key === 'v') {
          viewerContentWrapper.scrollTop += viewerContentWrapper.clientHeight;
          viewerStatus.textContent = '';
        } else if (key === 'c') {
          const maxScroll = Math.max(
            1,
            viewerContentWrapper.scrollHeight - viewerContentWrapper.clientHeight
          );
          const pct = Math.round((viewerContentWrapper.scrollTop / maxScroll) * 100);
          viewerStatus.textContent = `Current Position: ${pct}% of document`;
        } else if (key === 'w' || key === 'f') {
          if (searchMatches.length > 0) {
            currentMatchIndex = (currentMatchIndex + 1) % searchMatches.length;
            jumpToMatch(currentMatchIndex);
            viewerStatus.textContent = `Search: "${lastSearchQuery}" [Match ${currentMatchIndex + 1} of ${searchMatches.length}]`;
            return;
          }

          viewerStatus.innerHTML = `Search: <input type="text" id="viewer-search-input" autocomplete="off" spellcheck="false" style="background:transparent; color:#fff; border:none; outline:none; font-family:inherit; font-size:inherit; width: 60%;">`;

          const searchInput = document.getElementById('viewer-search-input') as HTMLInputElement;

          searchInput.addEventListener('keydown', (searchEvent) => {
            searchEvent.stopPropagation();

            if (searchEvent.key === 'Enter') {
              const query = searchInput.value;

              if (query) {
                if (query === lastSearchQuery && searchMatches.length > 0) {
                  currentMatchIndex = (currentMatchIndex + 1) % searchMatches.length;
                  jumpToMatch(currentMatchIndex);
                  viewerStatus.textContent = `Search: "${query}" [Match ${currentMatchIndex + 1} of ${searchMatches.length}]`;
                } else {
                  const found = performSearch(query);
                  if (found) {
                    currentMatchIndex = 0;
                    jumpToMatch(0);
                    viewerStatus.textContent = `Search: "${query}" [Match 1 of ${searchMatches.length}]`;
                  } else {
                    viewerStatus.textContent = `[ Not found: "${query}" ]`;
                  }
                }
              } else {
                clearSearchHighlights();
                viewerStatus.textContent = '';
              }
            } else if (searchEvent.key === 'Escape') {
              clearSearchHighlights();
              viewerStatus.textContent = '';
            }
          });

          searchInput.focus();
        } else if (inactiveKeys.includes(key)) {
          viewerStatus.textContent = `[ ^${key.toUpperCase()} is disabled in read-only web mode ]`;
        }
        return;
      }
    }

    if (e.key === 'Escape' || e.key === 'q') {
      closeViewer();
    }
  },
  true
);