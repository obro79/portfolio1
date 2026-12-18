import { expect, test } from '@playwright/test';
import { isCalendar, parseContributionCalendar } from '../src/data/contributions';

const cell = (date: string, label: string, level: number) => `
  <td class="ContributionCalendar-day" data-date="${date}" data-level="${level}" data-ix="2"></td>
  <tool-tip>
    ${label} on January 1st.
  </tool-tip>`;

test('reads GitHub counts and partial weeks in UTC', () => {
  const html = `<h2>1,001 contributions in the last year</h2>
    ${cell('2026-01-01', 'No contributions', 0)}
    ${cell('2026-01-02', '1 contribution', 1)}
    ${cell('2026-01-03', '1,000 contributions', 4)}`;
  expect(parseContributionCalendar(html)).toMatchObject({
    total: 1001,
    period: 'the last year',
    days: [
      { weekday: 4, count: 0, level: 0, week: 2 },
      { weekday: 5, count: 1, level: 1, week: 2 },
      { weekday: 6, count: 1000, level: 4, week: 2 }
    ]
  });
});

test('falls back to daily counts and rejects malformed calendars', () => {
  const valid = cell('2026-01-01', '1 contribution', 1);
  const calendar = parseContributionCalendar(valid);
  expect(calendar.total).toBe(1);
  expect(() => parseContributionCalendar('<html>Unavailable</html>')).toThrow();
  expect(() => parseContributionCalendar(valid + cell('2026-01-02', 'Unknown', 0))).toThrow();
  expect(() => parseContributionCalendar(valid.replace('data-ix="2"', ''))).toThrow();
  for (const week of [-1, 1.5, 1000000]) {
    expect(isCalendar({ ...calendar, days: [{ ...calendar.days[0], week }] })).toBe(false);
  }
});
