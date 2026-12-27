import { useState, useEffect, useCallback, ReactNode, createContext, useContext } from 'react'
import PocketBase, { AuthRecord } from 'pocketbase'
import pb from '@/lib/pocketbase/client'

export interface AppUser {
  id: string
  email: string
  name: string
  role: 'admin' | 'viewer'
}

interface AuthContextType {
  user: AppUser | null
  pbUser: AuthRecord | null
  loading: boolean
  signUp: (
    email: string,
    password: string,
    name?: string,
  ) => Promise<{ error?: any; [key: string]: any }>
  signIn: (email: string, password: string) => Promise<{ error?: any; [key: string]: any }>
  signInWithGoogle: () => Promise<{ error?: any; [key: string]: any }>
  signOut: () => Promise<void>
  isAdmin: boolean
}

const AuthContext = createContext<AuthContextType | undefined>(undefined)

export const useAuth = () => {
  const context = useContext(AuthContext)
  if (!context) throw new Error('useAuth must be used within an AuthProvider')
  return context
}

function toAppUser(record: AuthRecord | null): AppUser | null {
  if (!record || !record.id) return null
  const role = record.get?.('role')
  return {
    id: record.id,
    email: record.email || '',
    name: (record.get?.('name') as string) || record.email || '',
    role: role === 'admin' ? 'admin' : 'viewer',
  }
}

export const AuthProvider = ({ children }: { children: ReactNode }) => {
  const [pbUser, setPbUser] = useState<AuthRecord | null>(pb.authStore.record || null)
  // loading só fica true quando HÁ uma sessão salva a validar via authRefresh.
  // Sem sessão, o estado inicial já é definitivo (usuário null) — nunca deve
  // prender a UI em spinner; a tela de login precisa renderizar imediatamente.
  const [loading, setLoading] = useState(pb.authStore.isValid)

  const refresh = useCallback(() => {
    setPbUser(pb.authStore.record || null)
  }, [])

  useEffect(() => {
    const unsubscribe = pb.authStore.onChange(() => {
      refresh()
      setLoading(false)
    })
    // valida a sessão salva em background (não bloqueia a UI).
    // O bloco roda APENAS com sessão salva; sem sessão, loading já inicia
    // false e nada deve pendurar o estado de carregamento.
    if (pb.authStore.isValid) {
      pb.collection('users')
        .authRefresh()
        .catch(() => {
          pb.authStore.clear()
          refresh()
        })
        .finally(() => setLoading(false))
    } else {
      setLoading(false)
    }
    return unsubscribe
  }, [refresh])

  const signUp = async (email: string, password: string, name?: string) => {
    try {
      await pb.collection('users').create({
        email,
        password,
        passwordConfirm: password,
        name: name || '',
        role: 'viewer',
      })
      return await pb.collection('users').authWithPassword(email, password)
    } catch (error: any) {
      return { error }
    }
  }

  const signIn = async (email: string, password: string) => {
    try {
      return await pb.collection('users').authWithPassword(email, password)
    } catch (error: any) {
      return { error }
    }
  }

  const signInWithGoogle = async () => {
    try {
      await pb.collection('users').authWithOAuth2({
        provider: 'google',
        createData: { role: 'viewer' },
      })
      return {}
    } catch (error: any) {
      // usuário fechou o popup: não é erro
      if (error?.message === 'Popup closed' || error?.originalError?.message === 'Popup closed') {
        return {}
      }
      return { error }
    }
  }

  const signOut = async () => {
    pb.authStore.clear()
  }

  return (
    <AuthContext.Provider
      value={{
        user: toAppUser(pbUser),
        pbUser,
        loading,
        signUp,
        signIn,
        signInWithGoogle,
        signOut,
        isAdmin: toAppUser(pbUser)?.role === 'admin',
      }}
    >
      {children}
    </AuthContext.Provider>
  )
}

export { PocketBase }
