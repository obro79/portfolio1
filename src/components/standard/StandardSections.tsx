import { useEffect, useRef, useState } from 'react';
import SectionHeader from '../SectionHeader';
import Icon from '../Icon';
import ModeToggle, { ModeToggleProps } from '../ModeToggle';
import { getProjectLinks, Project, projectCategories, ProjectFilter } from '../../data/projects';
import { experiences, formatPeriod, latestRole, profile, socialLinks } from '../../data/profile';
import ProjectVisual from './ProjectVisual';
import Vancouver from './Vancouver';

const NAV_LINKS = [
  { href: '#about', label: 'about' },
  { href: '#experience', label: 'experience' },
  { href: '#projects', label: 'projects' },
  { href: '#contributions', label: 'activity' },
  { href: '#contact', label: 'contact' },
] as const;

const HERO_META = [
  { key: 'latest', value: `${latestRole.role} @ ${latestRole.company}` },
  { key: 'before', value: ['AI Engineer @ Sendbird', 'Quant Developer @ RBC'] },
  { key: 'wins', value: ['1st nwHacks 2026', '1st YC track, HackTech\u00a02026', '1st Cursor AI Hackathon'] },
  { key: 'focus', value: 'real-time ML systems, stream processing, AI agents' },
  { key: 'education', value: profile.education },
  { key: 'stack', value: 'Python, FastAPI, Kafka, Postgres, Redis, PySpark, AWS' },
] as const;

interface ProjectsSectionProps {
  filter: ProjectFilter;
  filteredProjects: Project[];
  selectedProject: Project;
  onFilterChange: (filter: ProjectFilter) => void;
  onProjectSelect: (projectId: string) => void;
  onOpenSandbox: (project: Project) => void;
  onTerminalDemo?: (command: string) => void;
}

export type CopyState = 'idle' | 'copied' | 'error';

interface ContactSectionProps {
  copyState: CopyState;
  onCopyEmail: () => void;
}

export function SiteHeader({ mode, onModeChange }: ModeToggleProps) {
  const [menuOpen, setMenuOpen] = useState(false);
  const [current, setCurrent] = useState<string>('#about');
  const menu = useRef<HTMLElement>(null);
  const toggle = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (mode !== 'standard') return;
    const sections = NAV_LINKS.map(({ href }) => document.querySelector(href));
    const header = menu.current?.closest('header');
    const update = () => {
      const trigger = (header?.offsetHeight ?? 0) + 32;
      const atBottom = window.scrollY + window.innerHeight >= document.documentElement.scrollHeight - 2;
      const index = sections.filter(section => section && section.getBoundingClientRect().top <= trigger).length - 1;
      setCurrent(atBottom ? '#contact' : NAV_LINKS[Math.max(0, index)].href);
    };
    update();
    window.addEventListener('scroll', update, { passive: true });
    window.addEventListener('resize', update);
    return () => {
      window.removeEventListener('scroll', update);
      window.removeEventListener('resize', update);
    };
  }, [mode]);

  useEffect(() => {
    if (!menuOpen) return;
    const dismiss = (event: Event) => {
      if (!menu.current?.contains(event.target as Node)) setMenuOpen(false);
    };
    const escape = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setMenuOpen(false);
        toggle.current?.focus();
      }
    };
    const closeOnResize = () => {
      if (!toggle.current?.offsetWidth) setMenuOpen(false);
    };
    window.addEventListener('resize', closeOnResize);
    document.addEventListener('pointerdown', dismiss);
    document.addEventListener('focusin', dismiss);
    document.addEventListener('keydown', escape);
    return () => {
      window.removeEventListener('resize', closeOnResize);
      document.removeEventListener('pointerdown', dismiss);
      document.removeEventListener('focusin', dismiss);
      document.removeEventListener('keydown', escape);
    };
  }, [menuOpen]);

  return (
    <header className="site-header">
      <div className="container header-content">
        <a href="#about" className="logo" onClick={() => { setMenuOpen(false); onModeChange('standard'); }}>
          <Icon name="terminal" size={21} />owen_fisher
        </a>
        {mode === 'standard' && (
          <nav className="site-nav" aria-label="Primary" ref={menu}>
            <button
              className="mobile-nav-toggle"
              ref={toggle}
              aria-expanded={menuOpen}
              aria-controls="site-nav-menu"
              aria-label={menuOpen ? 'Close navigation menu' : 'Open navigation menu'}
              onClick={() => setMenuOpen(open => !open)}
            >
              <Icon name={menuOpen ? 'close' : 'menu'} size={22} />
            </button>
            <ul id="site-nav-menu" className={`nav-links ${menuOpen ? 'is-open' : ''}`}>
              {NAV_LINKS.map(link => (
                <li key={link.href}>
                  <a href={link.href} aria-current={current === link.href ? 'location' : undefined}
                    onClick={() => setMenuOpen(false)}>{link.label}</a>
                </li>
              ))}
            </ul>
          </nav>
        )}
        <ModeToggle mode={mode} onModeChange={value => { setMenuOpen(false); onModeChange(value); }} />
      </div>
    </header>
  );
}

export function HeroSection({ onTryTerminal }: { onTryTerminal?: () => void }) {
  return (
    <section className="hero" id="about">
      <div className="container">
        <div className="intro">
          <div className="hero-content">
            <h1><img className="hero-name" src="/owen-fisher.svg" alt={profile.name} width="504" height="66" /></h1>
            <p className="hero-title">{profile.role}</p>
            <p className="hero-subtitle">
              {profile.introduction}
            </p>
            <div className="hero-actions">
              <a href="#projects" className="btn btn-primary">View projects <Icon name="down" size={16} /></a>
              <a href="#contact" className="btn"><Icon name="mail" size={17} /> Get in touch</a>
              <div className="profile-links">
                {socialLinks.map(link => 'icon' in link && (
                  <a key={link.href} href={link.href} aria-label={link.label} target="_blank" rel="noopener noreferrer">
                    <Icon name={link.icon} size={22} />
                  </a>
                ))}
              </div>
            </div>
          </div>
          <Vancouver />
        </div>
        <div className="profile">
          <div className="profile-command">
            <p className="hero-prompt">
              <span className="login"><span className="user">visitor</span>@</span><span className="path">{profile.host}</span>:~$ <strong>whoami<span className="cursor" /></strong>
            </p>
            {onTryTerminal && (
              <button type="button" className="try-terminal" onClick={onTryTerminal}>
                Try terminal <Icon name="external" size={15} />
              </button>
            )}
          </div>
          <dl className="hero-meta">
            {HERO_META.map(item => (
              <div key={item.key} className="hero-meta-item">
                <dt>{item.key}</dt>
                <dd>
                  {typeof item.value === 'string' ? item.value : (
                    <ul>{item.value.map(entry => <li key={entry}>{entry}</li>)}</ul>
                  )}
                </dd>
              </div>
            ))}
          </dl>
        </div>
      </div>
    </section>
  );
}

export function ExperienceSection() {
  return (
    <section className="section" id="experience">
      <div className="container">
        <SectionHeader title="Experience" command="cat experience/roles.log" />
        <div className="experience-list">
          {experiences.map((exp, i) => (
            <details key={exp.company} className="experience-item" open={i === 0}>
              <summary>
                <span className="experience-logo">
                  <img src={exp.logo} alt="" width={44} height={44} />
                </span>
                <span className="experience-title">
                  <strong>{exp.company}</strong>
                  <span className="experience-role">{exp.role}</span>
                </span>
                <span className="experience-timestamp">{formatPeriod(exp)}</span>
                <span className="experience-toggle"><Icon name="plus" /><Icon name="minus" /></span>
              </summary>
              <div className="experience-detail">
                {exp.location && <p className="experience-location"><Icon name="pin" size={15} />{exp.location}</p>}
                <ul className="experience-bullets">
                  {exp.bullets.map(bullet => <li key={bullet}>{bullet}</li>)}
                </ul>
              </div>
            </details>
          ))}
        </div>
      </div>
    </section>
  );
}

export function ProjectsSection({
  filter,
  filteredProjects,
  selectedProject,
  onFilterChange,
  onProjectSelect,
  onOpenSandbox,
  onTerminalDemo
}: ProjectsSectionProps) {
  return (
    <section className="section" id="projects">
      <div className="container projects-container">
        <SectionHeader title="Projects" command="ls projects/" />

        <div className="project-filters" role="group" aria-label="Project filters">
          {projectCategories.map((category) => (
            <button
              key={category}
              className={`filter-btn ${filter === category ? 'active' : ''}`}
              onClick={() => onFilterChange(category)}
              aria-pressed={filter === category}
            >
              {category}
            </button>
          ))}
        </div>

        <div className="project-explorer">
          <aside className="project-tree" aria-label="Project file tree">
            <div className="project-tree-header">projects/ <span>{filteredProjects.length}</span></div>
            <select aria-label="Select project" className="project-select" value={selectedProject.id}
              onChange={event => onProjectSelect(event.target.value)}>
              {filteredProjects.map(project => <option key={project.id} value={project.id}>{project.slug}</option>)}
            </select>
            {filteredProjects.map((project) => (
              <button
                key={project.id}
                className={`project-file ${selectedProject.id === project.id ? 'active' : ''}`}
                aria-pressed={selectedProject.id === project.id}
                onClick={() => onProjectSelect(project.id)}
              >
                <Icon name="file" size={16} /><span>{project.slug}</span>
                <span className={`project-file-meta ${project.award ? 'has-award' : ''}`}>
                  {project.award ? <><Icon name="trophy" size={14} /> 1st</> : primaryCategory(project)}
                </span>
              </button>
            ))}
          </aside>

          <article className="project-preview" aria-live="polite">
            <div className="project-preview-topline">
              <h3>{selectedProject.title}</h3>
              <span>{selectedProject.year}</span>
            </div>
            <p className="project-role">{selectedProject.role}</p>
            {selectedProject.award && (
              <p className="project-award"><Icon name="trophy" size={16} /> {selectedProject.award}</p>
            )}
            <p className="project-description">{selectedProject.description}</p>
            <ProjectActions
              project={selectedProject}
              onOpenSandbox={onOpenSandbox}
              onTerminalDemo={onTerminalDemo}
            />
            <ProjectVisual project={selectedProject} />
            <p className="project-stack" aria-label={`${selectedProject.title} stack`}>
              {selectedProject.stack.join(' · ')}
            </p>
            <ul className="project-metrics">
              {selectedProject.metrics.map(metric => <li key={metric}>{metric}</li>)}
            </ul>
          </article>
        </div>
      </div>
    </section>
  );
}

function primaryCategory(project: Project) {
  if (project.categories.includes('infra')) return 'infra';
  return project.categories.find((category) => category !== 'highlighted') ?? 'project';
}

function ProjectActions({
  project,
  onOpenSandbox,
  onTerminalDemo
}: {
  project: Project;
  onOpenSandbox: (project: Project) => void;
  onTerminalDemo?: (command: string) => void;
}) {
  const { terminalDemo } = project;
  return (
    <div className="project-links">
      {getProjectLinks(project).map(({ kind, label, href }) => (
        <a key={kind} href={href} target="_blank" rel="noopener noreferrer" className="project-link">
          {kind === 'github' ? 'View source' : kind === 'demo' ? 'Live demo' : label}
          <Icon name="external" size={14} />
        </a>
      ))}
      {terminalDemo && onTerminalDemo && (
        <button type="button" className="project-link" onClick={() => onTerminalDemo(terminalDemo)}>
          <Icon name="terminal" size={15} /> Run demo
        </button>
      )}
      {project.stackblitz && (
        <button type="button" className="project-link" onClick={() => onOpenSandbox(project)}>
          Open sandbox
        </button>
      )}
    </div>
  );
}

export function ContactSection({ copyState, onCopyEmail }: ContactSectionProps) {
  return (
    <section className="section" id="contact">
      <div className="container">
        <SectionHeader title="Contact" command="cat contact.txt" />
        <div className="contact-content">
          <p className="contact-lede">
            {profile.contact}
          </p>
          <div className="contact-email">
            <a href={`mailto:${profile.email}`}>{profile.email}</a>
            <button className="copy-btn" aria-label="Copy email address" onClick={onCopyEmail}>
              <Icon name={copyState === 'copied' ? 'check' : 'copy'} size={19} />
            </button>
            <span role="status">
              {copyState === 'copied' && 'Copied'}
              {copyState === 'error' && 'Couldn’t copy. Select the email address to copy it manually.'}
            </span>
          </div>
          <ul className="social-links">
            {socialLinks.map(({ label, href }) => (
              <li key={href}>
                <a href={href} target="_blank" rel="noopener noreferrer">
                  {label} <Icon name="external" size={14} />
                </a>
              </li>
            ))}
          </ul>
        </div>
      </div>
    </section>
  );
}

export function SiteFooter() {
  return (
    <footer className="site-footer">
      <div className="container">
        <div className="footer-content">
          <p className="footer-copyright">
            © {new Date().getFullYear()} {profile.name}
          </p>
          <a href="#about">Back to top <Icon name="up" size={15} /></a>
        </div>
      </div>
    </footer>
  );
}
