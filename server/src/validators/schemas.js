import { z } from 'zod';

export const registerSchema = z.object({
  name: z.string().trim().min(2, 'Name must be at least 2 characters').max(100),
  email: z.string().trim().email('Valid email is required').toLowerCase(),
  password: z
    .string()
    .min(6, 'Password must be at least 6 characters')
    .max(100),
});

export const loginSchema = z.object({
  email: z.string().trim().email('Valid email is required').toLowerCase(),
  password: z.string().min(1, 'Password is required'),
});

export const usernameSchema = z.object({
  username: z
    .string()
    .trim()
    .min(1, 'GitHub username is required')
    .max(39)
    .regex(
      /^[a-zA-Z0-9](?:[a-zA-Z0-9]|-(?=[a-zA-Z0-9])){0,38}$/,
      'Enter a valid GitHub username'
    ),
});

export const slugSchema = z.object({
  slug: z
    .string()
    .trim()
    .toLowerCase()
    .regex(
      /^[a-z0-9-]{3,30}$/,
      'Slug must be 3-30 lowercase letters, numbers, or hyphens'
    ),
});

const editableFieldSchema = z.object({
  value: z.string().max(1000),
  isEdited: z.boolean().optional().default(true),
});

const projectItemSchema = z.object({
  id: z.string().min(1),
  repoId: z.number().nullable().optional(),
  title: z.string().trim().min(1).max(120),
  description: editableFieldSchema,
  tags: z.array(z.string().trim().max(32)).max(8).optional().default([]),
  liveUrl: z.string().max(500).optional().default(''),
  repoUrl: z.string().max(500).optional().default(''),
  image: z.string().max(500).optional().default(''),
  language: z.string().max(50).optional().default(''),
  stars: z.number().optional().default(0),
  forks: z.number().optional().default(0),
  visible: z.boolean().optional().default(true),
  order: z.number().optional().default(0),
  score: z.number().optional().default(0),
  isCustom: z.boolean().optional().default(false),
  isMissing: z.boolean().optional().default(false),
  lowConfidence: z.boolean().optional().default(false),
});

const sectionItemSchema = z.object({
  id: z.string().min(1),
  title: z.string().max(150).optional().default(''),
  subtitle: z.string().max(250).optional().default(''),
  period: z.string().max(80).optional().default(''),
  description: z.string().max(600).optional().default(''),
  url: z.string().max(500).optional().default(''),
});

const sectionSchema = z.object({
  type: z.enum(['EXPERIENCE', 'EDUCATION', 'ACHIEVEMENT', 'SKILLS', 'LINKS']),
  items: z.array(sectionItemSchema).max(25),
});

export const updatePortfolioSchema = z.object({
  slug: z
    .string()
    .trim()
    .toLowerCase()
    .regex(/^[a-z0-9-]{3,30}$/, 'Invalid slug format')
    .optional(),
  displayName: z.string().trim().max(100).optional(),
  contactEmail: z.string().trim().max(150).optional(),
  location: z.string().trim().max(120).optional(),
  headline: editableFieldSchema.optional(),
  bio: editableFieldSchema.optional(),
  projects: z.array(projectItemSchema).max(300).optional(),
  sections: z.array(sectionSchema).max(10).optional(),
  templateId: z.enum(['minimal', 'bento', 'terminal', 'aurora']).optional(),
  resumeLayout: z.enum(['classic', 'modern']).optional(),
  theme: z
    .object({
      accent: z.string().regex(/^#[0-9a-fA-F]{6}$/, 'Invalid hex color'),
      mode: z.enum(['light', 'dark']),
      fontPair: z.enum(['modern', 'editorial', 'mono']),
    })
    .optional(),
});

export const publicEventSchema = z.object({
  type: z.enum(['VIEW', 'RESUME_DOWNLOAD', 'PROJECT_CLICK']),
  projectId: z.string().max(80).optional().nullable(),
  referrer: z.string().max(250).optional(),
});

export const adminUserUpdateSchema = z
  .object({
    isActive: z.boolean().optional(),
    role: z.enum(['ADMIN', 'CREATOR']).optional(),
  })
  .strict()
  .refine((body) => body.isActive !== undefined || body.role !== undefined, {
    message: 'Provide isActive and/or role to update.',
  });

export const adminTemplateUpdateSchema = z
  .object({
    isActive: z.boolean().optional(),
    name: z.string().trim().min(2).max(60).optional(),
    description: z.string().trim().max(300).optional(),
    tagline: z.string().trim().max(120).optional(),
  })
  .strict()
  .refine((body) => Object.keys(body).length > 0, {
    message: 'Provide at least one field to update.',
  });

export const adminPortfolioActionSchema = z
  .object({
    action: z.enum(['TAKEDOWN', 'RESTORE']),
    reason: z.string().trim().max(300).optional().default(''),
  })
  .refine((body) => body.action !== 'TAKEDOWN' || body.reason.length >= 3, {
    message: 'A takedown reason (at least 3 characters) is required.',
    path: ['reason'],
  });
