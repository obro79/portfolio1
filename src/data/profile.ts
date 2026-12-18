const site = 'https://owenfisher.vercel.app';
const githubUsername = 'obro79';

export const profile = {
  name: 'Owen Fisher',
  role: 'Backend & Infrastructure Engineer',
  location: 'Vancouver, BC, Canada',
  education: 'UBC Computer Science, Class of 2027',
  introduction: 'I build real-time data and ML systems that hold up in production, and I ship products fast when the clock is running.',
  contact: "Open to backend, infrastructure, real-time ML, and AI-agent roles. If you're a founder building in those spaces, I'd love to hear what you're working on.",
  site,
  host: new URL(site).hostname,
  email: 'owenfisher46@gmail.com',
  githubUsername,
  github: `https://github.com/${githubUsername}`,
  linkedin: 'https://www.linkedin.com/in/fisherowen',
  devpost: 'https://devpost.com/obro79',
  medium: 'https://medium.com/@owenfisher46',
} as const;

export const socialLinks = [
  { label: 'GitHub', href: profile.github, icon: 'github' },
  { label: 'LinkedIn', href: profile.linkedin, icon: 'linkedin' },
  { label: 'Devpost', href: profile.devpost },
  { label: 'Medium', href: profile.medium },
] as const;

type Experience = {
  start: string;
  end?: string;
  company: string;
  role: string;
  logo: string;
  location?: string;
  bullets: string[];
};

export const experiences: Experience[] = [
  {
    start: '2026-08',
    end: '2026-12',
    company: 'Freebuff',
    role: 'Founding Engineer',
    location: 'San Francisco, CA',
    logo: '/companies/freebuff.png',
    bullets: [
      'Led the migration from Render to AWS with no downtime or data loss.',
      'Built the ad platform, from click prediction and auction pricing to real-time budget pacing and billing.',
      'Shipped an AI office suite in one week. It let 10,000 daily users create and edit documents, spreadsheets, slides, and three other formats.'
    ]
  },
  {
    start: '2026-06',
    end: '2026-08',
    company: 'Sendbird',
    logo: '/companies/sendbird.png',
    role: 'AI Engineer · Internship',
    location: 'San Mateo, California, United States',
    bullets: [
      'Built AI agent workflows with LangChain and backend services in Python.'
    ]
  },
  {
    start: '2025-09',
    end: '2026-05',
    company: 'Royal Bank of Canada',
    logo: '/companies/rbc.svg',
    role: 'Quantitative Developer · Internship',
    bullets: [
      'Migrated legacy MATLAB factor-scoring pipeline to Python/PySpark on Databricks, cutting single-factor backfills from 3.25 hours to under 1 minute for a 250x+ speedup across 30+ years of financial time-series data.',
      'Owned Python POC rebuild of legacy MATLAB batch preprocessing pipeline, preserving backward-compatible file outputs while adding caching and multithreading to make daily runs more reliable and 15-20x faster.',
      'Built regression validation framework across golden datasets, 26 intermediate calculation columns, 150 factor-region combinations, and 500M+ score rows, giving the team confidence to replace the legacy MATLAB pipeline.',
      'Built Parquet/Delta migration pipeline centralizing 3.1B+ rows of legacy research data from proprietary MATLAB/NAS formats into Databricks volumes and governed Delta tables for faster querying.'
    ]
  },
  {
    start: '2025-06',
    company: 'UBC Science Undergraduate Society',
    logo: '/companies/ubc-sus.png',
    role: 'Frontend Developer',
    bullets: [
      'Built production Next.js/TypeScript pages and reusable components for student-facing workflows, room bookings, clubs, and events.'
    ]
  },
  {
    start: '2025-05',
    company: 'UBC Actuarial Science Club',
    logo: '/companies/ubc-asc.jpeg',
    role: 'Frontend Engineer',
    bullets: [
      'Led the club website build and shipped event/member surfaces in Next.js, React, and Tailwind CSS.'
    ]
  },
  {
    start: '2025-01',
    end: '2025-03',
    company: 'Quantico Research',
    logo: '/companies/quantico.png',
    role: 'Software Engineer',
    bullets: [
      'Provisioned Terraform-managed AWS infrastructure for data ingestion, embedding storage, and investment-factor generation.',
      'Built Python/NumPy risk-signal pipelines and automated walk-forward validation and stress testing with Pytest inside CI.'
    ]
  }
];

export const latestRole = experiences[0];
export const careerSummary = `Most recently, I was a ${latestRole.role} at ${latestRole.company}. Before that, I worked on AI at Sendbird and quantitative development at RBC.`;

const month = new Intl.DateTimeFormat('en-US', { month: 'short', year: 'numeric', timeZone: 'UTC' });

export function formatPeriod({ start, end }: Experience) {
  const format = (date: string) => month.format(new Date(date + '-01T00:00:00Z'));
  return `${format(start)} — ${end ? format(end) : 'Present'}`;
}
