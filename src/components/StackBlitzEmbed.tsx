import { useEffect, useRef, useState } from 'react';
import sdk from '@stackblitz/sdk';
import type { Project } from '../data/projects';

type StackBlitzEmbedProps = NonNullable<Project['stackblitz']> & { onClose: () => void };

export default function StackBlitzEmbed({ repo, openFile, startScript, onClose }: StackBlitzEmbedProps) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const containerRef = useRef<HTMLDivElement>(null);
  const [status, setStatus] = useState<'loading' | 'ready' | 'error'>('loading');
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    const dialog = dialogRef.current;
    dialog?.showModal();
    return () => dialog?.close();
  }, []);

  useEffect(() => {
    const host = containerRef.current;
    if (!host) return;

    let cancelled = false;
    const target = document.createElement('div');
    host.replaceChildren(target);
    setStatus('loading');

    const embed = async () => {
      try {
        // The SDK replaces its target with an iframe before the connection resolves.
        const connected = sdk.embedGithubProject(target, repo, {
          openFile: openFile ?? 'README.md',
          startScript: startScript ?? 'dev',
          theme: 'dark',
          clickToLoad: false,
        });
        const frame = host.querySelector('iframe');
        if (frame) frame.title = `StackBlitz editor for ${repo}`;
        await connected;
        if (!cancelled) setStatus('ready');
      } catch {
        if (cancelled) return;
        host.replaceChildren();
        setStatus('error');
      }
    };
    embed();
    return () => {
      cancelled = true;
      host.replaceChildren();
    };
  }, [repo, openFile, startScript, attempt]);

  return (
    <dialog ref={dialogRef} className="stackblitz-overlay" aria-label={`Sandbox for ${repo}`} onClose={onClose}>
      <div className="stackblitz-container">
        <div className="stackblitz-header">
          <span className="stackblitz-title">
            <span className="term-accent">$</span> npm run {startScript ?? 'dev'}
            <span className="stackblitz-repo"> — {repo}</span>
          </span>
          <button className="stackblitz-close" onClick={() => dialogRef.current?.close()} aria-label="Close StackBlitz">
            <span className="term-accent">ESC</span> Close
          </button>
        </div>
        <div className="stackblitz-body">
          <div ref={containerRef} className="stackblitz-iframe-container" inert={status !== 'ready'} />
          {status === 'loading' && (
            <p className="stackblitz-loading" role="status">Opening {repo} in StackBlitz…</p>
          )}
          {status === 'error' && (
            <div className="stackblitz-error" role="alert">
              <p>Couldn’t open {repo} in StackBlitz.</p>
              <button className="stackblitz-return" onClick={() => setAttempt(n => n + 1)}>Retry</button>
              <a href={`https://github.com/${repo}`} target="_blank" rel="noopener noreferrer">View source on GitHub</a>
            </div>
          )}
        </div>
      </div>
    </dialog>
  );
}
