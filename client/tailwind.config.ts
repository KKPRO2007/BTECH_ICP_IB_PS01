import type { Config } from 'tailwindcss';

/**
 * App-shell design tokens: near-black surfaces with a single electric-lime
 * accent. Public portfolio templates do not use these tokens - they read the
 * creator's own theme - so restyling the app never changes a published site.
 */
const config: Config = {
  content: ['./src/**/*.{js,ts,jsx,tsx,mdx}'],
  theme: {
    extend: {
      colors: {
        shell: '#050605',
        surface: '#0E100C',
        'surface-2': '#161912',
        line: '#23271D',
        primary: '#C6FF3D',
        'primary-ink': '#050605', // text placed on primary (lime) backgrounds
        accent: '#C6FF3D',
        'accent-soft': '#E4FF9A',
        ink: '#ECEFE4',
        danger: '#FF5A5F',
      },
      fontFamily: {
        sans: ['var(--font-inter)', 'system-ui', 'sans-serif'],
        display: ['var(--font-anton)', 'Impact', 'sans-serif'],
        serif: ['var(--font-playfair)', 'Georgia', 'serif'],
        mono: ['var(--font-jetbrains)', 'monospace'],
      },
      boxShadow: {
        glow: '0 0 0 1px rgb(198 255 61 / 0.35), 0 0 32px -6px rgb(198 255 61 / 0.45)',
        'glow-sm': '0 0 18px -4px rgb(198 255 61 / 0.5)',
      },
      backgroundImage: {
        'grid-lines':
          'linear-gradient(rgb(198 255 61 / 0.06) 1px, transparent 1px), linear-gradient(90deg, rgb(198 255 61 / 0.06) 1px, transparent 1px)',
      },
      keyframes: {
        'fade-up': {
          from: { opacity: '0', transform: 'translateY(14px)' },
          to: { opacity: '1', transform: 'translateY(0)' },
        },
        marquee: {
          from: { transform: 'translateX(0)' },
          to: { transform: 'translateX(-50%)' },
        },
        'pulse-glow': {
          '0%, 100%': { opacity: '0.55' },
          '50%': { opacity: '1' },
        },
        // translate only, so the element's own rotate transform is preserved
        float: {
          '0%, 100%': { translate: '0 0' },
          '50%': { translate: '0 -14px' },
        },
      },
      animation: {
        'fade-up': 'fade-up 0.7s cubic-bezier(0.22, 1, 0.36, 1) both',
        marquee: 'marquee 28s linear infinite',
        'pulse-glow': 'pulse-glow 3s ease-in-out infinite',
        'float-slow': 'float 6s ease-in-out infinite',
        'float-slower': 'float 8s ease-in-out -2s infinite',
      },
    },
  },
  plugins: [],
};

export default config;
