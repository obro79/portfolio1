import type { NextApiRequest, NextApiResponse } from 'next';
import { parseContributionCalendar, type ContributionResponse } from '../../src/data/contributions';
import { profile } from '../../src/data/profile';

const GITHUB_CONTRIBUTIONS_URL = `https://github.com/users/${profile.githubUsername}/contributions`;

export default async function handler(
  _req: NextApiRequest,
  res: NextApiResponse<ContributionResponse | { error: string }>
) {
  try {
    const response = await fetch(GITHUB_CONTRIBUTIONS_URL, {
      signal: AbortSignal.timeout(10000),
      headers: {
        Accept: 'text/html',
        'User-Agent': `${profile.host} portfolio`
      }
    });

    if (!response.ok) {
      throw new Error(`GitHub responded with ${response.status}`);
    }

    const calendar = parseContributionCalendar(await response.text());
    res.setHeader('Cache-Control', 's-maxage=300, stale-while-revalidate=900');
    res.status(200).json(calendar);
  } catch (error) {
    res.status(502).json({
      error: error instanceof Error ? error.message : 'Unable to load GitHub contributions'
    });
  }
}
