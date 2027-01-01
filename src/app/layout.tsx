import type { Metadata, Viewport } from 'next';
import type { ReactNode } from 'react';
import './globals.css';

export const metadata: Metadata = {
  title: '장학금 길잡이: 부산대 AI 부트캠프 장학금 안내',
  description:
    '학과와 들은 과목을 고르면 부산대 AI 부트캠프 장학금의 자격, 준비 서류, 마감을 근거 공지와 함께 보여 줍니다.',
};

export const viewport: Viewport = { themeColor: '#165c48' };

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="ko">
      <body>{children}</body>
    </html>
  );
}
