import { useId, useState } from 'react';
import Image from 'next/image';
import type { Project } from '../../data/projects';

type Screenshot = NonNullable<Project['visual']['media']>[number];

function Gallery({ title, images }: { title: string; images: Screenshot[] }) {
  const group = useId();
  const [index, setIndex] = useState(0);
  const [failed, setFailed] = useState(false);
  const current = images[index];

  return (
    <div className="project-gallery">
      {images.length > 1 && (
        <div className="project-gallery-options" role="radiogroup" aria-label={`${title} screenshots`}>
          {images.map((image, i) => (
            <label key={image.src}>
              <input
                type="radio"
                name={group}
                value={image.title}
                checked={i === index}
                onChange={() => {
                  setFailed(false);
                  setIndex(i);
                }}
              />
              <span>{image.title}</span>
            </label>
          ))}
        </div>
      )}
      {failed ? (
        <div className="project-gallery-frame" role="status">
          Couldn’t load {current.title}.
          <button type="button" onClick={() => setFailed(false)}>Retry</button>
        </div>
      ) : (
        <a
          className="project-gallery-frame"
          href={current.src}
          target="_blank"
          rel="noopener noreferrer"
          aria-label={`Open full-size ${current.alt} in a new tab`}
        >
          <Image
            key={current.src}
            src={current.src}
            alt={current.alt}
            fill
            sizes="(max-width: 760px) 100vw, 720px"
            onError={() => setFailed(true)}
          />
        </a>
      )}
    </div>
  );
}

function highlightTrace(line: string) {
  const parts = line.split(/(^\[[^\]]+\]|^\$|->|\b(?:connected|online|healthy|ok|all checks passed)\b)/g);
  return parts.map((part, i) => {
    if (i % 2 === 0) return part;
    const marker = part.startsWith('[') || part === '$' || part === '->';
    return <span key={i} className={marker ? 'trace-marker' : 'trace-success'}>{part}</span>;
  });
}

export default function ProjectVisual({ project }: { project: Project }) {
  const { visual } = project;
  const images = visual.media ?? [];
  const showGallery = visual.type !== 'terminal' && images.length > 0;
  if (!showGallery && !visual.lines.length) return null;

  return (
    <div className="project-visual">
      {showGallery && <Gallery key={project.id} title={project.title} images={images} />}
      {visual.lines.length > 0 && (
        <figure className="project-trace">
          <figcaption>{visual.title}</figcaption>
          <pre>{visual.lines.map((line, i) => (
            <span key={i}>{i > 0 && '\n'}{highlightTrace(line)}</span>
          ))}</pre>
        </figure>
      )}
    </div>
  );
}
