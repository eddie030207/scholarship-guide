import type { NextConfig } from 'next';

// 이 사이트 밖으로는 아무것도 보낼 수 없게 막는다(connect-src). 고른 조건이 새어 나가지 않는다는 약속을 브라우저가 지키게 한다.
const CONTENT_SECURITY_POLICY = [
  "default-src 'self'",
  "script-src 'self' 'unsafe-inline'",
  "style-src 'self' 'unsafe-inline'",
  "img-src 'self' data:",
  "connect-src 'self'",
  "base-uri 'self'",
  "form-action 'self'",
  "frame-ancestors 'none'",
].join('; ');

const config: NextConfig = {
  // 이미지 변환은 Vercel 사용량에 잡히므로 아예 끈다.
  images: { unoptimized: true },
  poweredByHeader: false,
  async headers() {
    // 개발 화면은 eval을 쓰므로 배포판에만 적용한다.
    if (process.env.NODE_ENV !== 'production') return [];
    return [
      {
        source: '/:path*',
        headers: [
          { key: 'Content-Security-Policy', value: CONTENT_SECURITY_POLICY },
          { key: 'X-Content-Type-Options', value: 'nosniff' },
          { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },
        ],
      },
    ];
  },
};

export default config;
