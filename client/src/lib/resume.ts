import { getApiBaseUrl, getToken } from './api';

function fileNameFromDisposition(value: string | null): string | null {
  const match = value ? /filename="?([^";]+)"?/i.exec(value) : null;
  return match?.[1] || null;
}

/** Downloads the authenticated creator's current (including unpublished) PDF. */
export async function downloadDraftResume(): Promise<void> {
  const token = getToken();
  if (!token) throw new Error('Please sign in to download your resume.');
  const response = await fetch(`${getApiBaseUrl()}/portfolios/me/resume.pdf`, {
    headers: { Authorization: `Bearer ${token}` },
    cache: 'no-store',
  });
  if (!response.ok) {
    const payload = await response.json().catch(() => null);
    throw new Error(payload?.error?.message || 'Unable to create your resume PDF.');
  }
  const file = await response.blob();
  if (file.type && file.type !== 'application/pdf') throw new Error('Unexpected resume file type.');
  const url = URL.createObjectURL(file);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = fileNameFromDisposition(response.headers.get('content-disposition')) || 'gitfolio-resume.pdf';
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 1_000);
}
