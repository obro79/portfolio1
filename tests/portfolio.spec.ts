import { readFile } from 'node:fs/promises';
import { expect, test, type Locator, type Page } from '@playwright/test';
import { profile, experiences } from '../src/data/profile';
import { projectCategories, projects } from '../src/data/projects';

// Loaded into the page by the accessibility test.
declare const axe: typeof import('axe-core');

const coinbase = /ws-feed\.exchange\.coinbase\.com/;
const calendar = {
  username: profile.githubUsername,
  generatedAt: '2026-01-02T20:00:00Z',
  total: 3,
  period: 'the last year',
  days: [
    { date: '2026-01-01', week: 52, weekday: 4, level: 1, count: 1 },
    { date: '2026-01-02', week: 52, weekday: 5, level: 2, count: 2 },
  ],
};

// Keep the suite independent of external services and the user's clipboard.
test.beforeEach(async ({ page }) => {
  await page.route('**/api/github-contributions', route => route.fulfill({ json: calendar }));
  await page.routeWebSocket(coinbase, socket => {
    socket.onMessage(() => socket.send(JSON.stringify({
      type: 'ticker', product_id: 'BTC-USD', price: '101.50', open_24h: '100',
    })));
  });
  await page.route('https://stackblitz.com/**', route => route.abort());
  await page.goto('/');
  await expect(page.locator('.contrib-detail')).toContainText('2026-01-02');
});

async function expectImageLoaded(image: Locator) {
  await expect(image).toBeVisible();
  await expect.poll(() => image.evaluate(el => (el as HTMLImageElement).naturalWidth)).toBeGreaterThan(0);
}

function button(page: Page, name: string) {
  return page.getByRole('button', { name, exact: true });
}

test('the skyline and every experience logo load as local images', async ({ page }) => {
  await expectImageLoaded(page.locator('.vancouver img'));
  const logos = page.locator('#experience summary img');
  await expect(logos).toHaveCount(experiences.length);
  for (let index = 0; index < experiences.length; index++) {
    await expect(logos.nth(index)).toHaveAttribute('src', experiences[index].logo);
    await expectImageLoaded(logos.nth(index));
  }
});

test('the skyline clears the hero copy and centers below it on mobile', async ({ page }) => {
  async function layout(width: number, height: number) {
    await page.setViewportSize({ width, height });
    return page.evaluate(() => {
      const copy = document.querySelector('.hero-content')!.getBoundingClientRect();
      const art = document.querySelector('.harbour')!.getBoundingClientRect();
      return {
        gap: art.left - copy.right,
        below: art.top - copy.bottom,
        offset: art.left + art.width / 2 - document.documentElement.clientWidth / 2,
      };
    });
  }

  expect((await layout(935, 674)).gap).toBeGreaterThanOrEqual(16);
  const mobile = await layout(390, 844);
  expect(mobile.below).toBeGreaterThanOrEqual(0);
  expect(Math.abs(mobile.offset)).toBeLessThan(2);
});

test('filters, projects and gallery images agree with the project data', async ({ page }) => {
  await page.getByRole('link', { name: 'View projects' }).click();
  for (const category of projectCategories) {
    await button(page, category).click();
    const matching = projects.filter(p => category === 'all' || p.categories.includes(category));
    await expect(page.locator('.project-file span:first-of-type')).toHaveText(matching.map(p => p.slug));
    await expect(page.locator('.project-file[aria-pressed=true]')).toHaveCount(1);
  }
  await button(page, 'all').click();
  for (const project of projects) {
    await page.getByRole('button', { name: new RegExp(project.slug) }).click();
    await expect(page.locator('.project-preview h3')).toHaveText(project.title);
    await expect(page.getByLabel('Select project')).toHaveValue(project.id);
    for (const image of project.visual.media ?? []) {
      await page.getByRole('radio', { name: image.title, exact: true }).check();
      await expectImageLoaded(page.getByAltText(image.alt));
      await expect(page.locator('.project-gallery-frame')).toHaveAttribute('href', image.src);
    }
  }
});

test('returning from a demo restores project, screenshot, filter, position and focus', async ({ page }) => {
  await page.getByRole('link', { name: 'View projects' }).click();
  await button(page, 'hackathon').click();
  await page.getByRole('button', { name: /recruit\.md/ }).click();
  await page.getByRole('radio', { name: 'system' }).check();
  const run = button(page, 'Run demo');
  await run.focus();
  const scroll = await page.evaluate(() => scrollY);
  await run.press('Enter');
  await expect(page.locator('.terminal-statusbar')).toContainText('recruit.md');
  await button(page, 'Portfolio').click();
  await expect(page).toHaveURL(/#projects$/);
  await expect(button(page, 'hackathon')).toHaveAttribute('aria-pressed', 'true');
  await expect(page.getByRole('radio', { name: 'system' })).toBeChecked();
  await expect(run).toBeFocused();
  await expect.poll(() => page.evaluate(() => scrollY)).toBe(scroll);
});

test('a direct section link wins over a saved terminal preference', async ({ page }) => {
  await button(page, 'Terminal').click();
  await page.reload();
  await expect(page.getByLabel('Terminal command')).toBeVisible();
  await page.goto('/#contact');
  await page.reload();
  await expect(page.locator('#contact')).toBeInViewport();
  await expect(page.getByLabel('Terminal command')).toBeHidden();
});

test('mobile navigation closes and enlarged text fits the screen', { tag: '@mobile' }, async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  const menu = button(page, 'Open navigation menu');
  await menu.click();
  await page.keyboard.press('Escape');
  await expect(menu).toBeFocused();
  await menu.click();
  await page.getByRole('link', { name: 'projects', exact: true }).click();
  await expect(menu).toHaveAttribute('aria-expanded', 'false');
  const picker = page.getByLabel('Select project');
  await picker.selectOption('rehabify');
  await expect(page.locator('.project-preview h3')).toHaveText('Rehabify');
  for (const size of [100, 200]) {
    await page.evaluate(percent => { document.documentElement.style.fontSize = percent + '%'; }, size);
    for (const width of [320, 352, 390, 768, 931, 1440]) {
      await page.setViewportSize({ width, height: 844 });
      if (width <= 390) {
        const height = await picker.evaluate(el => el.getBoundingClientRect().height);
        expect(height).toBeGreaterThanOrEqual(46 * size / 100);
      }
      const overflow = await page.evaluate(() => Array.from(document.querySelectorAll(
        'html, .header-content, .hero-content, .hero-actions, .experience-title, .contact-email'
      )).filter(el => el.scrollWidth > el.clientWidth + 1).map(el => el.className || el.tagName));
      expect(overflow, width + 'px at ' + size + '%').toEqual([]);
    }
  }
});

test('contact supports clipboard success and manual copy after denial', async ({ page }) => {
  await expect(page.getByRole('link', { name: profile.email })).toHaveAttribute('href', 'mailto:' + profile.email);
  await page.evaluate(() => Object.defineProperty(navigator, 'clipboard', { value: {
    writeText: async (value: string) => {
      if (document.body.dataset.copied) throw new Error('Permission denied');
      document.body.dataset.copied = value;
    }
  }}));
  const copy = button(page, 'Copy email address');
  const result = page.locator('#contact [role=status]');
  await copy.click();
  await expect(page.locator('body')).toHaveAttribute('data-copied', profile.email);
  await expect(result).toHaveText('Copied');
  await copy.click();
  await expect(result).toContainText('manually');
});

test('malformed activity data stays isolated and keyboard navigation works after retry', async ({ page }) => {
  const invalid = { ...calendar, days: [{ ...calendar.days[0], week: -1 }] };
  await page.route('**/api/github-contributions', route => route.fulfill({ json: invalid }), { times: 1 });
  await page.reload();
  await button(page, 'Retry').click();
  const latest = button(page, '2 contributions on 2026-01-02');
  await latest.press('ArrowUp');
  await expect(button(page, '1 contribution on 2026-01-01')).toBeFocused();
  await expect(page.locator('.contrib-detail')).toContainText('2026-01-01');
  await page.keyboard.press('End');
  await expect(latest).toBeFocused();
  await expect(page.getByRole('row', { name: /BTC/ })).toContainText('+1.50%');
});

test('unavailable sandbox offers a source link, retry and keyboard exit', async ({ page }) => {
  await page.getByRole('button', { name: /echome\.md/ }).click();
  const open = button(page, 'Open sandbox');
  await open.click();
  const dialog = page.getByRole('dialog');
  await expect(dialog.locator('iframe')).toHaveAttribute('title', /StackBlitz editor/);
  await expect(dialog.getByRole('alert')).toBeVisible({ timeout: 16_000 });
  await expect(dialog.getByRole('link')).toHaveAttribute('href', 'https://github.com/obro79/stormhacks');
  await button(page, 'Retry').click();
  await expect(dialog.getByRole('status')).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(dialog).toBeHidden();
  await expect(open).toBeFocused();
});

test('terminal examples keep each command beside its description on phones', { tag: '@mobile' }, async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await button(page, 'Terminal').click();
  const input = page.getByLabel('Terminal command');
  await input.fill('help');
  await input.press('Enter');
  const guides = page.locator('.terminal-examples');
  await expect(guides).toHaveCount(2);
  for (const width of [320, 390]) {
    await page.setViewportSize({ width, height: 844 });
    const aligned = await guides.locator('dt').evaluateAll(terms => terms.every(term => {
      const command = term.getBoundingClientRect();
      const description = term.nextElementSibling!.getBoundingClientRect();
      return command.right < description.left && description.right <= innerWidth && command.top === description.top;
    }));
    expect(aligned).toBe(true);
  }
  await input.fill('clear');
  await input.press('Enter');
  await expect(guides).toHaveCount(0);
});

test('enlarged terminal help fits a narrow phone without clipping the prompt', { tag: '@mobile' }, async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 568 });
  await page.evaluate(() => { document.documentElement.style.fontSize = '200%'; });
  await button(page, 'Terminal').click();
  const input = page.getByLabel('Terminal command');
  await input.fill('help');
  await input.press('Enter');
  await expect(page.locator('.terminal-examples')).toHaveCount(2);
  await expect(page.getByRole('heading', { name: 'terminal', exact: true })).toBeVisible();
  await expect(input).toBeInViewport();
  const clipped = await page.locator(
    '.terminal-container, .terminal-header, .terminal-title, .terminal-workspace, .terminal-body, .terminal-input-line, .terminal-statusbar'
  ).evaluateAll(elements => elements.filter(el =>
    el.scrollWidth > el.clientWidth + 1 || el.getBoundingClientRect().right > innerWidth + 1
  ).map(el => el.className));
  expect(clipped).toEqual([]);
  const stacked = await page.locator('.terminal-examples dt').evaluateAll(terms => terms.every(term => {
    const description = term.nextElementSibling!.getBoundingClientRect();
    // Firefox can report slightly different subpixel values for the same grid line.
    return description.top >= term.getBoundingClientRect().bottom - 0.5;
  }));
  expect(stacked).toBe(true);
});

test('shell paths, completion, history, project links and résumé stay usable', async ({ page }) => {
  await button(page, 'Terminal').click();
  const input = page.getByLabel('Terminal command');
  const last = page.locator('.terminal-line').last();
  async function enter(value: string) {
    await input.fill(value);
    await input.press('Enter');
  }
  await enter('asdfasd');
  await expect(last).toContainText('command not found');
  await expect(input).toBeFocused();
  await expect(input).toHaveCSS('box-shadow', 'none');
  const prompt = page.locator('.terminal-input-line').getByText('$', { exact: true });
  await expect(prompt).toHaveCSS('color', await input.evaluate(el => getComputedStyle(el).caretColor));
  await expect(prompt).toHaveCSS('font-weight', '700');
  await enter('cd projects');
  await input.fill('cat /abo');
  await input.press('Tab');
  await expect(input).toHaveValue('cat /about.txt');
  await input.press('Enter');
  await expect(last).toContainText(profile.name);
  await input.fill('draft');
  await input.press('ArrowUp');
  await input.press('ArrowDown');
  await expect(input).toHaveValue('draft');
  for (const project of projects) {
    await enter('cat ' + project.slug);
    for (const url of Object.values(project.links)) {
      await expect(last.getByRole('link', { name: url, exact: true })).toHaveAttribute('href', url);
    }
  }
  await enter('cd /');
  await enter('pwd');
  await expect(last).toHaveText('~');
  await enter('resume');
  const download = page.waitForEvent('download');
  await last.locator('a[download]').click();
  const file = await download;
  expect(file.suggestedFilename()).toBe('Owen_Fisher_Resume.txt');
  const resume = await readFile(await file.path(), 'utf8');
  for (const role of experiences) expect(resume).toContain(role.company);
  expect(resume).toContain(profile.email);
});

test('market data reconnects and ignores malformed quotes', async ({ page }) => {
  let attempts = 0;
  await page.routeWebSocket(coinbase, socket => {
    socket.onMessage(() => {
      if (++attempts === 1) return socket.close();
      const quote = { type: 'ticker', product_id: 'BTC-USD', open_24h: '100' };
      for (const price of ['95.55', true, 'NaN', null]) {
        socket.send(JSON.stringify({ ...quote, price }));
      }
    });
  });
  await page.reload();
  await expect(page.locator('.feed-state')).toHaveText('Reconnecting');
  await expect(page.locator('.feed-state')).toHaveText('Live', { timeout: 7000 });
  await expect(page.getByRole('row', { name: /BTC/ })).toContainText('$95.55$100.00-4.45%');
});

test('failed screenshot loads can be retried in place', async ({ page }) => {
  await page.route('**/_next/image?*', route => route.abort(), { times: 1 });
  await page.getByRole('button', { name: /rehabify\.md/ }).click();
  const gallery = page.locator('.project-gallery');
  await gallery.scrollIntoViewIfNeeded();
  await gallery.getByRole('button', { name: 'Retry' }).click({ timeout: 5000 });
  await expectImageLoaded(gallery.locator('img'));
});

test('terminal cancels a running demo and keeps its theme out of the portfolio', async ({ page }) => {
  await button(page, 'Terminal').click();
  const input = page.getByLabel('Terminal command');
  await input.fill('theme dracula');
  await input.press('Enter');
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'dracula');
  await page.reload();
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'dracula');
  await page.clock.install();
  await input.fill('run flux');
  await input.press('Enter');
  await expect(page.locator('.terminal-output')).toContainText('FLUX DATA PIPELINE');
  await input.press('Control+c');
  await page.clock.fastForward(11_000);
  await expect(page.locator('.terminal-line').last()).toContainText('^C');
  await button(page, 'Close terminal').click();
  await expect(page.locator('html')).not.toHaveAttribute('data-theme');
});

test('Enter never activates Close when a terminal sandbox reopens from cache', async ({ page }) => {
  await button(page, 'Terminal').click();
  const input = page.getByLabel('Terminal command');
  const dialog = page.getByRole('dialog');
  for (const command of ['code echome', 'sandbox voice-interviewer']) {
    await input.fill(command);
    await input.press('Enter');
    await expect(dialog).toBeVisible();
    await expect(button(page, 'Close StackBlitz')).toBeFocused();
    await page.keyboard.press('Escape');
    await expect(input).toBeFocused();
  }
});

test('portfolio and built-in terminal themes pass automated accessibility checks', async ({ page }) => {
  await page.addScriptTag({ path: require.resolve('axe-core/axe.min.js') });
  async function checkView(name: string) {
    const violations = await page.evaluate(async () => {
      const result = await axe.run(document, {
        runOnly: { type: 'tag', values: ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'best-practice'] },
      });
      return result.violations.map(rule => ({ id: rule.id, targets: rule.nodes.map(node => node.target) }));
    });
    expect(violations, name).toEqual([]);
  }

  await checkView('Portfolio');
  await button(page, 'Terminal').click();
  const input = page.getByLabel('Terminal command');
  for (const theme of ['default', 'dracula', 'gruvbox', 'solarized']) {
    await input.fill('theme ' + theme);
    await input.press('Enter');
    await expect(page.locator('.terminal-statusbar')).toContainText('theme: ' + theme);
    await checkView(theme);
  }
});

test('the ferry bobs without controls and the whole skyline respects reduced motion', async ({ page }) => {
  const canvas = page.locator('.harbour canvas');
  const frame = () => canvas.evaluate(el => (el as HTMLCanvasElement).toDataURL());
  await expect(canvas).toBeHidden();
  const blank = await frame();
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  await expect(canvas).toBeVisible();
  await expect(page.locator('.vancouver figcaption')).toHaveText(profile.location);
  await expect(page.locator('.vancouver button')).toHaveCount(0);
  // Track the red hull in a vertical strip clear of its reflection and the wake.
  const hullPosition = () => canvas.evaluate(el => {
    const ctx = (el as HTMLCanvasElement).getContext('2d')!;
    const { data } = ctx.getImageData(448, 540, 1, 15);
    for (let i = 0; i < data.length; i += 4) {
      if (data[i] > 100 && data[i + 1] < 55 && data[i + 2] < 75) return i / 4;
    }
    return null;
  });
  const positions = new Set<number>();
  await expect.poll(async () => {
    const y = await hullPosition();
    if (y !== null) positions.add(y);
    return positions.size;
  }).toBeGreaterThan(1);
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await expect(canvas).toBeHidden();
  await expect.poll(async () => (await frame()) === blank).toBe(true);
  await expectImageLoaded(page.locator('.vancouver img'));
});
