// Small, consistent line icons for the portfolio controls.
const icons = {
  terminal: <path d="m4 5 7 7-7 7m9 0h7" />,
  portfolio: <path d="M3 3.5h18v17H3zM3 9h18M9 9v11" />,
  pause: <path d="M8 5v14M16 5v14" strokeWidth="3" />,
  play: <path d="M6 4v16l13-8z" fill="currentColor" />,
  menu: <path d="M3 6h18M3 12h18M3 18h18" />,
  close: <path d="m5 5 14 14M19 5 5 19" />,
  mail: <path d="M2 5h20v14H2zM2 6l10 7L22 6" />,
  down: <path d="M12 3v17m-7-7 7 7 7-7" />,
  up: <path d="M12 21V4m-7 7 7-7 7 7" />,
  external: <path d="M5 19 19 5M6 5h13v13" />,
  pin: <><path d="M20 10c0 5-8 12-8 12S4 15 4 10a8 8 0 0 1 16 0Z"/><circle cx="12" cy="10" r="2.8"/></>,
  github: <path d="M9 21.5v-3.3c-3.4.8-4.2-1.2-4.2-1.2-.6-1.5-1.5-1.8-1.5-1.8M15 21.5v-3.6a3.5 3.5 0 0 0-.9-2.6c2.9-.3 6-1.4 6-6a4.8 4.8 0 0 0-1.3-3.4 4.5 4.5 0 0 0-.1-3.4s-1.1-.4-3.7 1.3a13 13 0 0 0-6 0C6.4 2.1 5.3 2.5 5.3 2.5a4.5 4.5 0 0 0-.1 3.4 4.8 4.8 0 0 0-1.3 3.4c0 4.6 3.1 5.7 6 6a3.5 3.5 0 0 0-.9 2.6" />,
  linkedin: <><rect x="3" y="3" width="18" height="18" rx="2"/><path d="M7.5 11v6M7.5 7.4v.2M11.5 17v-6m0 2.6a2.6 2.6 0 0 1 5.2 0V17" strokeWidth="2.1"/></>,
  file: <path d="M5 2h9l5 5v15H5zM14 2v6h5M9 12h6m-6 4h4" />,
  trophy: <path d="M6 3h12v5a6 6 0 0 1-12 0zm0 2H2v1a6 6 0 0 0 5 6m11-7h4v1a6 6 0 0 1-5 6m-5 2v6m-5 1h10" />,
  plus: <path d="M5 12h14M12 5v14" />,
  minus: <path d="M5 12h14" />,
  copy: <><rect x="8" y="8" width="12" height="13" rx="2"/><path d="M15 5V3H3v13h2"/></>,
  check: <path d="m4 12 5 5L20 6" />,
};

export default function Icon({ name, size = 18 }: { name: keyof typeof icons; size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor"
      strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      {icons[name]}
    </svg>
  );
}
