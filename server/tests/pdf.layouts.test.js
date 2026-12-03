import test from 'node:test';
import assert from 'node:assert/strict';
import { generateResumePdfBuffer, resumeStyles, RESUME_LAYOUTS } from '../src/services/pdf.service.js';

const portfolio = {
  displayName: 'Ada Lovelace',
  githubUsername: 'ada',
  slug: 'ada',
  contactEmail: 'ada@example.com',
  location: 'London',
  headline: { value: 'Full-Stack Engineer' },
  bio: { value: 'Builds analytical engines and the APIs around them.' },
  theme: { accent: '#C6FF3D', mode: 'dark', fontPair: 'modern' },
  projects: Array.from({ length: 6 }, (_, i) => ({
    id: String(i),
    title: `project-${i}`,
    description: { value: 'A project with a clear, two line description of what it does and why.' },
    tags: ['Node.js', 'MongoDB'],
    repoUrl: `https://github.com/ada/project-${i}`,
    liveUrl: i === 0 ? 'https://ada.dev' : '',
    visible: true,
    order: i,
  })),
  sections: [
    { type: 'EXPERIENCE', items: [{ id: 'e', title: 'Engineer', subtitle: 'Analytical Co', period: '2024 - now', description: 'Did things.' }] },
    { type: 'EDUCATION', items: [{ id: 'd', title: 'B.Tech CSE', subtitle: 'GLA University', period: '2023 - 2027' }] },
  ],
  snapshot: { languages: { JavaScript: 100, TypeScript: 50 } },
};

/** Count page objects in the PDF (each page is one "/Type /Page" entry). */
function pageCount(buffer) {
  return (buffer.toString('latin1').match(/\/Type\s*\/Page(?!s)/g) || []).length;
}

for (const layout of RESUME_LAYOUTS) {
  test(`${layout} layout renders a valid one-page PDF`, async () => {
    const pdf = await generateResumePdfBuffer({ ...portfolio, resumeLayout: layout });
    assert.equal(pdf.subarray(0, 5).toString(), '%PDF-');
    assert.equal(pageCount(pdf), 1);
  });
}

test('the layout option overrides the saved layout and unknown values fall back to classic', async () => {
  const modern = await generateResumePdfBuffer({ ...portfolio, resumeLayout: 'classic' }, { layout: 'modern' });
  const weird = await generateResumePdfBuffer({ ...portfolio, resumeLayout: 'neon' });
  assert.equal(pageCount(modern), 1);
  assert.equal(pageCount(weird), 1);
});

test('modern header text switches to dark ink on light accents and white on dark ones', () => {
  assert.equal(resumeStyles('modern', '#C6FF3D').name.color, '#0B0B0B');
  assert.equal(resumeStyles('modern', '#1E1B4B').name.color, '#FFFFFF');
  assert.equal(resumeStyles('classic').header.backgroundColor, undefined);
});
