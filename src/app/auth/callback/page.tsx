'use client'

import { useEffect } from 'react'
import { useRouter } from 'next/navigation'
import { supabase } from '@/lib/supabase'
import { useAppStore } from '@/lib/store'

export default function AuthCallbackPage() {
  const router = useRouter()
  const { setUser } = useAppStore()

  useEffect(() => {
    supabase.auth.getSession().then(async ({ data: { session } }) => {
      if (session?.user) {
        let { data: profile } = await supabase.from('users').select('*').eq('id', session.user.id).single()

        // 최초 소셜 로그인 시 users 테이블에 프로필 자동 생성
        if (!profile) {
          const { data: newProfile } = await supabase.from('users').insert({
            id: session.user.id,
            nickname: session.user.user_metadata?.full_name ?? session.user.email?.split('@')[0] ?? '사용자',
            role: 'user',
            trust_score: 0,
            report_count: 0,
            accurate_report_count: 0,
          }).select().single()
          profile = newProfile
        }

        if (profile) setUser(profile)
      }
      router.replace('/')
    })
  }, []) // eslint-disable-line react-hooks/exhaustive-deps

  return (
    <div className="min-h-screen flex items-center justify-center">
      <div className="w-6 h-6 border-2 border-blue-500 border-t-transparent rounded-full animate-spin" />
    </div>
  )
}
