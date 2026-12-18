import Head from 'next/head';
import { Activity, useEffect, useRef, useState } from 'react';
import { latestRole, profile } from '../src/data/profile';
import type { ViewMode } from '../src/components/ModeToggle';
import StandardView from '../src/components/StandardView';
import TerminalView from '../src/components/Terminal';
import { SiteHeader } from '../src/components/standard/StandardSections';

const STORAGE_KEY = 'portfolio-view-mode';

const TITLE = `${profile.name} · ${profile.role}`;
const DESCRIPTION = `${profile.name} builds real-time data and ML systems, backend infrastructure, and AI agents. Most recently, ${latestRole.role} at ${latestRole.company}. Previously at Sendbird and RBC.`;
const SITE_URL = profile.site;

export default function Home() {
  // Render the portfolio on the server so crawlers and link previews see real
  // content; switch to the saved view (if any) after hydration.
  const [mode, setMode] = useState<ViewMode>('standard');
  const [terminalCommand, setTerminalCommand] = useState<string | undefined>();

  const position = useRef<{ scroll: number; hash: string; focus: HTMLElement | null } | null>(null);

  useEffect(() => {
    try {
      // A link to a portfolio section takes priority over the last saved view.
      if (!window.location.hash && localStorage.getItem(STORAGE_KEY) === 'terminal') {
        setMode('terminal');
      }
    } catch {
      // Storage can be unavailable in private browsing.
    }

    const followAnchor = () => {
      const target = document.getElementById(window.location.hash.slice(1));
      if (!target?.closest('.standard-view')) return;
      position.current = null;
      setMode('standard');
      requestAnimationFrame(() => target.scrollIntoView());
    };
    window.addEventListener('hashchange', followAnchor);
    return () => window.removeEventListener('hashchange', followAnchor);
  }, []);

  useEffect(() => {
    const previous = position.current;
    if (mode !== 'standard' || !previous) return;
    position.current = null;
    if (window.location.hash) return;
    if (previous.hash) history.replaceState(history.state, '', previous.hash);
    window.scrollTo({ top: previous.scroll, behavior: 'instant' });
    previous.focus?.focus({ preventScroll: true });
  }, [mode]);

  const handleModeChange = (next: ViewMode, command?: string) => {
    if (next === mode) return;
    if (next === 'terminal') {
      position.current = {
        scroll: window.scrollY,
        hash: window.location.hash,
        focus: document.activeElement instanceof HTMLElement ? document.activeElement : null,
      };
      if (window.location.hash) history.replaceState(history.state, '', location.pathname + location.search);
    }
    setTerminalCommand(command);
    setMode(next);
    try {
      localStorage.setItem(STORAGE_KEY, next);
    } catch {
      // The switch remains usable even when storage is disabled.
    }
  };

  return (
    <>
      <Head>
        <title>{TITLE}</title>
        <meta name="description" content={DESCRIPTION} />
        <meta name="viewport" content="width=device-width, initial-scale=1" />
        <link rel="canonical" href={SITE_URL} />
        <meta property="og:type" content="website" />
        <meta property="og:url" content={SITE_URL} />
        <meta property="og:title" content={TITLE} />
        <meta property="og:description" content={DESCRIPTION} />
        <meta name="twitter:card" content="summary" />
        <meta name="twitter:title" content={TITLE} />
        <meta name="twitter:description" content={DESCRIPTION} />
        <link rel="icon" href="/prompt.svg" />
        <meta name="theme-color" content="#090f17" />
      </Head>

      <SiteHeader mode={mode} onModeChange={handleModeChange} />
      <Activity mode={mode === 'standard' ? 'visible' : 'hidden'}>
        <StandardView
          onTerminalDemo={command => handleModeChange('terminal', command)}
          onTryTerminal={() => handleModeChange('terminal')}
        />
      </Activity>
      {mode === 'terminal' && (
        <TerminalView
          onClose={() => handleModeChange('standard')}
          initialCommand={terminalCommand}
        />
      )}
    </>
  );
}
