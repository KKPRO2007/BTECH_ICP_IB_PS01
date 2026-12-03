export type TemplateKey = 'minimal' | 'bento' | 'terminal' | 'aurora';

export interface EditableText {
  value: string;
  isEdited: boolean;
}

export interface ProjectItem {
  id: string;
  repoId?: number | null;
  title: string;
  description: EditableText;
  tags: string[];
  liveUrl?: string;
  repoUrl?: string;
  image?: string;
  language?: string;
  stars?: number;
  forks?: number;
  visible: boolean;
  order: number;
  score?: number;
  isCustom?: boolean;
  isMissing?: boolean;
  lowConfidence?: boolean;
}

export interface SectionItem {
  id: string;
  title: string;
  subtitle?: string;
  period?: string;
  description?: string;
  url?: string;
}

export type SectionType =
  | 'EXPERIENCE'
  | 'EDUCATION'
  | 'ACHIEVEMENT'
  | 'SKILLS'
  | 'LINKS';

export interface PortfolioSection {
  type: SectionType;
  items: SectionItem[];
}

export interface ThemeConfig {
  accent: string;
  mode: 'light' | 'dark';
  fontPair: 'modern' | 'editorial' | 'mono';
}

export interface ContributionDay {
  date: string;
  contributionCount: number;
  color?: string;
}

export interface ContributionWeek {
  contributionDays: ContributionDay[];
}

export interface SnapshotData {
  profile?: {
    name?: string;
    bio?: string;
    avatarUrl?: string;
    location?: string;
    blog?: string;
    htmlUrl?: string;
    followers?: number;
    following?: number;
    publicRepos?: number;
  };
  languages?: Record<string, number>;
  contributions?: {
    totalContributions: number;
    weeks: ContributionWeek[];
    source?: string;
  };
  fetchedAt?: string;
}

export interface PortfolioData {
  id?: string;
  isPreview?: boolean;
  githubUsername: string;
  slug: string;
  status?: string;
  aiPendingRetry?: boolean;
  takedownReason?: string;
  failureReason?: string;
  displayName: string;
  avatarUrl?: string;
  location?: string;
  contactEmail?: string;
  headline: EditableText;
  bio: EditableText;
  projects: ProjectItem[];
  sections: PortfolioSection[];
  templateId: TemplateKey;
  theme: ThemeConfig;
  resumeLayout?: 'classic' | 'modern';
  lastSyncedAt?: string | null;
  snapshot?: SnapshotData | null;
}

export interface UserProfile {
  id: string;
  name: string;
  email: string;
  role: 'ADMIN' | 'CREATOR';
  githubUsername?: string;
  isActive?: boolean;
}
