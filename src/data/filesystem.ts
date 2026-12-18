import { careerSummary, experiences, formatPeriod, profile, socialLinks } from './profile';
import { getProjectLinks, projects } from './projects';

export interface FileSystemNode {
  type: 'file' | 'directory';
  name: string;
  content?: string;
  children?: Record<string, FileSystemNode>;
}

const roleList = experiences.map(job => [
  `${job.company} — ${job.role} (${formatPeriod(job)})`,
  ...(job.location ? [`  ${job.location}`] : []),
  ...job.bullets.map(bullet => '  - ' + wrapText(bullet, 66).join('\n    ')),
].join('\n')).join('\n\n');

const contactLinks = [
  `Email:     ${profile.email}`,
  ...socialLinks.map(({ label, href }) => `${(label + ':').padEnd(11)}${href}`),
].join('\n');

const experienceContent = `┌─────────────────────────────────────────────────────────────┐
│                     EXPERIENCE LOG                          │
└─────────────────────────────────────────────────────────────┘

${roleList}
`;

const aboutContent = `┌─────────────────────────────────────────────────────────────┐
│                      ABOUT OWEN                             │
└─────────────────────────────────────────────────────────────┘

Name:       ${profile.name}
Role:       ${profile.role}
Location:   ${profile.location}
Education:  ${profile.education}

${wrapText(profile.introduction, 64).join('\n')}
${wrapText(careerSummary, 64).join('\n')}

Hackathon wins: nwHacks 2026, the HackTech 2026 YC track,
and the Cursor AI Hackathon.

Right now I'm going deeper on real-time ML systems, stream
processing, and AI agents that are safe to leave running.

Skills:
├── Languages: Python, TypeScript, Java, C++, SQL, Bash
├── Backend: FastAPI, Kafka, PostgreSQL, Redis, Pydantic, Pytest
├── Data: PySpark, Databricks, NumPy, Pandas, Delta/Parquet
├── Infra: AWS, Docker, Terraform, GitHub Actions, Vercel
└── Focus: Real-time ML systems, stream processing, AI agents

Contact:
${contactLinks}
`;

const skillsContent = `┌─────────────────────────────────────────────────────────────┐
│                     SKILLS                                  │
└─────────────────────────────────────────────────────────────┘

Languages
  Python, TypeScript, Java, C++, SQL, Bash, MATLAB, R

Backend & Data
  FastAPI, Kafka, PostgreSQL, Redis, PySpark, Pydantic, NumPy, Pandas

Infrastructure
  AWS, Docker, Terraform, Databricks, GitHub Actions, Vercel, Pytest

Working style
  Observable services, regression-tested migrations, local-first dev
  environments, clear trust boundaries for automation.
`;

const contactContent = `┌─────────────────────────────────────────────────────────────┐
│                       CONTACT                               │
└─────────────────────────────────────────────────────────────┘

${wrapText(profile.contact, 64).join('\n')}

${contactLinks}

Run 'mailto' to open an email client.
`;

const resumeContent = `┌─────────────────────────────────────────────────────────────┐
│                    OWEN FISHER - RESUME                     │
└─────────────────────────────────────────────────────────────┘

EDUCATION
  University of British Columbia
  B.Sc. Computer Science, Minor in Mathematics      Expected May 2027

EXPERIENCE
${roleList}

HACKATHON WINS
${projects.filter(project => project.award).map(project => `  ${project.title}: ${project.award}`).join('\n')}

SELECTED PROJECTS
${projects.map(project => `  ${project.title} — ${project.role}`).join('\n')}

SKILLS
  Python, TypeScript, Java, C++, SQL, Bash
  FastAPI, Kafka, PostgreSQL, Redis, PySpark, Docker, AWS, Terraform

LINKS
${contactLinks}
`;

function wrapText(text: string, maxWidth: number): string[] {
  const words = text.split(' ');
  const lines: string[] = [];
  let currentLine = '';

  for (const word of words) {
    if (currentLine.length + word.length + 1 <= maxWidth) {
      currentLine += (currentLine ? ' ' : '') + word;
    } else {
      if (currentLine) lines.push(currentLine);
      currentLine = word;
    }
  }

  if (currentLine) lines.push(currentLine);
  return lines;
}

const projectFiles: Record<string, FileSystemNode> = {};
const projectDirs: Record<string, FileSystemNode> = {};

projects.forEach(project => {
  const links = getProjectLinks(project).map(({ label, href }) => `${label}: ${href}`);
  if (project.stackblitz) links.push(`Sandbox: code ${project.id}`);
  if (project.terminalDemo) links.push(`Demo: ${project.terminalDemo}`);

  // URLs must stay intact for the terminal's link detector, even on narrow screens.
  const width = 56;
  const border = '─'.repeat(width + 2);
  const fields = [
    [project.title],
    [`Role: ${project.role}`, `Year: ${project.year}`, ...(project.award ? [`Award: ${project.award}`] : []),
      `Tags: ${project.categories.join(', ')}`],
    [project.description],
    ['Stack:', project.stack.join(', ')],
    ['Proof / metrics:', ...project.metrics.map(metric => `- ${metric}`)],
    project.preview.map(line => `> ${line}`),
  ];
  const sections = fields.map(lines => lines
    .flatMap(line => wrapText(line, width))
    .map(line => `│ ${line.padEnd(width)} │`)
    .join('\n'));
  const readmeContent = [
    `┌${border}┐`,
    sections.join(`\n├${border}┤\n`),
    `└${border}┘`,
    'Links and actions:',
    ...links,
  ].join('\n');

  const packageJsonContent = JSON.stringify({
    name: project.id,
    version: '1.0.0',
    description: project.description,
    scripts: { dev: 'next dev', build: 'next build', start: 'next start' }
  }, null, 2);

  projectFiles[project.slug] = {
    type: 'file',
    name: project.slug,
    content: readmeContent
  };

  projectDirs[project.id] = {
    type: 'directory',
    name: project.id,
    children: {
      'README.md': {
        type: 'file',
        name: 'README.md',
        content: readmeContent
      },
      'package.json': {
        type: 'file',
        name: 'package.json',
        content: packageJsonContent
      }
    }
  };
});

export const fileSystem: FileSystemNode = {
  type: 'directory',
  name: '~',
  children: {
    'about.txt': {
      type: 'file',
      name: 'about.txt',
      content: aboutContent
    },
    'contact.txt': {
      type: 'file',
      name: 'contact.txt',
      content: contactContent
    },
    'resume.txt': {
      type: 'file',
      name: 'resume.txt',
      content: resumeContent
    },
    'skills.txt': {
      type: 'file',
      name: 'skills.txt',
      content: skillsContent
    },
    'projects': {
      type: 'directory',
      name: 'projects',
      children: {
        ...projectFiles,
        ...projectDirs
      }
    },
    'experience': {
      type: 'directory',
      name: 'experience',
      children: {
        'roles.log': {
          type: 'file',
          name: 'roles.log',
          content: experienceContent
        }
      }
    }
  }
};

export function resolvePath(path: string, currentDir: string[]): string[] {
  const parts = path.split('/').filter(p => p !== '');
  let result = path.startsWith('/') ? [] : [...currentDir];

  for (const part of parts) {
    if (part === '..') {
      if (result.length > 0) {
        result.pop();
      }
    } else if (part === '~') {
      result = [];
    } else if (part !== '.') {
      result.push(part);
    }
  }

  return result;
}

export function getNode(path: string[]): FileSystemNode | null {
  let node = fileSystem;

  for (const part of path) {
    if (node.type !== 'directory' || !node.children) {
      return null;
    }
    if (!Object.hasOwn(node.children, part)) return null;
    node = node.children[part];
  }

  return node;
}

export function listDirectory(path: string[]): string[] {
  const node = getNode(path);
  if (!node || node.type !== 'directory' || !node.children) {
    return [];
  }
  return Object.keys(node.children);
}
