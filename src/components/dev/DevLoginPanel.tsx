'use client'

import { useAppStore } from '@/lib/store'
import { supabase } from '@/lib/supabase'

const DEV_USERS = [
  { label: '로그아웃', id: null },
  { label: '일반유저', id: '00000000-0000-0000-0000-000000000001' },
  { label: '관리자', id: '00000000-0000-0000-0000-000000000002' },
]

export function DevLoginPanel() {
  const { user, setUser } = useAppStore()

  const login = async (id: string | null) => {
    if (!id) { setUser(null); return }
    const { data } = await supabase.from('users').select('*').eq('id', id).single()
    if (data) setUser(data)
  }

  return (
    <div className="fixed bottom-20 left-2 z-[9999] bg-black/80 text-white text-[10px] rounded-xl px-2 py-1.5 flex flex-col gap-1">
      <p className="font-bold text-[9px] text-yellow-400">DEV</p>
      {DEV_USERS.map(({ label, id }) => (
        <button
          key={label}
          onClick={() => login(id)}
          className={`px-2 py-0.5 rounded-md text-left transition-colors ${
            (id === null && !user) || (id && user?.id === id)
              ? 'bg-yellow-400 text-black font-bold'
              : 'hover:bg-white/20'
          }`}
        >
          {label}
        </button>
      ))}
      {user && <p className="text-[9px] text-gray-400 truncate max-w-[60px]">{user.nickname}</p>}
    </div>
  )
}
