import type { Metadata, Viewport } from "next";
import MotionLayer from "@/components/MotionLayer";
import "./globals.css";

export const metadata: Metadata = {
  title: "AI 고민 회의실",
  description: "서로 다른 관점의 AI 페르소나들이 토론해 하나의 결론을 정리해주는 고민 상담 서비스",
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  interactiveWidget: "resizes-content",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="ko" className="h-full antialiased">
      <head>
        <link rel="preconnect" href="https://cdn.jsdelivr.net" crossOrigin="" />
        <link
          rel="stylesheet"
          href="https://cdn.jsdelivr.net/gh/orioncactus/pretendard@v1.3.9/dist/web/variable/pretendardvariable-dynamic-subset.min.css"
        />
      </head>
      <body className="min-h-full">
        <div className="backdrop" aria-hidden>
          <svg viewBox="0 0 1512 925" preserveAspectRatio="none">
            <defs>
              <linearGradient id="wv1" x1="0" y1="0" x2="1" y2="0">
                <stop offset="0" stopColor="#2a3bd0" stopOpacity="0" />
                <stop offset=".5" stopColor="#5a3fe0" stopOpacity=".55" />
                <stop offset="1" stopColor="#e03aa0" stopOpacity=".7" />
              </linearGradient>
              <linearGradient id="wv2" x1="0" y1="0" x2="1" y2="0">
                <stop offset="0" stopColor="#3b56e8" stopOpacity=".5" />
                <stop offset="1" stopColor="#7a2cc8" stopOpacity="0" />
              </linearGradient>
              <filter id="wblur" x="-10%" y="-50%" width="120%" height="200%">
                <feGaussianBlur stdDeviation="14" />
              </filter>
            </defs>
            <g filter="url(#wblur)" fill="none" strokeLinecap="round">
              <path d="M-40 640 C 200 520, 380 760, 640 700 S 1100 820, 1560 600" stroke="url(#wv2)" strokeWidth="60" />
              <path d="M-40 860 C 260 760, 520 960, 820 880 S 1280 760, 1560 900" stroke="url(#wv1)" strokeWidth="80" />
              <path d="M900 960 C 1100 860, 1300 900, 1560 760" stroke="#ff5aa8" strokeOpacity=".45" strokeWidth="40" />
              <path d="M-40 300 C 60 380, 40 520, -40 600" stroke="#3d5cf0" strokeOpacity=".5" strokeWidth="50" />
              <path d="M1560 120 C 1480 260, 1500 420, 1560 520" stroke="#6a35d8" strokeOpacity=".55" strokeWidth="50" />
            </g>
          </svg>
        </div>
        {children}
        <MotionLayer />
      </body>
    </html>
  );
}
