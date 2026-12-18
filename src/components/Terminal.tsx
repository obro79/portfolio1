import React, { useState, useRef, useEffect, KeyboardEvent } from 'react';
import dynamic from 'next/dynamic';
import { resolvePath, getNode, listDirectory, FileSystemNode } from '../data/filesystem';
import { profile } from '../data/profile';
import { findProject, projects, Project } from '../data/projects';

// Dynamic import to prevent SSR issues with StackBlitz
const StackBlitzEmbed = dynamic(() => import('./StackBlitzEmbed'), { ssr: false });

interface TerminalLine {
  type: 'input' | 'output' | 'error' | 'success' | 'ascii';
  content: string | React.ReactElement;
  resumeDownload?: boolean;
}

// Snake game types
type Direction = 'UP' | 'DOWN' | 'LEFT' | 'RIGHT';
type Position = { x: number; y: number };

interface SnakeGameState {
  snake: Position[];
  food: Position;
  direction: Direction;
  score: number;
  gameOver: boolean;
  started: boolean;
}

const BOARD_WIDTH = 20;
const BOARD_HEIGHT = 10;

const createInitialSnakeState = (): SnakeGameState => ({
  snake: [
    { x: 5, y: 5 },
    { x: 4, y: 5 },
    { x: 3, y: 5 },
  ],
  food: { x: 15, y: 5 },
  direction: 'RIGHT',
  score: 0,
  gameOver: false,
  started: false,
});

const ASCII_NAME = ` ██████╗ ██╗    ██╗███████╗███╗   ██╗    ███████╗██╗███████╗██╗  ██╗███████╗██████╗
██╔═══██╗██║    ██║██╔════╝████╗  ██║    ██╔════╝██║██╔════╝██║  ██║██╔════╝██╔══██╗
██║   ██║██║ █╗ ██║█████╗  ██╔██╗ ██║    █████╗  ██║███████╗███████║█████╗  ██████╔╝
██║   ██║██║███╗██║██╔══╝  ██║╚██╗██║    ██╔══╝  ██║╚════██║██╔══██║██╔══╝  ██╔══██╗
╚██████╔╝╚███╔███╔╝███████╗██║ ╚████║    ██║     ██║███████║██║  ██║███████╗██║  ██║
 ╚═════╝  ╚══╝╚══╝ ╚══════╝╚═╝  ╚═══╝    ╚═╝     ╚═╝╚══════╝╚═╝  ╚═╝╚══════╝╚═╝  ╚═╝`;

function CommandExamples({ rows, help = false }: { rows: [string, string][]; help?: boolean }) {
  return (
    <dl className={help ? 'terminal-examples terminal-examples-help' : 'terminal-examples'}>
      {rows.map(([command, description]) => (
        <div key={command}>
          <dt>{command}</dt>
          <dd>{description}</dd>
        </div>
      ))}
    </dl>
  );
}

const WELCOME = (
  <div className="terminal-guide">
    <p>Welcome to {profile.name}&apos;s interactive terminal portfolio.</p>
    <p><strong>Try these:</strong></p>
    <CommandExamples rows={[
      ['projects', 'Browse backend and infrastructure work'],
      ['open flux', 'Inspect a project in the TUI preview'],
      ['code echome', 'Open source in a StackBlitz sandbox'],
      ['run flux', 'Replay a pipeline trace'],
      ['neofetch', 'System info, terminal-style'],
    ]} />
    <p>
      Switch to Portfolio view (top right) for projects, experience, and contact.<br />
      Type &apos;help&apos; for the full command list.
    </p>
  </div>
);

// Helper function to convert URLs in text to clickable links
function linkifyText(text: string): (string | React.ReactElement)[] {
  const urlRegex = /(https?:\/\/[^\s]+)/g;
  const parts = text.split(urlRegex);

  return parts.map((part, index) => {
    if (part.match(urlRegex)) {
      return (
        <a
          key={index}
          href={part}
          target="_blank"
          rel="noopener noreferrer"
          onClick={(e) => e.stopPropagation()}
          className="terminal-link"
        >
          {part}
        </a>
      );
    }
    return part;
  });
}

const COMMANDS = [
  'help', 'clear', 'pwd', 'ls', 'cd', 'cat', 'whoami', 'contact',
  'mailto', 'sudo', 'echo', 'date', 'neofetch', 'npm', 'nrd',
  'history', 'tree', 'git', 'fortune', 'cowsay', 'snake', 'coffee',
  'sl', 'rm', 'vim', 'vi', 'nano', 'exit', 'theme', 'run', 'resume', 'make',
  'projects', 'open', 'code', 'sandbox', 'demo', 'skills', 'experience',
];

const HELP = (
  <div className="terminal-guide">
    <p><strong>COOL STUFF</strong></p>
    <CommandExamples help rows={[
      ['projects', 'Browse project files'],
      ['open <project>', 'Select project'],
      ['code <project>', 'Open source sandbox'],
      ['demo <project>', 'Run or open demo'],
      ['run flux', 'Pipeline trace'],
      ['run cortex', 'Backend validation trace'],
      ['run recruit', 'Application pipeline trace'],
      ['neofetch', 'System info'],
      ['theme <name>', 'Switch theme'],
      ['git log', 'GitHub activity'],
    ]} />
    <p><strong>NAVIGATE</strong><br />ls / cd / cat / pwd / tree</p>
    <p><strong>PORTFOLIO</strong><br />whoami  contact  resume  skills</p>
    <p><strong>ALL COMMANDS</strong><br />{COMMANDS.join('  ')}</p>
    <p><strong>SHORTCUTS:</strong> Tab autocomplete | Up/Down history | Ctrl+L clear | Ctrl+C cancel</p>
  </div>
);

const themes = ['default', 'dracula', 'gruvbox', 'solarized'];
const demoTargets = projects.filter(p => p.terminalDemo).map(p => p.id);
const isAccent = (value: string) => /^#?[a-z0-9]+$/i.test(value) && CSS.supports('color', value);

const directions = new Map<string, Direction>([
  ['arrowup', 'UP'], ['w', 'UP'], ['arrowdown', 'DOWN'], ['s', 'DOWN'],
  ['arrowleft', 'LEFT'], ['a', 'LEFT'], ['arrowright', 'RIGHT'], ['d', 'RIGHT'],
]);
const opposite: Record<Direction, Direction> = { UP: 'DOWN', DOWN: 'UP', LEFT: 'RIGHT', RIGHT: 'LEFT' };

interface TerminalViewProps {
  onClose?: () => void;
  initialCommand?: string;
}

export default function TerminalView({ onClose, initialCommand }: TerminalViewProps) {
  const [lines, setLines] = useState<TerminalLine[]>([
    { type: 'ascii', content: ASCII_NAME },
    { type: 'output', content: WELCOME }
  ]);
  const [currentInput, setCurrentInput] = useState('');
  const [currentDir, setCurrentDir] = useState<string[]>([]);
  const [history, setHistory] = useState<string[]>([]);
  const [historyIndex, setHistoryIndex] = useState(-1);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [stackblitzProject, setStackblitzProject] = useState<Project | null>(null);
  const [theme, setTheme] = useState<string>('default');
  const [selectedProjectId, setSelectedProjectId] = useState(projects[0]?.id || 'flux');
  const draft = useRef('');
  const timers = useRef(new Set<number>());
  const activity = useRef<AbortController | null>(null);

  const schedule = (callback: () => void, delay: number) => {
    const id = window.setTimeout(() => {
      timers.current.delete(id);
      callback();
    }, delay);
    timers.current.add(id);
  };

  const cancelPending = () => {
    timers.current.forEach(id => window.clearTimeout(id));
    timers.current.clear();
    activity.current?.abort();
  };

  const clearTerminal = () => {
    cancelPending();
    setLines([]);
  };

  // Snake game state
  const [isPlayingSnake, setIsPlayingSnake] = useState(false);
  const [snakeGame, setSnakeGame] = useState<SnakeGameState>(createInitialSnakeState());
  const snakeDirectionRef = useRef<Direction>('RIGHT');
  const boardRef = useRef<HTMLDivElement>(null);

  const inputRef = useRef<HTMLInputElement>(null);
  const outputRef = useRef<HTMLDivElement>(null);
  const containerRef = useRef<HTMLDivElement>(null);

  const toggleFullscreen = () => {
    if (!document.fullscreenElement && containerRef.current?.requestFullscreen && !isFullscreen) {
      containerRef.current.requestFullscreen().then(() => {
        setIsFullscreen(true);
      }).catch(() => {
        // Fallback: just maximize the container
        setIsFullscreen(!isFullscreen);
      });
    } else if (document.fullscreenElement) {
      document.exitFullscreen().then(() => {
        setIsFullscreen(false);
      });
    } else {
      setIsFullscreen(!isFullscreen);
    }
  };

  useEffect(() => {
    const syncFullscreen = () => setIsFullscreen(Boolean(document.fullscreenElement));
    document.addEventListener('fullscreenchange', syncFullscreen);
    return () => document.removeEventListener('fullscreenchange', syncFullscreen);
  }, []);

  // Snake game functions
  const spawnFood = (snake: Position[]): Position => {
    let newFood: Position;
    do {
      newFood = {
        x: Math.floor(Math.random() * BOARD_WIDTH),
        y: Math.floor(Math.random() * BOARD_HEIGHT),
      };
    } while (snake.some(seg => seg.x === newFood.x && seg.y === newFood.y));
    return newFood;
  };

  const startSnakeGame = () => {
    const initialState = createInitialSnakeState();
    setSnakeGame(initialState);
    snakeDirectionRef.current = 'RIGHT';
    setIsPlayingSnake(true);
  };

  const endSnakeGame = () => {
    setIsPlayingSnake(false);
    addLine('output', `Game Over! Final score: ${snakeGame.score}`);
  };

  const updateSnakeGame = () => {
    setSnakeGame(prev => {
      if (prev.gameOver || !prev.started) return prev;

      const head = prev.snake[0];
      const direction = snakeDirectionRef.current;

      let newHead: Position;
      switch (direction) {
        case 'UP':
          newHead = { x: head.x, y: head.y - 1 };
          break;
        case 'DOWN':
          newHead = { x: head.x, y: head.y + 1 };
          break;
        case 'LEFT':
          newHead = { x: head.x - 1, y: head.y };
          break;
        case 'RIGHT':
          newHead = { x: head.x + 1, y: head.y };
          break;
      }

      // Check wall collision
      if (newHead.x < 0 || newHead.x >= BOARD_WIDTH ||
          newHead.y < 0 || newHead.y >= BOARD_HEIGHT) {
        return { ...prev, gameOver: true };
      }

      // Check self collision
      if (prev.snake.slice(0, -1).some(seg => seg.x === newHead.x && seg.y === newHead.y)) {
        return { ...prev, gameOver: true };
      }

      const newSnake = [newHead, ...prev.snake];
      let newFood = prev.food;
      let newScore = prev.score;

      // Check food collision
      if (newHead.x === prev.food.x && newHead.y === prev.food.y) {
        newScore += 10;
        if (newSnake.length === BOARD_WIDTH * BOARD_HEIGHT) {
          return { ...prev, snake: newSnake, score: newScore, gameOver: true };
        }
        newFood = spawnFood(newSnake);
      } else {
        newSnake.pop(); // Remove tail if no food eaten
      }

      return {
        ...prev,
        snake: newSnake,
        food: newFood,
        score: newScore,
        direction,
      };
    });
  };

  const renderSnakeBoard = (): string => {
    const board: string[][] = [];

    // Initialize empty board
    for (let y = 0; y < BOARD_HEIGHT; y++) {
      board[y] = [];
      for (let x = 0; x < BOARD_WIDTH; x++) {
        board[y][x] = ' ';
      }
    }

    // Place food
    board[snakeGame.food.y][snakeGame.food.x] = '◆';

    // Place snake
    snakeGame.snake.forEach((seg, i) => {
      if (seg.y >= 0 && seg.y < BOARD_HEIGHT && seg.x >= 0 && seg.x < BOARD_WIDTH) {
        board[seg.y][seg.x] = i === 0 ? '●' : '○';
      }
    });

    // Build board string with border
    const topBorder = '┌' + '─'.repeat(BOARD_WIDTH) + '┐';
    const bottomBorder = '└' + '─'.repeat(BOARD_WIDTH) + '┘';

    const rows = board.map(row => '│' + row.join('') + '│');

    const instructions = snakeGame.started
      ? (snakeGame.gameOver ? 'GAME OVER! Press any key to exit' : 'Arrows/WASD · Esc to quit')
      : 'Press any key · Esc to quit';

    return [
      '',
      '  🐍 SNAKE',
      '',
      topBorder,
      ...rows,
      bottomBorder,
      '',
      `  Score: ${snakeGame.score}`,
      `  ${instructions}`,
      '',
    ].join('\n');
  };

  // Snake game loop effect
  useEffect(() => {
    if (isPlayingSnake && snakeGame.started && !snakeGame.gameOver) {
      const timer = setInterval(updateSnakeGame, 150);
      return () => clearInterval(timer);
    }
  }, [isPlayingSnake, snakeGame.started, snakeGame.gameOver]);

  useEffect(() => {
    if (outputRef.current) {
      outputRef.current.scrollTop = outputRef.current.scrollHeight;
    }
  }, [lines, stackblitzProject, isPlayingSnake]);

  useEffect(() => {
    if (isPlayingSnake) boardRef.current?.focus();
    else inputRef.current?.focus();
  }, [isPlayingSnake, stackblitzProject]);

  useEffect(() => {
    try {
      const saved = localStorage.getItem('terminal-theme');
      if (saved && themes.includes(saved)) setTheme(saved);
      const accent = localStorage.getItem('terminal-accent');
      if (accent && isAccent(accent)) document.documentElement.style.setProperty('--accent', accent);
    } catch {
      // A private session can still use the terminal without saved settings.
    }
    return () => {
      document.documentElement.removeAttribute('data-theme');
      document.documentElement.style.removeProperty('--accent');
    };
  }, []);

  useEffect(() => {
    if (initialCommand) schedule(() => executeCommand(initialCommand), 0);
    return cancelPending;
  }, [initialCommand]);

  useEffect(() => {
    if (theme === 'default') {
      document.documentElement.removeAttribute('data-theme');
    } else {
      document.documentElement.setAttribute('data-theme', theme);
    }
    try {
      localStorage.setItem('terminal-theme', theme);
    } catch {
      // Keep the theme for this session when storage is unavailable.
    }
  }, [theme]);

  const handleSnakeKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    if (event.key === 'Tab' || event.metaKey || event.altKey) return;
    event.preventDefault();
    if (snakeGame.gameOver || event.key === 'Escape' || (event.ctrlKey && event.key === 'c')) {
      endSnakeGame();
      return;
    }
    if (!snakeGame.started) setSnakeGame(prev => ({ ...prev, started: true }));
    const direction = directions.get(event.key.toLowerCase());
    if (direction && direction !== opposite[snakeGame.direction]) snakeDirectionRef.current = direction;
  };

  const currentPath = ['~', ...currentDir].join('/');
  const prompt = `visitor@${profile.host}:${currentPath}$ `;

  const addLine = (type: TerminalLine['type'], content: TerminalLine['content']) => {
    setLines(prev => [...prev, { type, content }]);
  };

  const selectedProject = projects.find(project => project.id === selectedProjectId) || projects[0];

  const showProject = (project: Project) => {
    const content = getNode(['projects', project.slug])?.content;
    if (content) addLine('output', `projects/${project.slug}\n${content}`);
  };

  const listProjects = () => {
    const rows = projects.map(project => {
      const marker = project.id === selectedProjectId ? '>' : ' ';
      const tags = project.categories.filter(cat => cat !== 'highlighted').slice(0, 2).join(',');
      return `${marker} ${project.slug.padEnd(20)} ${project.role.padEnd(32)} ${tags}`;
    });
    addLine('output', `PROJECTS
  FILE                 ROLE                             TAGS
  ${'─'.repeat(72)}
${rows.join('\n')}

Use: open <project>, cat projects/<project>.md, code <project>, demo <project>`);
  };

  const selectProject = (command: string, query?: string): Project | null => {
    const project = findProject(query);
    if (!project) {
      addLine('error', `${command}: project '${query || ''}' not found. Try: projects`);
      return null;
    }
    setSelectedProjectId(project.id);
    if (command === 'open') showProject(project);
    return project;
  };

  const openProjectSandbox = (project: Project) => {
    if (project.stackblitz) {
      addLine('success', `Launching StackBlitz sandbox for ${project.title}...`);
      setStackblitzProject(project);
      return;
    }

    if (project.links.github) {
      addLine('output', `${project.title} does not have an embedded sandbox yet.`);
      addLine('success', `Opening source: ${project.links.github}`);
      window.open(project.links.github, '_blank', 'noopener,noreferrer');
      return;
    }

    addLine('error', `code: no source configured for ${project.title}`);
  };

  const suggestCommand = (cmd: string): string | null => {
    let best = '';
    let bestScore = 0;
    for (const candidate of COMMANDS) {
      let score = 0;
      for (let i = 0; i < Math.min(cmd.length, candidate.length); i++) {
        if (cmd[i] === candidate[i]) score++;
      }
      if (candidate.includes(cmd) || cmd.includes(candidate)) score += 2;
      if (score > bestScore) {
        best = candidate;
        bestScore = score;
      }
    }
    return bestScore >= 2 ? best : null;
  };

  // Get project from current directory
  const getCurrentProject = (): Project | null => {
    // Check if we're in a project directory: projects/<project-id>
    if (currentDir[0] === 'projects' && currentDir.length >= 2) {
      const projectId = currentDir[1];
      return projects.find(p => p.id === projectId) || null;
    }
    return null;
  };

  // Handle npm run dev command
  const handleNpmRunDev = () => {
    const project = getCurrentProject();

    if (!project) {
      addLine('error', 'npm ERR! Missing script: "dev"');
      addLine('error', 'npm ERR! Navigate to a project directory first: cd projects/<project-name>');
      return;
    }

    if (!project.stackblitz) {
      // No StackBlitz config, open demo URL if available
      if (project.links.demo) {
        addLine('output', `> ${project.title}@1.0.0 dev`);
        addLine('output', '> next dev');
        addLine('output', '');
        addLine('success', `Starting development server...`);
        addLine('output', `Opening ${project.links.demo}`);
        window.open(project.links.demo, '_blank', 'noopener,noreferrer');
      } else {
        addLine('error', `npm ERR! No dev server configured for ${project.title}`);
        addLine('output', 'Try: cat README.md or code <project> for more information');
      }
      return;
    }

    openProjectSandbox(project);
  };

  // Build tree output for directory
  const buildTree = (node: FileSystemNode, prefix = ''): string => {
    if (!node.children) return node.name;
    const children = Object.values(node.children);
    return node.name + '/' + children.map((child, index) => {
      const last = index === children.length - 1;
      const indent = prefix + (last ? '    ' : '│   ');
      return '\n' + prefix + (last ? '└── ' : '├── ') + buildTree(child, indent);
    }).join('');
  };

  const executeCommand = (input: string) => {
    const trimmed = input.trim();
    setCurrentInput('');
    setHistoryIndex(-1);
    if (!trimmed) return;

    // Add to history
    setHistory(prev => [...prev, trimmed]);

    // Show the command
    addLine('input', prompt + trimmed);

    // Parse command
    const parts = trimmed.split(/\s+/);
    const cmd = parts[0].toLowerCase();
    const args = parts.slice(1);

    switch (cmd) {
      case 'help':
        addLine('output', HELP);
        break;

      case 'clear':
        clearTerminal();
        break;

      case 'pwd':
        addLine('output', currentPath);
        break;

      case 'ls': {
        const targetPath = args[0] ? resolvePath(args[0], currentDir) : currentDir;
        const items = listDirectory(targetPath);
        if (items.length === 0) {
          const node = getNode(targetPath);
          if (!node) {
            addLine('error', `ls: cannot access '${args[0] || '.'}': No such file or directory`);
          } else if (node.type === 'file') {
            addLine('output', node.name);
          } else {
            addLine('output', '(empty directory)');
          }
        } else {
          // Simple formatting - show as directory listing
          const output = items.map(item => {
            const node = getNode([...targetPath, item]);
            return node?.type === 'directory' ? item + '/' : item;
          }).join('  ');
          addLine('output', output);
        }
        break;
      }

      case 'cd': {
        if (!args[0] || args[0] === '~') {
          setCurrentDir([]);
          break;
        }
        const newPath = resolvePath(args[0], currentDir);
        const node = getNode(newPath);
        if (!node) {
          addLine('error', `cd: no such file or directory: ${args[0]}`);
        } else if (node.type !== 'directory') {
          addLine('error', `cd: not a directory: ${args[0]}`);
        } else {
          setCurrentDir(newPath);
        }
        break;
      }

      case 'cat': {
        if (!args[0]) {
          addLine('error', 'cat: missing file operand');
          break;
        }
        const filePath = resolvePath(args[0], currentDir);
        const node = getNode(filePath);
        const project = findProject(args[0]);
        if (project && node?.type !== 'directory') setSelectedProjectId(project.id);
        if (!node && project) {
          showProject(project);
        } else if (!node) {
          addLine('error', `cat: ${args[0]}: No such file or directory`);
        } else if (node.type === 'directory') {
          addLine('error', `cat: ${args[0]}: Is a directory`);
        } else if (node.content) {
          addLine('output', node.content);
        }
        break;
      }

      case 'whoami':
      case 'experience':
      case 'skills':
      case 'contact':
      case 'resume': {
        const file = cmd === 'experience' ? ['experience', 'roles.log'] : [cmd === 'whoami' ? 'about.txt' : `${cmd}.txt`];
        const content = getNode(file)?.content;
        if (content) setLines(prev => [...prev, { type: 'output', content, resumeDownload: cmd === 'resume' }]);
        break;
      }

      case 'mailto':
        window.location.href = `mailto:${profile.email}`;
        addLine('success', 'Opening email client...');
        break;

      case 'sudo':
        if (args.join(' ').toLowerCase() === 'hire-owen') {
          addLine('success', `
╔═══════════════════════════════════════════════════════════════╗
║                                                               ║
║   🎉 ACCESS GRANTED 🎉                                         ║
║                                                               ║
║   Congratulations! You've discovered the secret command.      ║
║                                                               ║
║   Owen would love to work with you.                           ║
║   Email: ${profile.email}                               ║
║   LinkedIn: ${profile.linkedin.padEnd(48)}║
║                                                               ║
╚═══════════════════════════════════════════════════════════════╝
`);
        } else {
          addLine('error', `sudo: ${args[0] || '(missing command)'}: command not found`);
        }
        break;

      case 'echo':
        addLine('output', args.join(' '));
        break;

      case 'date':
        addLine('output', new Date().toString());
        break;

      case 'neofetch': {
        const hackathonCount = projects.filter(p => p.categories.includes('hackathon')).length;
        addLine('output', `
         .oOOo.         visitor@${profile.host}
        oO    Oo        ──────────────────────────
       oO      Oo       OS:         Portfolio OS v2.0
       oO      Oo       Host:       ${profile.host}
        oO    Oo        Kernel:     Next.js 15
         'oOOo'         Shell:      terminal.tsx
      .oOOOOOOOo.       Theme:      ${theme}
     oO          Oo     Uptime:     Since Jan 2025
                         ──────────────────────────
                         Role:       ${profile.role}
                         Location:   ${profile.location}
                         Education:  ${profile.education}
                         ──────────────────────────
                         Languages:  Python, TS, Java, C++, SQL
                         Backend:    FastAPI, Kafka, Postgres, Redis
                         Infra:      Docker, AWS, Terraform, Databricks
                         Projects:   ${projects.length}
                         Hackathons: ${hackathonCount} projects, 3x 1st place
                         ──────────────────────────
                         ████████████████████████
`);
        break;
      }

      case 'npm': {
        // Handle npm commands
        const npmCmd = args.join(' ').toLowerCase();
        if (npmCmd === 'run dev' || npmCmd === 'start') {
          handleNpmRunDev();
        } else if (npmCmd === 'install' || npmCmd === 'i') {
          addLine('output', 'Installing dependencies...');
          schedule(() => {
            addLine('success', `
added 847 packages in 3.2s

142 packages are looking for funding
  run \`npm fund\` for details
`);
          }, 500);
        } else {
          addLine('error', `npm: unknown command "${npmCmd}"`);
        }
        break;
      }

      case 'nrd': {
        // Shortcut for npm run dev
        handleNpmRunDev();
        break;
      }

      case 'projects':
        listProjects();
        break;

      case 'open': {
        selectProject(cmd, args[0]);
        break;
      }

      case 'code':
      case 'sandbox': {
        const project = selectProject(cmd, args[0] || selectedProjectId);
        if (project) openProjectSandbox(project);
        break;
      }

      case 'history': {
        const historyOutput = history.map((cmd, i) => `  ${i + 1}  ${cmd}`).join('\n');
        addLine('output', historyOutput || '(no command history)');
        break;
      }

      case 'tree': {
        const targetPath = args[0] ? resolvePath(args[0], currentDir) : currentDir;
        const targetNode = getNode(targetPath);
        if (!targetNode) {
          addLine('error', `tree: ${args[0] || '.'}: No such directory`);
        } else if (targetNode.type !== 'directory') {
          addLine('error', `tree: ${args[0]}: Not a directory`);
        } else {
          addLine('output', buildTree(targetNode));
        }
        break;
      }

      // Easter eggs
      case 'vim':
      case 'vi':
      case 'nano':
        addLine('output', `
~
~
~                    VIM - Vi IMproved
~
~                    You're now stuck in vim!
~                    Press :q to escape... or try
~                    :q!  :wq  :x  ZZ  (just kidding)
~
~                    Type 'exit' to return to safety.
~
`);
        break;

      case 'exit':
        addLine('success', 'Phew! You escaped vim. You\'re a true developer now.');
        break;

      case 'cowsay': {
        const message = args.join(' ') || 'Moo!';
        const border = '_'.repeat(message.length + 2);
        addLine('output', `
 ${border}
< ${message} >
 ${'-'.repeat(message.length + 2)}
        \\   ^__^
         \\  (oo)\\_______
            (__)\\       )\\/\\
                ||----w |
                ||     ||
`);
        break;
      }

      case 'sl': {
        addLine('output', `
      ====        ________                ___________
  _D _|  |_______/        \\__I_I_____===__|_________|
   |(_)---  |   H\\________/ |   |        =|___ ___|
   /     |  |   H  |  |     |   |         ||_| |_||
  |      |  |   H  |__--------------------| [___] |
  | ________|___H__/__|_____/[][]~\\_______|       |
  |/ |   |-----------I_____I [][] []  D   |=======|_
__/ =| o |=-~~\\  /~~\\  /~~\\  /~~\\ ____Y___________|__
 |/-=|___|=O=====O=====O=====O   |_____/~\\___/
  \\_/      \\__/  \\__/  \\__/  \\__/      \\_/

You've been hit by the steam locomotive! 🚂
`);
        break;
      }

      case 'rm': {
        if (args.join(' ').includes('-rf /') || args.join(' ').includes('-rf ~')) {
          addLine('error', `
rm: DANGER ZONE!

⚠️  WARNING: You are about to delete everything!

Just kidding, this is a simulated terminal.
Your files are safe... this time. 😈

Pro tip: Never run 'rm -rf /' on a real system.
`);
        } else {
          addLine('error', `rm: cannot remove '${args[0] || ''}': This is a read-only portfolio`);
        }
        break;
      }

      case 'theme': {
        const resetAccent = () => {
          document.documentElement.style.removeProperty('--accent');
          try { localStorage.removeItem('terminal-accent'); } catch { /* Storage unavailable. */ }
        };
        if (!args[0]) {
          addLine('output', `Current theme: ${theme}\nAvailable: ${themes.join(', ')}\n\nUsage:\n  theme <name>           Switch theme\n  theme accent <color>   Set custom accent color (hex or name)`);
        } else if (args[0] === 'accent') {
          const color = args[1];
          if (!color || !isAccent(color)) {
            addLine('error', 'Usage: theme accent <color>  (e.g. #ff6600, cyan, hotpink)');
          } else {
            document.documentElement.style.setProperty('--accent', color);
            try { localStorage.setItem('terminal-accent', color); } catch { /* Storage unavailable. */ }
            addLine('success', `Accent color set to '${color}'`);
          }
        } else if (args[0] === 'reset') {
          resetAccent();
          addLine('success', 'Accent color reset to theme default');
        } else if (themes.includes(args[0].toLowerCase())) {
          const newTheme = args[0].toLowerCase();
          setTheme(newTheme);
          resetAccent();
          addLine('success', `Theme changed to '${newTheme}'`);
        } else {
          addLine('error', `theme: '${args[0]}' not found. Available: ${themes.join(', ')}\nOr try: theme accent <color>`);
        }
        break;
      }

      case 'demo':
      case 'run': {
        const target = args[0] || (cmd === 'demo' ? selectedProjectId : undefined);
        const demoProject = findProject(target);
        if (!demoProject) {
          addLine('error', `${cmd}: ${target ? `unknown target '${target}'` : 'missing target'}. Try: ${demoTargets.map(id => 'run ' + id).join(', ')}`);
          break;
        }
        setSelectedProjectId(demoProject.id);
        if (!demoProject.terminalDemo) {
          if (cmd === 'demo' && demoProject.links.demo) {
            addLine('success', `Opening live demo for ${demoProject.title}...`);
            window.open(demoProject.links.demo, '_blank', 'noopener,noreferrer');
          } else {
            addLine('error', `${cmd}: no ${cmd === 'run' ? 'terminal ' : ''}demo for ${demoProject.title}`);
          }
          break;
        }
        cancelPending();
        if (demoProject.id !== 'flux') {
          addLine('ascii', `
  ╔═══════════════════════════════════════╗
  ║          ${demoProject.title.toUpperCase().padEnd(27)}║
  ╚═══════════════════════════════════════╝`);
          demoProject.visual.lines.forEach((line, index) => {
            schedule(() => addLine('output', line), (index + 1) * 350);
          });
          schedule(() => {
            if (demoProject.links.github) {
              addLine('output', `\n  GitHub: ${demoProject.links.github}`);
            }
          }, (demoProject.visual.lines.length + 1) * 350);
        } else {
          // Flux pipeline demo
          addLine('ascii', `
  ╔═══════════════════════════════════════╗
  ║          FLUX DATA PIPELINE           ║
  ╚═══════════════════════════════════════╝`);

          const steps: { delay: number; type: TerminalLine['type']; msg: string }[] = [
            { delay: 400, type: 'output', msg: '[compose] Starting postgres, redis, kafka, prometheus, grafana...' },
            { delay: 800, type: 'success', msg: '[compose] ✓ PostgreSQL    :5432  ready' },
            { delay: 1200, type: 'success', msg: '[compose] ✓ Redis         :6379  ready' },
            { delay: 1600, type: 'success', msg: '[compose] ✓ Kafka         :9092  topic=market_trades' },
            { delay: 2000, type: 'success', msg: '[api]     ✓ FastAPI       :8000  /health ok' },
            { delay: 2600, type: 'output', msg: '\n[ingest] Coinbase + Kraken adapters normalizing trades' },
            { delay: 3000, type: 'output', msg: `[trade] ${new Date().toISOString()} exchange=coinbase product=BTC-USD px=102438.12 qty=0.018` },
            { delay: 3300, type: 'output', msg: `[trade] ${new Date().toISOString()} exchange=kraken   product=ETH-USD px=3921.45 qty=0.420` },
            { delay: 3700, type: 'output', msg: '\n[kafka] Fan-out consumers: raw, candles, indicators' },
            { delay: 4100, type: 'output', msg: '  raw-consumer        committed offset 18,244  lag 0' },
            { delay: 4400, type: 'output', msg: '  ticker-consumer     wrote OHLCV candle -> postgres' },
            { delay: 4700, type: 'output', msg: '  indicator-consumer  wrote SMA/RSI/EMA -> redis' },
            { delay: 5200, type: 'output', msg: '\n[prometheus] scrape targets up: ingestion, consumer, api' },
            { delay: 5500, type: 'output', msg: '  api_latency_p95_ms=24  dlq_total=0  consumer_lag=0' },
            { delay: 6000, type: 'success', msg: '\n[smoke] GET /markets -> 200' },
            { delay: 6300, type: 'success', msg: '[smoke] GET /candles/BTC-USD/1m?exchange=demo -> 200' },
            { delay: 6600, type: 'success', msg: '[smoke] WS /indicators/BTC-USD -> streaming' },
            { delay: 7200, type: 'success', msg: '\n[pipeline] Status: healthy, observable, replay-safe' },
            { delay: 9000, type: 'output', msg: `\n  GitHub: ${demoProject.links.github}` },
          ];

          steps.forEach(step => {
            schedule(() => addLine(step.type, step.msg), step.delay);
          });
        }
        break;
      }

      case 'git': {
        if (args[0] === 'blame') {
          addLine('output', `
commit a1b2c3d (HEAD -> main)
Author: ${profile.name} <${profile.email}>
Date:   ${new Date().toDateString()}

    Made this awesome portfolio you're looking at right now

(Hint: If there's a bug, blame Owen. If it's good, also Owen.)
`);
        } else if (args[0] === 'status') {
          addLine('success', `
On branch main
Your branch is up to date with 'origin/main'.

nothing to commit, working tree clean

(This portfolio is always in a perfect state)
`);
        } else if (args[0] === 'log') {
          addLine('output', 'Fetching recent GitHub activity...');
          activity.current?.abort();
          const controller = new AbortController();
          activity.current = controller;
          fetch(`https://api.github.com/users/${profile.githubUsername}/events/public?per_page=10`, { signal: controller.signal })
            .then(res => {
              if (!res.ok) throw new Error(res.statusText);
              return res.json();
            })
            .then((events: any[]) => {
              if (controller.signal.aborted) return;
              const formatted = events.slice(0, 10).map(event => {
                const date = new Date(event.created_at).toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
                const repo = event.repo.name.replace(`${profile.githubUsername}/`, '');
                let action = event.type;
                if (event.type === 'PushEvent') {
                  const commits = event.payload?.commits?.length || 0;
                  action = commits ? `pushed ${commits} commit(s)` : 'pushed changes';
                } else if (event.type === 'CreateEvent') {
                  action = `created ${event.payload?.ref_type || 'ref'}`;
                } else if (event.type === 'PullRequestEvent') {
                  action = `${event.payload?.action || 'updated'} PR`;
                } else if (event.type === 'IssuesEvent') {
                  action = `${event.payload?.action || 'updated'} issue`;
                } else if (event.type === 'WatchEvent') {
                  action = 'starred';
                } else if (event.type === 'ForkEvent') {
                  action = 'forked';
                } else if (event.type === 'DeleteEvent') {
                  action = `deleted ${event.payload?.ref_type || 'ref'}`;
                }
                return `  ${date.padEnd(8)} ${action.padEnd(25)} ${repo}`;
              }).join('\n');

              const header = `  DATE     ACTION                    REPO\n  ${'─'.repeat(55)}`;
              addLine('output', header + '\n' + (formatted || '  No recent activity'));
            })
            .catch(() => {
              if (controller.signal.aborted) return;
              addLine('error', 'Failed to fetch GitHub activity. Try again later.');
            });
        } else {
          addLine('error', `git: '${args[0] || '(missing command)'}' is not available in this terminal`);
        }
        break;
      }

      case 'fortune':
        const fortunes = [
          '"The best way to predict the future is to invent it." - Alan Kay',
          '"Any sufficiently advanced technology is indistinguishable from magic." - Arthur C. Clarke',
          '"First, solve the problem. Then, write the code." - John Johnson',
          '"Debugging is twice as hard as writing the code." - Brian Kernighan',
          '"There are only two hard things in CS: cache invalidation and naming things." - Phil Karlton',
          '"Talk is cheap. Show me the code." - Linus Torvalds',
        ];
        addLine('output', fortunes[Math.floor(Math.random() * fortunes.length)]);
        break;

      case 'coffee':
      case 'make':
        if (cmd === 'make' && args[0] !== 'coffee') {
          addLine('error', `make: *** No rule to make target '${args[0] || 'nothing'}'. Stop.`);
        } else {
          addLine('output', `
    ( (
     ) )
  ........
  |      |]
  \\      /
   \`----'

☕ Here's your coffee! Now get back to coding.
`);
        }
        break;

      case 'snake':
        cancelPending();
        startSnakeGame();
        break;

      default:
        const suggestion = suggestCommand(cmd);
        addLine('error', `${cmd}: command not found.${suggestion ? ` Did you mean '${suggestion}'?` : ''} Type 'help' for available commands.`);
    }
  };

  const handleKeyDown = (e: KeyboardEvent<HTMLInputElement>) => {
    if (e.nativeEvent.isComposing) return;
    if (e.key === 'Enter') {
      // A cached sandbox can focus its Close button during this same keydown.
      e.preventDefault();
      executeCommand(currentInput);
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      if (history.length > 0) {
        if (historyIndex === -1) draft.current = currentInput;
        const newIndex = historyIndex < history.length - 1 ? historyIndex + 1 : historyIndex;
        setHistoryIndex(newIndex);
        setCurrentInput(history[history.length - 1 - newIndex] || '');
      }
    } else if (e.key === 'ArrowDown') {
      e.preventDefault();
      if (historyIndex > 0) {
        const newIndex = historyIndex - 1;
        setHistoryIndex(newIndex);
        setCurrentInput(history[history.length - 1 - newIndex] || '');
      } else if (historyIndex === 0) {
        setHistoryIndex(-1);
        setCurrentInput(draft.current);
      }
    } else if (e.key === 'Tab' && !e.shiftKey && currentInput) {
      e.preventDefault();
      const parts = currentInput.split(/\s+/);
      const lastPart = parts[parts.length - 1] || '';

      const command = parts[0].toLowerCase();
      let matches: string[];
      if (parts.length === 1) {
        matches = COMMANDS.filter(name => name.startsWith(lastPart));
      } else if (['open', 'code', 'sandbox', 'demo', 'run'].includes(command)) {
        const candidates = command === 'run' ? demoTargets : projects
          .filter(p => command !== 'demo' || p.terminalDemo || p.links.demo)
          .map(p => p.id);
        matches = candidates.filter(id => id.startsWith(lastPart));
      } else {
        const base = lastPart.slice(0, lastPart.lastIndexOf('/') + 1);
        const dir = resolvePath(base, currentDir);
        matches = listDirectory(dir).flatMap(name => {
          const path = base + name;
          if (!path.startsWith(lastPart)) return [];
          const isDir = getNode([...dir, name])?.type === 'directory';
          if (command === 'cd' && !isDir) return [];
          return [path + (isDir ? '/' : '')];
        });
      }
      if (matches.length === 0) return;
      let completion = matches[0];
      if (matches.length > 1) {
        addLine('output', matches.join('  '));
        while (!matches.every(name => name.startsWith(completion))) {
          completion = completion.slice(0, -1);
        }
      } else if (parts.length === 1) {
        completion += ' ';
      }
      parts[parts.length - 1] = completion;
      setCurrentInput(parts.join(' '));
    } else if (e.key === 'l' && e.ctrlKey) {
      e.preventDefault();
      clearTerminal();
    } else if (e.key === 'c' && e.ctrlKey) {
      e.preventDefault();
      cancelPending();
      setHistoryIndex(-1);
      addLine('input', prompt + currentInput + '^C');
      setCurrentInput('');
    }
  };

  const handleContainerClick = () => {
    if (window.getSelection()?.type === 'Range') return;
    (boardRef.current || inputRef.current)?.focus();
  };

  // Render StackBlitz if active
  if (stackblitzProject && stackblitzProject.stackblitz) {
    return (
      <StackBlitzEmbed
        {...stackblitzProject.stackblitz}
        onClose={() => setStackblitzProject(null)}
      />
    );
  }

  return (
    <div
      role="main"
      aria-label="Interactive terminal"
      className={`terminal-view ${isFullscreen ? 'terminal-fullscreen' : ''}`}
      onClick={handleContainerClick}
      ref={containerRef}
    >
      <div className="terminal-container">
        <div className="terminal-header">
          <div className="terminal-dots">
            <button
              className="terminal-dot red"
              onClick={(e) => { e.stopPropagation(); onClose?.(); }}
              title="Exit to GUI mode"
              aria-label="Close terminal"
            />
            <button
              className="terminal-dot green"
              onClick={(e) => { e.stopPropagation(); toggleFullscreen(); }}
              title={isFullscreen ? "Exit fullscreen" : "Fullscreen"}
              aria-label="Toggle fullscreen"
            />
          </div>
          <h1 className="terminal-title"><span className="terminal-host">visitor@{profile.host} — </span>terminal</h1>
        </div>

        <div className="terminal-workspace">
          <div className="terminal-body" ref={outputRef}>
            {isPlayingSnake ? (
              <div className="terminal-output">
                <div ref={boardRef} tabIndex={0} onKeyDown={handleSnakeKeyDown} className="terminal-line term-accent terminal-line-pre">
                  {renderSnakeBoard()}
                </div>
              </div>
            ) : (
              <>
                <div className="terminal-output">
                  {lines.map((line, index) => (
                    <div
                      key={index}
                      aria-hidden={line.content === ASCII_NAME || undefined}
                      className={`terminal-line ${line.content === ASCII_NAME ? 'terminal-ascii' : ''} ${line.type === 'error' ? 'term-error' : ''} ${line.type === 'success' ? 'term-success' : ''} ${line.type === 'ascii' ? 'term-accent' : ''}`}
                    >
                      {typeof line.content === 'string' && line.type !== 'ascii' ? linkifyText(line.content) : line.content}
                      {line.resumeDownload && typeof line.content === 'string' && (
                        <a
                          className="terminal-link"
                          download="Owen_Fisher_Resume.txt"
                          href={`data:text/plain;charset=utf-8,${encodeURIComponent(line.content)}`}
                        >
                          Download résumé (.txt)
                        </a>
                      )}
                    </div>
                  ))}
                </div>

                <div className="terminal-input-line">
                  <span className="terminal-prompt">visitor</span>
                  <span className="terminal-separator terminal-host">@</span>
                  <span className="terminal-path terminal-host">{profile.host}</span>
                  <span className="terminal-separator">:</span>
                  <span className="terminal-path">{currentPath}</span>
                  <span className="terminal-separator">$ </span>
                  <input
                    ref={inputRef}
                    type="text"
                    className="terminal-input"
                    aria-label="Terminal command"
                    value={currentInput}
                    onChange={(e) => setCurrentInput(e.target.value)}
                    onKeyDown={handleKeyDown}
                    autoCapitalize="off"
                    autoCorrect="off"
                    spellCheck={false}
                    autoComplete="off"
                  />
                </div>
              </>
            )}
          </div>
        </div>

        <div className="terminal-statusbar">
          <span>mode: terminal</span>
          <span>theme: {theme}</span>
          <span>selected: {selectedProject.slug}</span>
          <span>shortcuts: tab autocomplete · ctrl+l clear · code {selectedProject.id}</span>
        </div>
      </div>
    </div>
  );
}
