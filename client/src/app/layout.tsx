import type { Metadata } from 'next';
import { Anton, Inter, Playfair_Display, JetBrains_Mono } from 'next/font/google';
import './globals.css';

const inter = Inter({ subsets: ['latin'], variable: '--font-inter' });
// Condensed display face for the uppercase hero headlines
const anton = Anton({ weight: '400', subsets: ['latin'], variable: '--font-anton' });
const playfair = Playfair_Display({
  subsets: ['latin'],
  variable: '--font-playfair',
});
const jetbrains = JetBrains_Mono({
  subsets: ['latin'],
  variable: '--font-jetbrains',
});

export const metadata: Metadata = {
  title: 'GitFolio — GitHub to Live Portfolio & ATS Resume Generator',
  description:
    'Enter a GitHub username to generate a live developer portfolio website and one-page ATS-friendly resume PDF in under a minute.',
};

export default function RootLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  return (
    <html
      lang="en"
      className={`${inter.variable} ${anton.variable} ${playfair.variable} ${jetbrains.variable}`}
    >
      <body className="min-h-screen bg-shell text-ink antialiased selection:bg-primary selection:text-primary-ink">
        {children}
      </body>
    </html>
  );
}
