'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import {
  DndContext,
  closestCenter,
  PointerSensor,
  useSensor,
  useSensors,
  type DragEndEvent,
} from '@dnd-kit/core';
import {
  SortableContext,
  useSortable,
  verticalListSortingStrategy,
  arrayMove,
} from '@dnd-kit/sortable';
import { CSS } from '@dnd-kit/utilities';
import {
  Check,
  Download,
  Eye,
  EyeOff,
  Globe,
  GripVertical,
  Sparkles,
  Loader2,
  Monitor,
  Plus,
  RefreshCw,
  Smartphone,
  Trash2,
  Undo2,
  ExternalLink,
} from 'lucide-react';
import { Navbar } from '@/components/Navbar';
import { apiFetch, ApiClientError, getToken } from '@/lib/api';
import type {
  PortfolioData,
  ProjectItem,
  SectionType,
  TemplateKey,
} from '@/types/portfolio';
import { PortfolioRenderer } from '@/components/templates/PortfolioRenderer';
import { createPortfolioZip } from '@/lib/static-export';
import { downloadDraftResume } from '@/lib/resume';
import { ResumeReadiness } from '@/components/resume/ResumeReadiness';
import { ReadmeImprover } from '@/components/editor/ReadmeImprover';

function SortableProjectCard({
  project,
  onChange,
  onToggleVisible,
  onRemoveCustom,
  onImproveReadme,
}: {
  project: ProjectItem;
  onChange: (updated: ProjectItem) => void;
  onToggleVisible: () => void;
  onRemoveCustom?: () => void;
  onImproveReadme?: () => void;
}) {
  const { attributes, listeners, setNodeRef, transform, transition } =
    useSortable({ id: project.id });

  const style = {
    transform: CSS.Transform.toString(transform),
    transition,
  };

  return (
    <div
      ref={setNodeRef}
      style={style}
      className="rounded-xl border border-line bg-shell p-3.5"
    >
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <button
            type="button"
            aria-label="Drag to reorder"
            {...attributes}
            {...listeners}
            className="cursor-grab text-ink/50 hover:text-white"
          >
            <GripVertical className="h-4 w-4" />
          </button>
          <span className="text-sm font-semibold text-white">
            {project.title}
          </span>
          {project.description?.isEdited && (
            <span className="rounded bg-accent/15 px-1.5 py-0.5 text-[10px] text-accent">
              Edited
            </span>
          )}
          {project.isMissing && (
            <span className="rounded bg-danger/15 px-1.5 py-0.5 text-[10px] text-danger">
              Deleted on GitHub
            </span>
          )}
          {project.isCustom && (
            <span className="rounded bg-primary/20 px-1.5 py-0.5 text-[10px] text-primary">
              Custom
            </span>
          )}
        </div>

        <div className="flex items-center gap-1.5">
          {onImproveReadme && (
            <button
              type="button"
              onClick={onImproveReadme}
              title="Improve this README with AI"
              aria-label={`Improve README for ${project.title}`}
              className="rounded-lg border border-line p-1.5 text-primary hover:border-primary/60 hover:bg-primary/10"
            >
              <Sparkles className="h-3.5 w-3.5" />
            </button>
          )}
          <button
            type="button"
            onClick={onToggleVisible}
            title={project.visible ? 'Hide from portfolio' : 'Show in portfolio'}
            className="rounded-lg border border-line p-1.5 text-ink/70 hover:text-white"
          >
            {project.visible ? (
              <Eye className="h-3.5 w-3.5 text-accent" />
            ) : (
              <EyeOff className="h-3.5 w-3.5" />
            )}
          </button>
          {project.isCustom && onRemoveCustom && (
            <button
              type="button"
              onClick={onRemoveCustom}
              className="rounded-lg border border-line p-1.5 text-danger hover:bg-danger/10"
            >
              <Trash2 className="h-3.5 w-3.5" />
            </button>
          )}
        </div>
      </div>

      <div className="mt-3 space-y-2">
        <textarea
          rows={2}
          value={project.description?.value || ''}
          onChange={(e) =>
            onChange({
              ...project,
              description: { value: e.target.value, isEdited: true },
            })
          }
          placeholder="Project description (max 220 chars recommended)"
          className="w-full rounded-lg border border-line bg-surface px-2.5 py-1.5 text-xs text-white focus:border-primary focus:outline-none"
        />
        <div className="grid gap-2 sm:grid-cols-2">
          <input
            type="text"
            value={project.liveUrl || ''}
            onChange={(e) => onChange({ ...project, liveUrl: e.target.value })}
            placeholder="Live demo URL (https://...)"
            className="rounded-lg border border-line bg-surface px-2.5 py-1.5 text-xs text-white focus:border-primary focus:outline-none"
          />
          <input
            type="text"
            value={(project.tags || []).join(', ')}
            onChange={(e) =>
              onChange({
                ...project,
                tags: e.target.value
                  .split(',')
                  .map((t) => t.trim())
                  .filter(Boolean)
                  .slice(0, 5),
              })
            }
            placeholder="Tags (comma-separated)"
            className="rounded-lg border border-line bg-surface px-2.5 py-1.5 text-xs text-white focus:border-primary focus:outline-none"
          />
        </div>
      </div>
    </div>
  );
}

const SECTION_TYPES: SectionType[] = [
  'EXPERIENCE',
  'EDUCATION',
  'ACHIEVEMENT',
  'SKILLS',
  'LINKS',
];

export default function EditorPage() {
  const router = useRouter();
  const [portfolio, setPortfolio] = useState<PortfolioData | null>(null);
  const [previousState, setPreviousState] = useState<PortfolioData | null>(null);
  const [tab, setTab] = useState<'profile' | 'projects' | 'sections' | 'theme'>(
    'profile'
  );
  const [device, setDevice] = useState<'desktop' | 'mobile'>('desktop');
  const [readmeProject, setReadmeProject] = useState<ProjectItem | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [exporting, setExporting] = useState(false);
  const [downloadingResume, setDownloadingResume] = useState(false);
  const [savedFlag, setSavedFlag] = useState(false);
  const [syncing, setSyncing] = useState(false);
  const [publishing, setPublishing] = useState(false);
  const [slugInput, setSlugInput] = useState('');
  const [slugSuggestions, setSlugSuggestions] = useState<string[]>([]);
  const [error, setError] = useState('');

  // Custom project draft
  const [customTitle, setCustomTitle] = useState('');
  const [customDesc, setCustomDesc] = useState('');
  const [customRepo, setCustomRepo] = useState('');

  const sensors = useSensors(useSensor(PointerSensor));
  const autosaveTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    if (!getToken()) {
      router.replace('/login');
      return;
    }
    apiFetch<{ portfolio: PortfolioData | null }>('/portfolios/me')
      .then((res) => {
        if (!res.portfolio) {
          router.replace('/app/generate');
          return;
        }
        setPortfolio(res.portfolio);
        setSlugInput(res.portfolio.slug || res.portfolio.githubUsername || '');
      })
      .catch((err) => {
        if (err instanceof ApiClientError && err.status === 401) {
          router.replace('/login');
        } else {
          setError('Could not load portfolio.');
        }
      })
      .finally(() => setLoading(false));
  }, [router]);

  const persistUpdate = useCallback(async (next: PortfolioData) => {
    setSaving(true);
    setError('');
    try {
      const res = await apiFetch<{ portfolio: PortfolioData }>('/portfolios/me', {
        method: 'PATCH',
        body: JSON.stringify({
          displayName: next.displayName,
          contactEmail: next.contactEmail,
          location: next.location,
          headline: next.headline,
          bio: next.bio,
          projects: next.projects,
          sections: next.sections,
          templateId: next.templateId,
          theme: next.theme,
          resumeLayout: next.resumeLayout,
        }),
      });
      setPortfolio(res.portfolio);
      setSavedFlag(true);
      setTimeout(() => setSavedFlag(false), 2000);
    } catch (err) {
      setError(err instanceof ApiClientError ? err.message : 'Autosave failed.');
    } finally {
      setSaving(false);
    }
  }, []);

  function updatePortfolio(updater: (prev: PortfolioData) => PortfolioData) {
    setPortfolio((curr) => {
      if (!curr) return curr;
      setPreviousState(curr);
      const next = updater(curr);
      if (autosaveTimer.current) clearTimeout(autosaveTimer.current);
      autosaveTimer.current = setTimeout(() => {
        persistUpdate(next);
      }, 750);
      return next;
    });
  }

  function handleUndo() {
    if (!previousState) return;
    const restored = previousState;
    setPreviousState(null);
    setPortfolio(restored);
    persistUpdate(restored);
  }

  function handleDragEnd(event: DragEndEvent) {
    const { active, over } = event;
    if (!over || active.id === over.id || !portfolio) return;
    updatePortfolio((prev) => {
      const oldIdx = prev.projects.findIndex((p) => p.id === active.id);
      const newIdx = prev.projects.findIndex((p) => p.id === over.id);
      const reordered = arrayMove(prev.projects, oldIdx, newIdx).map(
        (p, idx) => ({ ...p, order: idx })
      );
      return { ...prev, projects: reordered };
    });
  }

  function handleAddCustomProject(e: React.FormEvent) {
    e.preventDefault();
    if (!customTitle.trim()) return;
    const item: ProjectItem = {
      id: `custom-${Date.now()}`,
      repoId: null,
      title: customTitle.trim(),
      description: {
        value: customDesc.trim() || 'Custom featured project.',
        isEdited: true,
      },
      tags: ['Custom'],
      repoUrl: customRepo.trim(),
      liveUrl: '',
      visible: true,
      order: portfolio?.projects.length || 0,
      isCustom: true,
    };
    updatePortfolio((prev) => ({
      ...prev,
      projects: [item, ...prev.projects].map((p, i) => ({ ...p, order: i })),
    }));
    setCustomTitle('');
    setCustomDesc('');
    setCustomRepo('');
  }

  function addSectionItem(type: SectionType) {
    updatePortfolio((prev) => {
      const existing = prev.sections || [];
      const idx = existing.findIndex((s) => s.type === type);
      const newItem = {
        id: `${type.toLowerCase()}-${Date.now()}`,
        title: type === 'SKILLS' ? 'Languages & Frameworks' : 'Title / Role',
        subtitle: type === 'SKILLS' ? 'TypeScript, React, Node.js' : 'Organization',
        period: type === 'SKILLS' || type === 'LINKS' ? '' : '2025 – Present',
        description: '',
        url: '',
      };
      if (idx === -1) {
        return {
          ...prev,
          sections: [...existing, { type, items: [newItem] }],
        };
      }
      const nextSections = existing.map((s, i) =>
        i === idx ? { ...s, items: [...s.items, newItem] } : s
      );
      return { ...prev, sections: nextSections };
    });
  }

  async function handlePublishToggle() {
    if (!portfolio) return;
    setPublishing(true);
    setError('');
    setSlugSuggestions([]);
    try {
      if (portfolio.status === 'PUBLISHED') {
        const res = await apiFetch<{ portfolio: PortfolioData }>(
          '/portfolios/me/unpublish',
          { method: 'POST' }
        );
        setPortfolio(res.portfolio);
      } else {
        const res = await apiFetch<{ portfolio: PortfolioData }>(
          '/portfolios/me/publish',
          {
            method: 'POST',
            body: JSON.stringify({ slug: slugInput.trim().toLowerCase() }),
          }
        );
        setPortfolio(res.portfolio);
      }
    } catch (err) {
      if (err instanceof ApiClientError) {
        setError(err.message);
        const sug = (err.details || [])
          .map((d) => d.suggestion)
          .filter(Boolean) as string[];
        setSlugSuggestions(sug);
      } else {
        setError('Publish action failed.');
      }
    } finally {
      setPublishing(false);
    }
  }

  async function handleSync() {
    setSyncing(true);
    setError('');
    try {
      const res = await apiFetch<{ portfolio: PortfolioData }>(
        '/portfolios/me/sync',
        { method: 'POST' }
      );
      setPortfolio(res.portfolio);
      setSavedFlag(true);
    } catch (err) {
      setError(err instanceof ApiClientError ? err.message : 'Sync failed.');
    } finally {
      setSyncing(false);
    }
  }

  async function handleExport() {
    if (!portfolio) return;
    setExporting(true);
    setError('');
    try {
      const archive = await createPortfolioZip(portfolio);
      const url = URL.createObjectURL(archive);
      const link = document.createElement('a');
      const safeSlug =
        portfolio.slug.replace(/[^a-z0-9-]/gi, '-').replace(/^-+|-+$/g, '') ||
        'portfolio';
      link.href = url;
      link.download = `${safeSlug}-portfolio.zip`;
      link.click();
      window.setTimeout(() => URL.revokeObjectURL(url), 1000);
    } catch (err) {
      setError(
        err instanceof Error
          ? `Export failed: ${err.message}`
          : 'Export failed.'
      );
    } finally {
      setExporting(false);
    }
  }

  async function handleResumeDownload() {
    setDownloadingResume(true);
    setError('');
    try {
      await downloadDraftResume();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to create your resume PDF.');
    } finally {
      setDownloadingResume(false);
    }
  }

  if (loading || !portfolio) {
    return (
      <div className="min-h-screen bg-shell text-ink">
        <Navbar />
        <div className="flex h-96 items-center justify-center">
          <Loader2 className="h-8 w-8 animate-spin text-primary" />
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-shell text-ink">
      <Navbar />

      {/* Top Toolbar */}
      <div className="border-b border-line bg-surface px-4 py-2.5 sm:px-6">
        <div className="mx-auto flex max-w-[1440px] flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <h1 className="text-sm font-bold text-white">Portfolio Editor</h1>
            {saving && (
              <span className="flex items-center gap-1 text-xs text-ink/60">
                <Loader2 className="h-3 w-3 animate-spin" /> Saving...
              </span>
            )}
            {savedFlag && !saving && (
              <span className="flex items-center gap-1 text-xs text-accent">
                <Check className="h-3.5 w-3.5" /> Saved
              </span>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={handleUndo}
              disabled={!previousState}
              className="inline-flex items-center gap-1 rounded-lg border border-line px-2.5 py-1.5 text-xs text-ink hover:text-white disabled:opacity-40"
            >
              <Undo2 className="h-3.5 w-3.5" /> Undo
            </button>

            <button
              type="button"
              onClick={handleSync}
              disabled={syncing}
              className="inline-flex items-center gap-1 rounded-lg border border-line px-2.5 py-1.5 text-xs text-ink hover:text-white"
            >
              <RefreshCw
                className={`h-3.5 w-3.5 ${syncing ? 'animate-spin' : ''}`}
              />
              Sync
            </button>

            <button
              type="button"
              onClick={handleExport}
              disabled={exporting}
              className="inline-flex items-center gap-1 rounded-lg border border-line px-2.5 py-1.5 text-xs text-ink hover:text-white disabled:opacity-50"
            >
              {exporting ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
              ) : (
                <Download className="h-3.5 w-3.5" />
              )}
              {exporting ? 'Exporting...' : 'Export ZIP'}
            </button>

            <button
              type="button"
              onClick={handleResumeDownload}
              disabled={downloadingResume || saving}
              title="Download an ATS-friendly PDF from your current saved portfolio"
              className="inline-flex items-center gap-1 rounded-lg bg-primary px-2.5 py-1.5 text-xs font-semibold text-primary-ink hover:opacity-90 disabled:opacity-50"
            >
              {downloadingResume ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
              ) : (
                <Download className="h-3.5 w-3.5" />
              )}
              {downloadingResume ? 'Creating PDF...' : 'Download Resume'}
            </button>

            <div className="flex rounded-lg border border-line bg-shell p-0.5">
              <button
                type="button"
                aria-label="Desktop preview"
                onClick={() => setDevice('desktop')}
                className={`rounded p-1 ${
                  device === 'desktop' ? 'bg-primary text-primary-ink' : 'text-ink/60'
                }`}
              >
                <Monitor className="h-3.5 w-3.5" />
              </button>
              <button
                type="button"
                aria-label="Mobile preview"
                onClick={() => setDevice('mobile')}
                className={`rounded p-1 ${
                  device === 'mobile' ? 'bg-primary text-primary-ink' : 'text-ink/60'
                }`}
              >
                <Smartphone className="h-3.5 w-3.5" />
              </button>
            </div>

            <button
              type="button"
              onClick={handlePublishToggle}
              disabled={publishing}
              className={`inline-flex items-center gap-1.5 rounded-lg px-3.5 py-1.5 text-xs font-semibold ${
                portfolio.status === 'PUBLISHED'
                  ? 'border border-line bg-shell text-white'
                  : 'bg-accent text-black'
              }`}
            >
              <Globe className="h-3.5 w-3.5" />
              {portfolio.status === 'PUBLISHED' ? 'Unpublish' : 'Publish'}
            </button>

            {portfolio.status === 'PUBLISHED' && (
              <Link
                href={`/u/${portfolio.slug}`}
                target="_blank"
                className="inline-flex items-center gap-1 rounded-lg bg-primary px-3 py-1.5 text-xs font-semibold text-primary-ink"
              >
                Live <ExternalLink className="h-3 w-3" />
              </Link>
            )}
          </div>
        </div>
      </div>

      {error && (
        <div className="mx-auto mt-3 max-w-[1440px] px-4">
          <div className="rounded-xl border border-danger/40 bg-danger/10 p-3 text-xs text-danger">
            {error}
            {slugSuggestions.length > 0 && (
              <div className="mt-2 flex flex-wrap gap-2">
                <span>Try available slugs:</span>
                {slugSuggestions.map((s) => (
                  <button
                    key={s}
                    type="button"
                    onClick={() => setSlugInput(s)}
                    className="rounded bg-line px-2 py-0.5 text-white underline"
                  >
                    {s}
                  </button>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {/* Split View */}
      <div className="mx-auto max-w-[1440px] px-4 pt-4 sm:px-6">
        <ResumeReadiness portfolio={portfolio} onImprove={(nextTab) => setTab(nextTab)} />
      </div>
      <div className="mx-auto grid max-w-[1440px] gap-6 px-4 py-6 lg:grid-cols-12">
        {/* Left Panels */}
        <div className="space-y-4 lg:col-span-5">
          <div className="grid grid-cols-4 gap-1 rounded-xl border border-line bg-surface p-1 text-xs">
            {(
              [
                ['profile', 'Profile'],
                ['projects', 'Projects'],
                ['sections', 'Sections'],
                ['theme', 'Theme'],
              ] as const
            ).map(([key, label]) => (
              <button
                key={key}
                type="button"
                onClick={() => setTab(key)}
                className={`rounded-lg py-2 font-medium transition ${
                  tab === key
                    ? 'bg-primary text-primary-ink'
                    : 'text-ink/70 hover:text-white'
                }`}
              >
                {label}
              </button>
            ))}
          </div>

          <div className="glow-card p-5">
            {tab === 'profile' && (
              <div className="space-y-4">
                <div>
                  <label className="mb-1 block text-xs text-ink/70">
                    Display Name
                  </label>
                  <input
                    type="text"
                    value={portfolio.displayName || ''}
                    onChange={(e) =>
                      updatePortfolio((p) => ({
                        ...p,
                        displayName: e.target.value,
                      }))
                    }
                    className="w-full rounded-lg border border-line bg-shell px-3 py-2 text-sm text-white"
                  />
                </div>
                <div>
                  <label className="mb-1 flex items-center justify-between text-xs text-ink/70">
                    <span>Headline</span>
                    {portfolio.headline?.isEdited && (
                      <span className="text-[10px] text-accent">
                        Locked from Sync overwrite
                      </span>
                    )}
                  </label>
                  <input
                    type="text"
                    value={portfolio.headline?.value || ''}
                    onChange={(e) =>
                      updatePortfolio((p) => ({
                        ...p,
                        headline: { value: e.target.value, isEdited: true },
                      }))
                    }
                    className="w-full rounded-lg border border-line bg-shell px-3 py-2 text-sm text-white"
                  />
                </div>
                <div>
                  <label className="mb-1 flex items-center justify-between text-xs text-ink/70">
                    <span>Bio</span>
                    {portfolio.bio?.isEdited && (
                      <span className="text-[10px] text-accent">
                        Locked from Sync overwrite
                      </span>
                    )}
                  </label>
                  <textarea
                    rows={4}
                    value={portfolio.bio?.value || ''}
                    onChange={(e) =>
                      updatePortfolio((p) => ({
                        ...p,
                        bio: { value: e.target.value, isEdited: true },
                      }))
                    }
                    className="w-full rounded-lg border border-line bg-shell px-3 py-2 text-sm text-white"
                  />
                </div>
                <div className="grid gap-3 sm:grid-cols-2">
                  <div>
                    <label className="mb-1 block text-xs text-ink/70">
                      Location
                    </label>
                    <input
                      type="text"
                      value={portfolio.location || ''}
                      onChange={(e) =>
                        updatePortfolio((p) => ({
                          ...p,
                          location: e.target.value,
                        }))
                      }
                      className="w-full rounded-lg border border-line bg-shell px-3 py-2 text-sm text-white"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-xs text-ink/70">
                      Contact Email
                    </label>
                    <input
                      type="email"
                      value={portfolio.contactEmail || ''}
                      onChange={(e) =>
                        updatePortfolio((p) => ({
                          ...p,
                          contactEmail: e.target.value,
                        }))
                      }
                      className="w-full rounded-lg border border-line bg-shell px-3 py-2 text-sm text-white"
                    />
                  </div>
                </div>
              </div>
            )}

            {tab === 'projects' && (
              <div className="space-y-4">
                <form
                  onSubmit={handleAddCustomProject}
                  className="space-y-2 rounded-xl border border-dashed border-line bg-shell p-3.5"
                >
                  <p className="text-xs font-semibold text-white">
                    Add Custom Non-GitHub Project
                  </p>
                  <input
                    type="text"
                    value={customTitle}
                    onChange={(e) => setCustomTitle(e.target.value)}
                    placeholder="Project title"
                    className="w-full rounded-lg border border-line bg-surface px-2.5 py-1.5 text-xs text-white"
                  />
                  <input
                    type="text"
                    value={customDesc}
                    onChange={(e) => setCustomDesc(e.target.value)}
                    placeholder="Short description"
                    className="w-full rounded-lg border border-line bg-surface px-2.5 py-1.5 text-xs text-white"
                  />
                  <div className="flex gap-2">
                    <input
                      type="text"
                      value={customRepo}
                      onChange={(e) => setCustomRepo(e.target.value)}
                      placeholder="Optional URL (https://...)"
                      className="flex-1 rounded-lg border border-line bg-surface px-2.5 py-1.5 text-xs text-white"
                    />
                    <button
                      type="submit"
                      className="inline-flex items-center gap-1 rounded-lg bg-primary px-3 py-1.5 text-xs font-semibold text-primary-ink"
                    >
                      <Plus className="h-3.5 w-3.5" /> Add
                    </button>
                  </div>
                </form>

                <DndContext
                  sensors={sensors}
                  collisionDetection={closestCenter}
                  onDragEnd={handleDragEnd}
                >
                  <SortableContext
                    items={portfolio.projects.map((p) => p.id)}
                    strategy={verticalListSortingStrategy}
                  >
                    <div className="max-h-[540px] space-y-3 overflow-y-auto pr-1">
                      {portfolio.projects.map((proj) => (
                        <SortableProjectCard
                          key={proj.id}
                          project={proj}
                          onChange={(updated) =>
                            updatePortfolio((prev) => ({
                              ...prev,
                              projects: prev.projects.map((p) =>
                                p.id === proj.id ? updated : p
                              ),
                            }))
                          }
                          onToggleVisible={() =>
                            updatePortfolio((prev) => ({
                              ...prev,
                              projects: prev.projects.map((p) =>
                                p.id === proj.id
                                  ? { ...p, visible: !p.visible }
                                  : p
                              ),
                            }))
                          }
                          onImproveReadme={
                            !proj.isCustom && proj.repoUrl
                              ? () => setReadmeProject(proj)
                              : undefined
                          }
                          onRemoveCustom={
                            proj.isCustom
                              ? () =>
                                  updatePortfolio((prev) => ({
                                    ...prev,
                                    projects: prev.projects.filter(
                                      (p) => p.id !== proj.id
                                    ),
                                  }))
                              : undefined
                          }
                        />
                      ))}
                    </div>
                  </SortableContext>
                </DndContext>
              </div>
            )}

            {tab === 'sections' && (
              <div className="space-y-4">
                <div className="flex flex-wrap gap-2">
                  {SECTION_TYPES.map((st) => (
                    <button
                      key={st}
                      type="button"
                      onClick={() => addSectionItem(st)}
                      className="inline-flex items-center gap-1 rounded-lg border border-line bg-shell px-2.5 py-1 text-xs text-white hover:border-primary"
                    >
                      <Plus className="h-3 w-3" /> {st}
                    </button>
                  ))}
                </div>

                <div className="max-h-[540px] space-y-4 overflow-y-auto pr-1">
                  {(portfolio.sections || [])
                    .filter((sec) => sec.items.length > 0)
                    .map((sec) => (
                      <div key={sec.type} className="space-y-2">
                        <h3 className="text-xs font-bold uppercase text-accent">
                          {sec.type}
                        </h3>
                        {sec.items.map((item) => (
                          <div
                            key={item.id}
                            className="space-y-2 rounded-xl border border-line bg-shell p-3"
                          >
                            <div className="flex items-center gap-2">
                              <input
                                type="text"
                                value={item.title}
                                onChange={(e) =>
                                  updatePortfolio((prev) => ({
                                    ...prev,
                                    sections: prev.sections.map((s) =>
                                      s.type !== sec.type
                                        ? s
                                        : {
                                            ...s,
                                            items: s.items.map((it) =>
                                              it.id === item.id
                                                ? { ...it, title: e.target.value }
                                                : it
                                            ),
                                          }
                                    ),
                                  }))
                                }
                                placeholder="Title"
                                className="flex-1 rounded bg-surface px-2.5 py-1 text-xs text-white"
                              />
                              <button
                                type="button"
                                onClick={() =>
                                  updatePortfolio((prev) => ({
                                    ...prev,
                                    sections: prev.sections.map((s) =>
                                      s.type !== sec.type
                                        ? s
                                        : {
                                            ...s,
                                            items: s.items.filter(
                                              (it) => it.id !== item.id
                                            ),
                                          }
                                    ),
                                  }))
                                }
                                className="text-danger"
                              >
                                <Trash2 className="h-3.5 w-3.5" />
                              </button>
                            </div>
                            <div className="grid gap-2 sm:grid-cols-2">
                              <input
                                type="text"
                                value={item.subtitle || ''}
                                onChange={(e) =>
                                  updatePortfolio((prev) => ({
                                    ...prev,
                                    sections: prev.sections.map((s) =>
                                      s.type !== sec.type
                                        ? s
                                        : {
                                            ...s,
                                            items: s.items.map((it) =>
                                              it.id === item.id
                                                ? {
                                                    ...it,
                                                    subtitle: e.target.value,
                                                  }
                                                : it
                                            ),
                                          }
                                    ),
                                  }))
                                }
                                placeholder="Subtitle / Details"
                                className="rounded bg-surface px-2.5 py-1 text-xs text-white"
                              />
                              <input
                                type="text"
                                value={item.period || ''}
                                onChange={(e) =>
                                  updatePortfolio((prev) => ({
                                    ...prev,
                                    sections: prev.sections.map((s) =>
                                      s.type !== sec.type
                                        ? s
                                        : {
                                            ...s,
                                            items: s.items.map((it) =>
                                              it.id === item.id
                                                ? { ...it, period: e.target.value }
                                                : it
                                            ),
                                          }
                                    ),
                                  }))
                                }
                                placeholder="Period (e.g. 2024 – 2028)"
                                className="rounded bg-surface px-2.5 py-1 text-xs text-white"
                              />
                            </div>
                          </div>
                        ))}
                      </div>
                    ))}
                </div>
              </div>
            )}

            {tab === 'theme' && (
              <div className="space-y-4">
                <div>
                  <label className="mb-1 block text-xs text-ink/70">
                    Public URL Slug (`/u/slug`)
                  </label>
                  <input
                    type="text"
                    value={slugInput}
                    onChange={(e) => setSlugInput(e.target.value.toLowerCase())}
                    placeholder="your-slug"
                    className="w-full rounded-lg border border-line bg-shell px-3 py-2 font-mono text-sm text-white"
                  />
                </div>

                <div>
                  <label className="mb-1 block text-xs text-ink/70">
                    Template
                  </label>
                  <div className="grid grid-cols-3 gap-2">
                    {(['minimal', 'bento', 'terminal', 'aurora'] as TemplateKey[]).map(
                      (tpl) => (
                        <button
                          key={tpl}
                          type="button"
                          onClick={() =>
                            updatePortfolio((p) => ({ ...p, templateId: tpl }))
                          }
                          className={`rounded-lg border py-2 text-xs font-semibold capitalize ${
                            portfolio.templateId === tpl
                              ? 'border-accent bg-accent/15 text-accent'
                              : 'border-line bg-shell text-ink'
                          }`}
                        >
                          {tpl}
                        </button>
                      )
                    )}
                  </div>
                </div>

                <div className="grid gap-3 sm:grid-cols-3">
                  <div>
                    <label className="mb-1 block text-xs text-ink/70">
                      Accent Color
                    </label>
                    <input
                      type="color"
                      value={portfolio.theme?.accent || '#4F46E5'}
                      onChange={(e) =>
                        updatePortfolio((p) => ({
                          ...p,
                          theme: { ...p.theme, accent: e.target.value },
                        }))
                      }
                      className="h-10 w-full cursor-pointer rounded border border-line bg-shell"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-xs text-ink/70">
                      Mode
                    </label>
                    <select
                      value={portfolio.theme?.mode || 'dark'}
                      onChange={(e) =>
                        updatePortfolio((p) => ({
                          ...p,
                          theme: {
                            ...p.theme,
                            mode: e.target.value as 'light' | 'dark',
                          },
                        }))
                      }
                      className="w-full rounded-lg border border-line bg-shell px-2.5 py-2 text-xs text-white"
                    >
                      <option value="dark">Dark</option>
                      <option value="light">Light</option>
                    </select>
                  </div>
                  <div>
                    <label className="mb-1 block text-xs text-ink/70">
                      Font Pair
                    </label>
                    <select
                      value={portfolio.theme?.fontPair || 'modern'}
                      onChange={(e) =>
                        updatePortfolio((p) => ({
                          ...p,
                          theme: {
                            ...p.theme,
                            fontPair: e.target.value as
                              | 'modern'
                              | 'editorial'
                              | 'mono',
                          },
                        }))
                      }
                      className="w-full rounded-lg border border-line bg-shell px-2.5 py-2 text-xs text-white"
                    >
                      <option value="modern">Modern Sans</option>
                      <option value="editorial">Editorial Serif</option>
                      <option value="mono">Monospace</option>
                    </select>
                  </div>
                  <div>
                    <label htmlFor="resume-layout" className="mb-1 block text-xs text-ink/70">
                      Résumé PDF layout
                    </label>
                    <select
                      id="resume-layout"
                      value={portfolio.resumeLayout || 'classic'}
                      onChange={(e) =>
                        updatePortfolio((p) => ({
                          ...p,
                          resumeLayout: e.target.value as 'classic' | 'modern',
                        }))
                      }
                      className="w-full rounded-lg border border-line bg-shell px-2.5 py-2 text-xs text-white"
                    >
                      <option value="classic">Classic (black &amp; white)</option>
                      <option value="modern">Modern (accent header)</option>
                    </select>
                  </div>
                </div>
              </div>
            )}
          </div>
        </div>

        {/* Right Live Preview Frame */}
        <div className="lg:col-span-7">
          <div className="overflow-hidden rounded-2xl border border-line bg-black shadow-2xl">
            <div className="flex items-center justify-between border-b border-line bg-surface px-4 py-2 text-xs text-ink/60">
              <span>Live Preview ({portfolio.templateId})</span>
              <span className="font-mono">/u/{portfolio.slug}</span>
            </div>
            <div className="flex justify-center overflow-y-auto bg-zinc-950 p-3 sm:p-4">
              <div
                className={`max-h-[760px] overflow-y-auto rounded-xl border border-line transition-all ${
                  device === 'mobile' ? 'w-[375px]' : 'w-full'
                }`}
              >
                <PortfolioRenderer portfolio={{ ...portfolio, isPreview: true }} />
              </div>
            </div>
          </div>
        </div>
      </div>
      {readmeProject && (
        <ReadmeImprover project={readmeProject} onClose={() => setReadmeProject(null)} />
      )}
    </div>
  );
}
