import type { Metadata, Viewport } from 'next';
import localFont from 'next/font/local';
import type { ReactNode } from 'react';
import { copy } from '../lib/copy.ts';
import './globals.css';

const wanted = localFont({
  src: './fonts/WantedSans-Variable.woff2',
  weight: '400 1000',
  display: 'swap',
  fallback: ['Apple SD Gothic Neo', 'Malgun Gothic', 'sans-serif'],
});

export const metadata: Metadata = copy.meta;

export const viewport: Viewport = { themeColor: '#ffffff' };

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="ko" className={wanted.className}>
      <body>{children}</body>
    </html>
  );
}
