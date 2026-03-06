import type { Metadata, Viewport } from 'next'
import './globals.css'
import { DevLoginPanel } from '@/components/dev/DevLoginPanel'
import { AuthProvider } from '@/components/auth/AuthProvider'

export const metadata: Metadata = {
  title: '흡연지도',
  description: '전국 흡연구역을 한눈에',
}

export const viewport: Viewport = {
  width: 'device-width',
  initialScale: 1,
  maximumScale: 1,
  userScalable: false,
}

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="ko">
      <head>
        <script
          dangerouslySetInnerHTML={{
            __html: `window.kakaoMapKey = "${process.env.NEXT_PUBLIC_KAKAO_MAP_KEY || ''}";`,
          }}
        />
      </head>
      <body className="bg-white text-gray-900 antialiased">
        <AuthProvider>
          <div className="mx-auto max-w-[430px] min-h-screen relative overflow-hidden">
            {children}
            {process.env.NODE_ENV === 'development' && <DevLoginPanel />}
          </div>
        </AuthProvider>
      </body>
    </html>
  )
}
