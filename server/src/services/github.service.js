import { Octokit } from '@octokit/rest';
import { graphql } from '@octokit/graphql';
import { env } from '../config/env.js';
import { prisma } from '../config/db.js';
import { ApiError } from '../utils/errors.js';

/**
 * Single gatekeeper for ALL GitHub REST & GraphQL API calls.
 * Tracks rate limits in ApiQuota (PostgreSQL), supports conditional ETag requests (If-None-Match),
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
      await prisma.apiQuota.create({
        data: {
          tokenType,
          remaining,
          limit,
          resetAt,
          endpoint,
          sampledAt: new Date(),
        },
      });
    } catch {
      // Non-fatal in unit tests or offline scenarios
    }

    return { remaining, limit, resetAt };
  }

  handleGitHubError(err, username = '') {
    const status = err?.status || err?.response?.status;
    const headers = err?.response?.headers || {};

    if (status === 404) {
      const lower = username.toLowerCase();
      const suggestion =
        username && username !== lower ? ` Did you mean "${lower}"?` : '';
      throw new ApiError(
        404,
        'GITHUB_USER_NOT_FOUND',
        `No GitHub user '${username}' found.${suggestion}`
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
