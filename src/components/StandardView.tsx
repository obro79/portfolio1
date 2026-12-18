import { useState, useEffect, useRef } from 'react';
import dynamic from 'next/dynamic';
import { projects, Project, ProjectFilter } from '../data/projects';
import { profile } from '../data/profile';
import GitHubContributions from './GitHubContributions';
import MarketTicker from './MarketTicker';
import {
  ContactSection,
  type CopyState,
  ExperienceSection,
  HeroSection,
  ProjectsSection,
  SiteFooter
} from './standard/StandardSections';

const StackBlitzEmbed = dynamic(() => import('./StackBlitzEmbed'), { ssr: false });

interface StandardViewProps {
  onTerminalDemo?: (command: string) => void;
  onTryTerminal?: () => void;
}

export default function StandardView({ onTerminalDemo, onTryTerminal }: StandardViewProps) {
  const [filter, setFilter] = useState<ProjectFilter>('all');
  const [selectedProjectId, setSelectedProjectId] = useState(projects[0]?.id || '');
  const [sandboxProject, setSandboxProject] = useState<Project | null>(null);
  const [copyState, setCopyState] = useState<CopyState>('idle');
  const copyReset = useRef<number | undefined>(undefined);

  const matchesFilter = (project: Project, category: ProjectFilter) =>
    category === 'all' || project.categories.includes(category);
  const filteredProjects = projects.filter(project => matchesFilter(project, filter));
  const selectedProject = filteredProjects.find(project => project.id === selectedProjectId) ?? filteredProjects[0];

  const changeFilter = (category: ProjectFilter) => {
    const next = matchesFilter(selectedProject, category)
      ? selectedProject
      : projects.find(project => matchesFilter(project, category));
    if (!next) return;
    setFilter(category);
    setSelectedProjectId(next.id);
  };

  const copyEmail = async () => {
    try {
      await navigator.clipboard.writeText(profile.email);
      setCopyState('copied');
    } catch {
      setCopyState('error');
    }
    window.clearTimeout(copyReset.current);
    copyReset.current = window.setTimeout(() => setCopyState('idle'), 3000);
  };

  useEffect(() => {
    setCopyState('idle');
    return () => window.clearTimeout(copyReset.current);
  }, []);

  return (
    <div className="standard-view">
      <main>
        <HeroSection onTryTerminal={onTryTerminal} />
        <ExperienceSection />
        <ProjectsSection
          filter={filter}
          filteredProjects={filteredProjects}
          selectedProject={selectedProject}
          onFilterChange={changeFilter}
          onProjectSelect={setSelectedProjectId}
          onOpenSandbox={setSandboxProject}
          onTerminalDemo={onTerminalDemo}
        />
        <GitHubContributions />
        <section className="section market-section-wrapper" id="markets">
          <div className="container">
            <MarketTicker />
          </div>
        </section>
        <ContactSection copyState={copyState} onCopyEmail={copyEmail} />
      </main>
      <SiteFooter />
      {sandboxProject?.stackblitz && (
        <StackBlitzEmbed
          {...sandboxProject.stackblitz}
          onClose={() => setSandboxProject(null)}
        />
      )}
    </div>
  );
}
