import { useEffect, useMemo, useState, type KeyboardEvent } from 'react';
import SectionHeader from './SectionHeader';
import { isCalendar, type ContributionDay, type ContributionResponse } from '../data/contributions';
import { profile } from '../data/profile';

function navigateDays(event: KeyboardEvent<HTMLDivElement>) {
  if (event.altKey || event.ctrlKey || event.metaKey) return;
  const offsets: Record<string, number> = { ArrowLeft: -7, ArrowRight: 7, ArrowUp: -1, ArrowDown: 1 };
  const key = event.key;
  if (!(key in offsets) && key !== 'Home' && key !== 'End') return;
  event.preventDefault();
  const buttons = Array.from(event.currentTarget.querySelectorAll('button'));
  const index = buttons.indexOf(event.target as HTMLButtonElement);
  const next = key === 'Home' ? 0 : key === 'End' ? buttons.length - 1 : index + offsets[key];
  buttons[Math.min(buttons.length - 1, Math.max(0, next))]?.focus();
}

function describeDay(day: ContributionDay) {
  return `${day.count} contribution${day.count === 1 ? '' : 's'} on ${day.date}`;
}

const WEEKDAY_LABELS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const MONTH_LABELS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

export default function GitHubContributions() {
  const [data, setData] = useState<ContributionResponse | null>(null);
  const [selectedDate, setSelectedDate] = useState<string>();
  const [error, setError] = useState(false);
  const [retry, setRetry] = useState(0);

  useEffect(() => {
    let stopped = false;
    let refresh: number;
    let timeout: number;
    let controller: AbortController;

    async function loadContributions() {
      controller = new AbortController();
      timeout = window.setTimeout(() => controller.abort(), 15000);
      try {
        const response = await fetch('/api/github-contributions', { signal: controller.signal });
        if (!response.ok) throw new Error('GitHub unavailable');
        const calendar = await response.json();
        if (!isCalendar(calendar)) throw new Error('Invalid calendar');
        if (!stopped) {
          setData(calendar);
          setError(false);
        }
      } catch {
        if (!stopped) setError(true);
      } finally {
        window.clearTimeout(timeout);
        if (!stopped) refresh = window.setTimeout(loadContributions, 300000);
      }
    }

    loadContributions();
    return () => {
      stopped = true;
      controller.abort();
      window.clearTimeout(timeout);
      window.clearTimeout(refresh);
    };
  }, [retry]);

  const weeks = useMemo(() => {
    const days = data?.days ?? [];
    const length = Math.max(52, ...days.map(day => day.week)) + 1;
    const calendar = Array.from({ length }, () => Array<ContributionDay | null>(7).fill(null));
    for (const day of days) calendar[day.week][day.weekday] = day;
    return calendar;
  }, [data]);

  const selected = data?.days.find(day => day.date === selectedDate) ?? weeks.flat().findLast(day => day);
  return (
    <section className="section contributions-section" id="contributions">
      <div className="container">
        <SectionHeader title="GitHub Activity" command="git log" />
        <div className="activity-meta">
          <div role="status">
            {data && <><strong>{data.total.toLocaleString()} contribution{data.total === 1 ? '' : 's'}</strong> in {data.period}</>}
            {error ? (
              <div>
                {data ? 'Refresh failed.' : 'Calendar unavailable.'}{' '}
                <button type="button" onClick={() => { setError(false); setRetry(n => n + 1); }}>
                  Retry
                </button>
              </div>
            ) : !data && 'Loading contributions…'}
          </div>
          <a href={profile.github} target="_blank" rel="noopener noreferrer">
            github.com/{profile.githubUsername}
          </a>
        </div>
        {(data || !error) && (
          <div className="contrib-calendar">
            <div className="contrib-weekdays" aria-hidden="true">
              {WEEKDAY_LABELS.map((label, index) => <span key={label}>{index % 2 ? label : ''}</span>)}
            </div>
            <div className="contrib-scroll" role="region" aria-label="GitHub contribution calendar. Use arrow keys to explore dates." onKeyDown={navigateDays}>
              <div className="contrib-grid">
                {weeks.map((week, i) => {
                  const first = week.find(day => day?.date.endsWith('-01'));
                  const month = first && MONTH_LABELS[new Date(first.date).getUTCMonth()];
                  return (
                    <div key={i} className="contrib-week">
                      <span>{i < weeks.length - 1 && month}</span>
                      {week.map((day, j) => day ? (
                        <button
                          key={j}
                          type="button"
                          className="contrib-day"
                          data-level={day.level}
                          title={describeDay(day)}
                          aria-label={describeDay(day)}
                          tabIndex={day === selected ? 0 : -1}
                          onFocus={() => setSelectedDate(day.date)}
                          onClick={event => event.currentTarget.focus()}
                        />
                      ) : (
                        <span key={j} className="contrib-day" data-level={data ? undefined : 0} />
                      ))}
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        )}
        {data && (
          <div className="activity-meta contrib-footer">
            {selected && <span className="contrib-detail">{describeDay(selected)}</span>}
            <span className="contrib-updated">Updated {new Date(data.generatedAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}</span>
            <div className="contrib-legend">
              Less
              {[0, 1, 2, 3, 4].map(level => <span key={level} className="contrib-day" data-level={level} />)}
              More
            </div>
          </div>
        )}
      </div>
    </section>
  );
}
