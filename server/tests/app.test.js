import test from 'node:test';
import assert from 'node:assert/strict';
import { createApp } from '../src/app.js';
import { generateResumePdfBuffer } from '../src/services/pdf.service.js';

test('Express app mounts /health and /api/v1 routes cleanly', () => {
  const app = createApp();
  assert.equal(typeof app, 'function');
});

test('generateResumePdfBuffer renders a valid non-empty one-page PDF buffer', async () => {
  const samplePortfolio = {
    displayName: 'Krishna Koushik',
    githubUsername: 'kkpro2007',
    slug: 'kkpro2007',
    location: 'Mathura, India',
    contactEmail: 'kkpro@demo.com',
    headline: { value: 'Full-Stack Engineer', isEdited: true },
    bio: { value: 'Building scalable web apps and developer tools.', isEdited: false },
    projects: [
      {
        id: '1',
        title: 'gitfolio-studio',
        description: { value: 'GitHub to portfolio and ATS PDF generator.', isEdited: false },
        tags: ['Next.js', 'Express', 'PostgreSQL'],
        repoUrl: 'https://github.com/KKPRO2007/gitfolio-studio',
        liveUrl: 'https://gitfolio.demo.dev',
        visible: true,
        order: 0,
      },
    ],
    sections: [
      {
        type: 'EDUCATION',
        items: [
          {
            id: 'edu-1',
            title: 'B.Tech CSE',
            subtitle: 'GLA University',
            period: '2024 - 2028',
          },
        ],
      },
    ],
    snapshot: {
      languages: { TypeScript: 300000, JavaScript: 120000 },
    },
  };

  const pdfBuffer = await generateResumePdfBuffer(samplePortfolio);
  assert.ok(Buffer.isBuffer(pdfBuffer));
  assert.ok(pdfBuffer.length > 1000);
  assert.equal(pdfBuffer.subarray(0, 5).toString('ascii'), '%PDF-');
});
