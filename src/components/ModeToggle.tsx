import Icon from './Icon';

export type ViewMode = 'standard' | 'terminal';

export interface ModeToggleProps {
  mode: ViewMode;
  onModeChange: (mode: ViewMode) => void;
}

export default function ModeToggle({ mode, onModeChange }: ModeToggleProps) {
  return (
    <div className="mode-toggle" role="group" aria-label="View mode">
      <button
        aria-pressed={mode === 'standard'}
        aria-label="Portfolio"
        onClick={() => onModeChange('standard')}
      >
        <Icon name="portfolio" size={16} />
        <span>Portfolio</span>
      </button>
      <button
        aria-pressed={mode === 'terminal'}
        aria-label="Terminal"
        onClick={() => onModeChange('terminal')}
      >
        <Icon name="terminal" size={16} />
        <span>Terminal</span>
      </button>
    </div>
  );
}
