import { Octokit } from '@octokit/rest';
import { graphql } from '@octokit/graphql';
import { env } from '../config/env.js';
import { ApiQuota } from '../models/index.js';
import { ApiError } from '../utils/errors.js';

/** Levenshtein edit distance - how many single-letter edits turn a into b. */
export function editDistance(a, b) {
  const s = a.toLowerCase();
  const t = b.toLowerCase();
  const prev = Array.from({ length: t.length + 1 }, (_, j) => j);
  for (let i = 1; i <= s.length; i++) {
    let diag = prev[0];
    prev[0] = i;
    for (let j = 1; j <= t.length; j++) {
      const up = prev[j];
      prev[j] = Math.min(
        prev[j] + 1, // deletion
        prev[j - 1] + 1, // insertion
        diag + (s[i - 1] === t[j - 1] ? 0 : 1) // substitution
      );
      diag = up;
    }
  }
  return prev[t.length];
}

/** Order search hits so the closest spelling to what was typed comes first. */
export function rankSuggestions(typed, logins = []) {
  return [...new Set(logins)]
    .filter((login) => login.toLowerCase() !== typed.toLowerCase())
    .sort((a, b) => editDistance(typed, a) - editDistance(typed, b));
}

/**
 * Single gatekeeper for ALL GitHub REST & GraphQL API calls.
 * Tracks rate limits in ApiQuota (MongoDB), supports conditional ETag requests (If-None-Match),
 * and standardizes 404 / 403 error handling.
 */
class GitHubService {
  createClient(userToken) {
    const token = userToken || env.githubAppToken || undefined;
    const tokenType = userToken ? 'USER' : env.githubAppToken ? 'APP' : 'ANON';
    const octokit = new Octokit(token ? { auth: token } : {});
    return { octokit, token, tokenType };
  }

  async recordQuota(headers, tokenType, endpoint) {
    if (!headers) return null;
    const remainingRaw = headers['x-ratelimit-remaining'];
    const limitRaw = headers['x-ratelimit-limit'];
    const resetRaw = headers['x-ratelimit-reset'];

    if (remainingRaw === undefined || resetRaw === undefined) return null;

    const remaining = Number(remainingRaw);
    const limit = Number(limitRaw || (tokenType === 'ANON' ? 60 : 5000));
    const resetAt = new Date(Number(resetRaw) * 1000);

    try {
      await ApiQuota.create({
        tokenType,
        remaining,
        limit,
        resetAt,
        endpoint,
        sampledAt: new Date(),
      });
    } catch {
      // Non-fatal in unit tests or offline scenarios
    }

    return { remaining, limit, resetAt };
  }

  /**
   * GitHub logins are case-insensitive, so a 404 means the name really does
   * not exist. Ask the user-search API (one extra call, only on this failure
   * path) for the closest real logins to offer as "Did you mean...".
   */
  async suggestUsernames(username, { userToken = '' } = {}) {
    if (!username) return [];
    const { octokit } = this.createClient(userToken);
    // Search is not fuzzy, so a typo at the end ("torvaldsx") finds nothing.
    // Try the full name, then a shorter prefix - at most 2 calls, and they
    // come from GitHub's separate search quota, not the 5,000/h core quota.
    const queries = [
      ...new Set([username, username.slice(0, Math.max(3, username.length - 2))]),
    ];
    const found = [];
    for (const q of queries) {
      try {
        const res = await octokit.rest.search.users({ q: `${q} in:login`, per_page: 10 });
        found.push(...res.data.items.map((u) => u.login));
      } catch {
        break; // suggestions are best-effort; never mask the real 404
      }
      if (rankSuggestions(username, found).length) break;
    }
    return rankSuggestions(username, found)
      .filter((login) => editDistance(username, login) <= Math.max(2, username.length / 3))
      .slice(0, 3);
  }

  async notFoundError(username, userToken) {
    const suggestions = await this.suggestUsernames(username, { userToken });
    const hint = suggestions.length
      ? ` Did you mean ${suggestions.map((s) => `"${s}"`).join(', ')}?`
      : '';
    return new ApiError(
      404,
      'GITHUB_USER_NOT_FOUND',
      `No GitHub user '${username}' found.${hint}`,
      suggestions.map((s) => ({ suggestion: s }))
    );
  }

  handleGitHubError(err, username = '') {
    const status = err?.status || err?.response?.status;
    const headers = err?.response?.headers || {};

    if (status === 404) {
      throw new ApiError(
        404,
        'GITHUB_USER_NOT_FOUND',
        `No GitHub user '${username}' found.`
      );
    }

    if (status === 403 || status === 429) {
      const resetEpoch = Number(headers['x-ratelimit-reset'] || 0);
      const minsLeft = resetEpoch
        ? Math.max(1, Math.ceil((resetEpoch * 1000 - Date.now()) / 60000))
        : 15;
      throw new ApiError(
        429,
        'GITHUB_RATE_LIMITED',
        `GitHub API rate limit reached. Try again in ${minsLeft} min.`
      );
    }

    throw new ApiError(
      502,
      'GITHUB_UPSTREAM_ERROR',
      err?.message || 'GitHub API temporarily unavailable.'
    );
  }

  async getProfile(username, { userToken = '', etag = '' } = {}) {
    const { octokit, tokenType } = this.createClient(userToken);
    try {
      const res = await octokit.rest.users.getByUsername({
        username,
        headers: etag ? { 'If-None-Match': etag } : {},
      });

      await this.recordQuota(res.headers, tokenType, 'users.getByUsername');

      return {
        notModified: false,
        etag: res.headers.etag || '',
        apiCalls: 1,
        data: {
          name: res.data.name || res.data.login,
          bio: res.data.bio || '',
          avatarUrl: res.data.avatar_url || '',
          location: res.data.location || '',
          blog: res.data.blog || '',
          company: res.data.company || '',
          twitterUsername: res.data.twitter_username || '',
          htmlUrl: res.data.html_url || `https://github.com/${res.data.login}`,
          followers: res.data.followers || 0,
          following: res.data.following || 0,
          publicRepos: res.data.public_repos || 0,
          login: res.data.login,
        },
      };
    } catch (err) {
      if (err?.status === 304) {
        return { notModified: true, etag, apiCalls: 0, data: null };
      }
      if (err?.response?.headers) {
        await this.recordQuota(
          err.response.headers,
          tokenType,
          'users.getByUsername'
        );
      }
      if (err?.status === 404) {
        throw await this.notFoundError(username, userToken);
      }
      this.handleGitHubError(err, username);
    }
  }

  async listRepos(username, { userToken = '', etag = '' } = {}) {
    const { octokit, tokenType } = this.createClient(userToken);
    const allRepos = [];
    let apiCalls = 0;
    let firstPageEtag = '';

    try {
      for (let page = 1; page <= 3; page++) {
        const headers = page === 1 && etag ? { 'If-None-Match': etag } : {};
        const res = await octokit.rest.repos.listForUser({
          username,
          type: 'owner',
          sort: 'pushed',
          direction: 'desc',
          per_page: 100,
          page,
          headers,
        });

        apiCalls += 1;
        await this.recordQuota(res.headers, tokenType, 'repos.listForUser');

        if (page === 1) {
          firstPageEtag = res.headers.etag || '';
        }

        const mapped = res.data.map((r) => ({
          id: r.id,
          name: r.name,
          fullName: r.full_name,
          description: r.description || '',
          homepage: r.homepage || '',
          htmlUrl: r.html_url,
          stars: r.stargazers_count || 0,
          forks: r.forks_count || 0,
          size: r.size || 0,
          language: r.language || '',
          topics: Array.isArray(r.topics) ? r.topics : [],
          isFork: Boolean(r.fork),
          archived: Boolean(r.archived),
          pushedAt: r.pushed_at ? new Date(r.pushed_at).toISOString() : new Date(0).toISOString(),
        }));

        allRepos.push(...mapped);
        if (res.data.length < 100) break;
      }

      return {
        notModified: false,
        etag: firstPageEtag,
        apiCalls,
        data: allRepos,
      };
    } catch (err) {
      if (err?.status === 304) {
        return { notModified: true, etag, apiCalls: 0, data: null };
      }
      if (err?.response?.headers) {
        await this.recordQuota(
          err.response.headers,
          tokenType,
          'repos.listForUser'
        );
      }
      this.handleGitHubError(err, username);
    }
  }

  async getReadme(owner, repo, { userToken = '', etag = '' } = {}) {
    const { octokit, tokenType } = this.createClient(userToken);
    try {
      const res = await octokit.rest.repos.getReadme({
        owner,
        repo,
        headers: etag ? { 'If-None-Match': etag } : {},
      });

      await this.recordQuota(res.headers, tokenType, 'repos.getReadme');

      const raw = res.data?.content
        ? Buffer.from(res.data.content, 'base64').toString('utf8')
        : '';

      return {
        notModified: false,
        etag: res.headers.etag || '',
        apiCalls: 1,
        data: raw.slice(0, 6000),
      };
    } catch (err) {
      if (err?.status === 304) {
        return { notModified: true, etag, apiCalls: 0, data: null };
      }
      if (err?.status === 404) {
        return { notModified: false, etag: '', apiCalls: 1, data: '' };
      }
      if (err?.response?.headers) {
        await this.recordQuota(
          err.response.headers,
          tokenType,
          'repos.getReadme'
        );
      }
      return { notModified: false, etag: '', apiCalls: 1, data: '' };
    }
  }

  async getContributions(username, { userToken = '' } = {}) {
    const token = userToken || env.githubAppToken;
    if (!token) {
      return {
        apiCalls: 0,
        data: {
          totalContributions: 0,
          weeks: [],
          source: 'token_unavailable',
        },
      };
    }

    try {
      const client = graphql.defaults({
        headers: { authorization: `token ${token}` },
      });

      const query = `
        query($login: String!) {
          user(login: $login) {
            contributionsCollection {
              contributionCalendar {
                totalContributions
                weeks {
                  contributionDays {
                    date
                    contributionCount
                    color
                  }
                }
              }
            }
          }
        }
      `;

      const result = await client(query, { login: username });
      const calendar =
        result?.user?.contributionsCollection?.contributionCalendar;

      return {
        apiCalls: 1,
        data: {
          totalContributions: calendar?.totalContributions || 0,
          weeks: calendar?.weeks || [],
          source: 'graphql',
        },
      };
    } catch {
      return {
        apiCalls: 1,
        data: {
          totalContributions: 0,
          weeks: [],
          source: 'graphql_error',
        },
      };
    }
  }

  aggregateLanguages(repos = []) {
    const totals = {};
    for (const repo of repos) {
      if (repo.isFork || repo.fork || !repo.language) continue;
      const bytes = Math.max(1024, (repo.size || 1) * 1024);
      totals[repo.language] = (totals[repo.language] || 0) + bytes;
    }
    return totals;
  }
}

export const githubService = new GitHubService();
