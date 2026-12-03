import { Portfolio } from '../models/index.js';
import { githubService } from '../services/github.service.js';
import { improveReadme, parseGithubRepoUrl } from '../services/readme.service.js';
import { decryptToken } from '../utils/crypto.js';
import { ApiError, ok } from '../utils/errors.js';

/**
 * POST /portfolios/me/projects/:projectId/readme
 * AI-2 "Improve my README": fetch the current README of one of *my* GitHub
 * projects (1 conditional GitHub call) and return an improved version plus
 * a before/after quality score. Nothing is written to GitHub.
 */
export async function suggestReadme(req, res, next) {
  try {
    const portfolio = await Portfolio.findOne({ ownerId: req.user.id }).select('projects').lean();
    if (!portfolio) {
      throw new ApiError(404, 'PORTFOLIO_NOT_FOUND', 'Generate a portfolio first.');
    }

    const project = (portfolio.projects || []).find((p) => String(p.id) === String(req.params.projectId));
    if (!project) {
      throw new ApiError(404, 'PROJECT_NOT_FOUND', 'Project not found in your portfolio.');
    }
    const repoRef = parseGithubRepoUrl(project.repoUrl);
    if (project.isCustom || !repoRef) {
      throw new ApiError(400, 'NOT_A_GITHUB_REPO', 'Only projects linked to a GitHub repository have a README to improve.');
    }

    const userToken = req.user.githubToken ? decryptToken(req.user.githubToken) : '';
    const readme = await githubService.getReadme(repoRef.owner, repoRef.repo, { userToken });

    const result = await improveReadme(
      {
        owner: repoRef.owner,
        name: repoRef.repo,
        description: project.description?.value || '',
        language: project.language || '',
        topics: project.tags || [],
        homepage: project.liveUrl || '',
      },
      readme.data || ''
    );

    return ok(res, {
      projectId: String(project.id),
      repo: `${repoRef.owner}/${repoRef.repo}`,
      githubCalls: readme.apiCalls,
      ...result,
    });
  } catch (err) {
    next(err);
  }
}
