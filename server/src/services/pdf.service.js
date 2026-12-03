import React from 'react';
import {
  Document,
  Page,
  Text,
  View,
  Link,
  StyleSheet,
  renderToBuffer,
} from '@react-pdf/renderer';

const classicStyles = StyleSheet.create({
  page: {
    paddingTop: 28,
    paddingBottom: 28,
    paddingHorizontal: 34,
    fontFamily: 'Helvetica',
    fontSize: 9.5,
    color: '#111827',
    lineHeight: 1.35,
  },
  header: {
    borderBottomWidth: 1.2,
    borderBottomColor: '#111827',
    paddingBottom: 8,
    marginBottom: 10,
  },
  name: {
    fontSize: 18,
    fontFamily: 'Helvetica-Bold',
    color: '#0F172A',
    marginBottom: 2,
  },
  headline: {
    fontSize: 10.5,
    color: '#374151',
    marginBottom: 4,
  },
  contactLine: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
    fontSize: 8.5,
    color: '#4B5563',
  },
  link: {
    color: '#1D4ED8',
    textDecoration: 'none',
  },
  section: {
    marginBottom: 9,
  },
  sectionTitle: {
    fontSize: 10,
    fontFamily: 'Helvetica-Bold',
    textTransform: 'uppercase',
    letterSpacing: 0.8,
    color: '#111827',
    borderBottomWidth: 0.6,
    borderBottomColor: '#D1D5DB',
    paddingBottom: 2,
    marginBottom: 5,
  },
  summaryText: {
    fontSize: 9.2,
    color: '#1F2937',
  },
  itemBlock: {
    marginBottom: 6,
  },
  itemHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'baseline',
  },
  itemTitle: {
    fontSize: 9.8,
    fontFamily: 'Helvetica-Bold',
    color: '#111827',
  },
  itemMeta: {
    fontSize: 8.3,
    color: '#4B5563',
  },
  itemSub: {
    fontSize: 8.8,
    color: '#374151',
    marginTop: 1,
  },
  itemDesc: {
    fontSize: 8.8,
    color: '#1F2937',
    marginTop: 2,
  },
  footer: {
    position: 'absolute',
    bottom: 14,
    left: 34,
    right: 34,
    fontSize: 7.5,
    color: '#6B7280',
    textAlign: 'center',
  },
});

function ResumeDocument({ portfolio, styles }) {
  const h = React.createElement;
  const visibleProjects = (Array.isArray(portfolio.projects) ? portfolio.projects : [])
    .filter((p) => p.visible !== false)
    .sort((a, b) => (a.order ?? 0) - (b.order ?? 0))
    .slice(0, 5);

  const sections = Array.isArray(portfolio.sections) ? portfolio.sections : [];
  const experience = sections.find((s) => s.type === 'EXPERIENCE')?.items || [];
  const education = sections.find((s) => s.type === 'EDUCATION')?.items || [];
  const skills = sections.find((s) => s.type === 'SKILLS')?.items || [];
  const achievements =
    sections.find((s) => s.type === 'ACHIEVEMENT')?.items || [];

  const langKeys = Object.keys(portfolio.snapshot?.languages || {}).slice(0, 8);
  const githubUrl = portfolio.githubUsername
    ? `https://github.com/${portfolio.githubUsername}`
    : '';

  return h(
    Document,
    {
      title: `${portfolio.displayName || portfolio.slug} - Resume`,
      author: portfolio.displayName || portfolio.githubUsername,
    },
    h(
      Page,
      { size: 'A4', style: styles.page, wrap: false },
      // Header
      h(
        View,
        { style: styles.header },
        h(Text, { style: styles.name }, portfolio.displayName || portfolio.githubUsername),
        portfolio.headline?.value
          ? h(Text, { style: styles.headline }, portfolio.headline.value)
          : null,
        h(
          View,
          { style: styles.contactLine },
          portfolio.location ? h(Text, null, portfolio.location) : null,
          portfolio.contactEmail
            ? h(
                Link,
                { src: `mailto:${portfolio.contactEmail}`, style: styles.headerLink || styles.link },
                portfolio.contactEmail
              )
            : null,
          githubUrl
            ? h(
                Link,
                { src: githubUrl, style: styles.headerLink || styles.link },
                `github.com/${portfolio.githubUsername}`
              )
            : null,
          portfolio.slug
            ? h(
                Link,
                {
                  src: `${process.env.CLIENT_URL || 'http://localhost:3000'}/u/${portfolio.slug}`,
                  style: styles.headerLink || styles.link,
                },
                `Portfolio (/u/${portfolio.slug})`
              )
            : null
        )
      ),
      // Summary
      portfolio.bio?.value
        ? h(
            View,
            { style: styles.section },
            h(Text, { style: styles.sectionTitle }, 'Summary'),
            h(Text, { style: styles.summaryText }, portfolio.bio.value)
          )
        : null,
      // Skills
      skills.length > 0 || langKeys.length > 0
        ? h(
            View,
            { style: styles.section },
            h(Text, { style: styles.sectionTitle }, 'Technical Skills'),
            skills.length > 0
              ? skills.slice(0, 3).map((sk, idx) =>
                  h(
                    Text,
                    { key: `sk-${idx}`, style: styles.summaryText },
                    `${sk.title ? `${sk.title}: ` : ''}${sk.subtitle || sk.description || ''}`
                  )
                )
              : h(
                  Text,
                  { style: styles.summaryText },
                  `Languages & Tools: ${langKeys.join(', ')}`
                )
          )
        : null,
      // Experience
      experience.length > 0
        ? h(
            View,
            { style: styles.section },
            h(Text, { style: styles.sectionTitle }, 'Experience'),
            experience.slice(0, 3).map((exp, idx) =>
              h(
                View,
                { key: `exp-${idx}`, style: styles.itemBlock },
                h(
                  View,
                  { style: styles.itemHeader },
                  h(Text, { style: styles.itemTitle }, exp.title || 'Role'),
                  exp.period ? h(Text, { style: styles.itemMeta }, exp.period) : null
                ),
                exp.subtitle ? h(Text, { style: styles.itemSub }, exp.subtitle) : null,
                exp.description
                  ? h(Text, { style: styles.itemDesc }, exp.description)
                  : null
              )
            )
          )
        : null,
      // Projects
      visibleProjects.length > 0
        ? h(
            View,
            { style: styles.section },
            h(Text, { style: styles.sectionTitle }, 'Featured Projects'),
            visibleProjects.map((proj, idx) =>
              h(
                View,
                { key: `proj-${idx}`, style: styles.itemBlock },
                h(
                  View,
                  { style: styles.itemHeader },
                  h(
                    Text,
                    { style: styles.itemTitle },
                    `${proj.title}${proj.tags?.length ? ` (${proj.tags.slice(0, 4).join(', ')})` : ''}`
                  ),
                  h(
                    View,
                    { style: { flexDirection: 'row', gap: 8 } },
                    proj.repoUrl
                      ? h(Link, { src: proj.repoUrl, style: styles.link }, 'Source')
                      : null,
                    proj.liveUrl
                      ? h(Link, { src: proj.liveUrl, style: styles.link }, 'Live Demo')
                      : null
                  )
                ),
                proj.description?.value
                  ? h(Text, { style: styles.itemDesc }, proj.description.value)
                  : null
              )
            )
          )
        : null,
      // Education
      education.length > 0
        ? h(
            View,
            { style: styles.section },
            h(Text, { style: styles.sectionTitle }, 'Education'),
            education.slice(0, 2).map((edu, idx) =>
              h(
                View,
                { key: `edu-${idx}`, style: styles.itemBlock },
                h(
                  View,
                  { style: styles.itemHeader },
                  h(Text, { style: styles.itemTitle }, edu.title || 'Degree'),
                  edu.period ? h(Text, { style: styles.itemMeta }, edu.period) : null
                ),
                edu.subtitle ? h(Text, { style: styles.itemSub }, edu.subtitle) : null
              )
            )
          )
        : null,
      // Achievements
      achievements.length > 0
        ? h(
            View,
            { style: styles.section },
            h(Text, { style: styles.sectionTitle }, 'Achievements'),
            achievements.slice(0, 3).map((ach, idx) =>
              h(
                Text,
                { key: `ach-${idx}`, style: styles.itemDesc },
                `• ${ach.title}${ach.subtitle ? ` — ${ach.subtitle}` : ''}`
              )
            )
          )
        : null,
      h(
        Text,
        { style: styles.footer },
        'Generated from public GitHub data via GitFolio'
      )
    )
  );
}

export const RESUME_LAYOUTS = ['classic', 'modern'];

/** Relative luminance check so header text stays readable on any accent. */
function textOn(hex = '') {
  const m = /^#?([0-9a-f]{6})$/i.exec(hex);
  if (!m) return '#FFFFFF';
  const n = parseInt(m[1], 16);
  const [r, g, b] = [n >> 16, (n >> 8) & 255, n & 255].map((v) => {
    const c = v / 255;
    return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b > 0.35 ? '#0B0B0B' : '#FFFFFF';
}

/**
 * "Modern": same single-column ATS-safe structure, but a solid accent header
 * band and accent section markers. Built per request from the creator's
 * accent colour.
 */
function modernStyles(accent = '#4F46E5') {
  const ink = textOn(accent);
  return StyleSheet.create({
    ...classicStyles,
    page: { ...classicStyles.page, paddingTop: 0, paddingHorizontal: 0 },
    header: {
      backgroundColor: accent,
      paddingTop: 24,
      paddingBottom: 14,
      paddingHorizontal: 34,
      marginBottom: 12,
    },
    name: { ...classicStyles.name, fontSize: 21, color: ink },
    headline: { ...classicStyles.headline, color: ink, opacity: 0.9 },
    contactLine: { ...classicStyles.contactLine, color: ink },
    headerLink: { color: ink, textDecoration: 'none' },
    section: { ...classicStyles.section, paddingHorizontal: 34 },
    sectionTitle: {
      fontSize: 10,
      fontFamily: 'Helvetica-Bold',
      textTransform: 'uppercase',
      letterSpacing: 1,
      color: '#0F172A',
      borderLeftWidth: 3,
      borderLeftColor: accent,
      paddingLeft: 6,
      marginBottom: 6,
    },
  });
}

export function resumeStyles(layout = 'classic', accent) {
  return layout === 'modern' ? modernStyles(accent) : classicStyles;
}

/**
 * Render an ATS-friendly, single-column one-page resume PDF buffer.
 * @param {object} portfolio
 * @param {{ layout?: 'classic' | 'modern' }} [options] overrides portfolio.resumeLayout
 * @returns {Promise<Buffer>}
 */
export async function generateResumePdfBuffer(portfolio, options = {}) {
  const requested = options.layout || portfolio.resumeLayout;
  const layout = RESUME_LAYOUTS.includes(requested) ? requested : 'classic';
  const styles = resumeStyles(layout, portfolio.theme?.accent);
  const doc = React.createElement(ResumeDocument, { portfolio, styles });
  return renderToBuffer(doc);
}