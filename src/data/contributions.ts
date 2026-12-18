import { profile } from './profile';

export interface ContributionDay {
  date: string;
  count: number;
  level: number;
  week: number;
  weekday: number;
}

export interface ContributionResponse {
  username: string;
  total: number;
  period: string;
  generatedAt: string;
  days: ContributionDay[];
}

// Reject malformed wire data before it can size or index the calendar grid.
export function isCalendar(value: unknown): value is ContributionResponse {
  const calendar = value as Partial<ContributionResponse> | null;
  return calendar?.username === profile.githubUsername &&
    typeof calendar.period === 'string' &&
    typeof calendar.generatedAt === 'string' && Number.isFinite(Date.parse(calendar.generatedAt)) &&
    typeof calendar.total === 'number' && Number.isSafeInteger(calendar.total) && calendar.total >= 0 &&
    Array.isArray(calendar.days) && calendar.days.length > 0 && calendar.days.length <= 54 * 7 &&
    calendar.days.every(day =>
      typeof day?.date === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(day.date) &&
      new Date(day.date).getUTCDay() === day.weekday &&
      Number.isInteger(day.week) && day.week >= 0 && day.week < 54 &&
      Number.isSafeInteger(day.count) && day.count >= 0 &&
      Number.isInteger(day.level) && day.level >= 0 && day.level <= 4
    );
}

function attribute(cell: string, name: string) {
  return cell.match(new RegExp(`\\bdata-${name}="([^"]+)"`))?.[1];
}

function numberFromLabel(value: string) {
  return Number(value.replace(/,/g, ''));
}

export function parseContributionCalendar(html: string): ContributionResponse {
  const heading = html.match(/<h2\b[^>]*>\s*([\d,]+)\s+contributions?\s*(?:in\s+([^<\n]+))?/i);
  const cells = /<td\b([^>]*\bdata-date="[^"]+"[^>]*)>\s*<\/td>\s*(?:<tool-tip\b[^>]*>([^<]*)<\/tool-tip>)?/gi;
  const days: ContributionDay[] = [];

  for (const [, cell, label] of Array.from(html.matchAll(cells))) {
    const date = attribute(cell, 'date') ?? '';
    const count = label?.match(/^\s*(No|[\d,]+)\s+contributions?\b/i)?.[1];
    if (!count) throw new Error('Missing GitHub contribution count');
    days.push({
      date,
      count: /^no$/i.test(count) ? 0 : numberFromLabel(count),
      level: Number(attribute(cell, 'level')),
      week: Number(attribute(cell, 'ix')),
      weekday: new Date(date).getUTCDay()
    });
  }

  const calendar = {
    username: profile.githubUsername,
    total: heading ? numberFromLabel(heading[1]) : days.reduce((sum, day) => sum + day.count, 0),
    period: heading?.[2]?.trim() || 'the latest GitHub calendar',
    generatedAt: new Date().toISOString(),
    days
  };
  if (!isCalendar(calendar)) throw new Error('Invalid GitHub contribution calendar');
  return calendar;
}
