import { useEffect, useState } from 'react'
import { Navigate, useSearchParams } from 'react-router-dom'
import { Eye, EyeOff, Leaf, Loader2, MailCheck } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { useToast } from '@/hooks/use-toast'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { useAuth } from '@/hooks/use-auth'
import { Separator } from '@/components/ui/separator'
import { acceptInviteWithPassword, getInviteByToken, Invite } from '@/services/profiles'

export default function Login() {
  const [searchParams] = useSearchParams()
  const inviteToken = (searchParams.get('invite') || '').trim()

  const [showPassword, setShowPassword] = useState(false)
  const [isSignUp, setIsSignUp] = useState(false)
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [isLoading, setIsLoading] = useState(false)
  const [isGoogleLoading, setIsGoogleLoading] = useState(false)

  // estado do fluxo "aceitar convite"
  const [invite, setInvite] = useState<Invite | null>(null)
  const [inviteName, setInviteName] = useState('')
  const [invitePassword, setInvitePassword] = useState('')
  const [inviteLoading, setInviteLoading] = useState(false)
  const [inviteChecking, setInviteChecking] = useState(false)

  const { toast } = useToast()
  const { signIn, signUp, signInWithGoogle, user, loading } = useAuth()

  // valida o token do convite ao abrir o link (?invite=...)
  useEffect(() => {
    if (!inviteToken) return
    let cancelled = false
    setInviteChecking(true)
    getInviteByToken(inviteToken)
      .then((inv) => {
        if (cancelled) return
        if (inv) {
          setInvite(inv)
          setEmail(inv.email)
        } else {
          toast({
            title: 'Convite inválido',
            description: 'Este convite não existe ou já foi utilizado.',
            variant: 'destructive',
          })
        }
      })
      .catch(() => {
        if (!cancelled)
          toast({
            title: 'Convite inválido',
            description: 'Não foi possível validar o convite.',
            variant: 'destructive',
          })
      })
      .finally(() => {
        if (!cancelled) setInviteChecking(false)
      })
    return () => {
      cancelled = true
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [inviteToken])

  if (loading || inviteChecking) {
    return (
      <div className="min-h-screen bg-muted/30 flex items-center justify-center">
        <Loader2 className="h-8 w-8 animate-spin text-primary" />
      </div>
    )
  }

  if (user) {
    return <Navigate to="/" replace />
  }

  const handleAcceptInvite = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!invite) return
    if (!invitePassword || invitePassword.length < 8) {
      toast({
        title: 'Atenção',
        description: 'A senha deve ter pelo menos 8 caracteres.',
        variant: 'destructive',
      })
      return
    }
    setInviteLoading(true)
    try {
      await acceptInviteWithPassword(inviteToken, invitePassword, inviteName)
      // entra automaticamente com a conta recém-criada
      const { error } = await signIn(invite.email, invitePassword)
      if (error) {
        toast({
          title: 'Conta criada',
          description: 'Faça login com o seu e-mail e a senha escolhida.',
        })
      } else {
        toast({ title: 'Bem-vindo(a)!', description: 'Sua conta foi criada com sucesso.' })
      }
    } catch (error: any) {
      toast({
        title: 'Erro ao aceitar convite',
        description: error?.message || 'Não foi possível criar a conta.',
        variant: 'destructive',
      })
    } finally {
      setInviteLoading(false)
    }
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!email || !password) {
      toast({ title: 'Atenção', description: 'Preencha todos os campos.', variant: 'destructive' })
      return
    }

    setIsLoading(true)

    if (isSignUp) {
      const { error } = await signUp(email, password)
      if (error) {
        toast({ title: 'Erro', description: error.message, variant: 'destructive' })
      } else {
        toast({ title: 'Sucesso', description: 'Conta criada! Bem-vindo(a).' })
      }
    } else {
      const { error } = await signIn(email, password)
      if (error) {
        toast({ title: 'Erro', description: 'E-mail ou senha inválidos.', variant: 'destructive' })
      } else {
        toast({ title: 'Sucesso', description: 'Login realizado com sucesso.' })
      }
    }

    setIsLoading(false)
  }

  const handleGoogleLogin = async () => {
    setIsGoogleLoading(true)
    const { error } = await signInWithGoogle()
    if (error) {
      toast({ title: 'Erro', description: 'Falha ao conectar com Google.', variant: 'destructive' })
      setIsGoogleLoading(false)
    }
  }

  // ---- tela de aceitar convite ----
  if (inviteToken) {
    return (
      <div className="min-h-screen bg-muted/30 flex items-center justify-center p-4">
        <Card className="w-full max-w-md border-border/50 shadow-elevation relative overflow-hidden">
          <div className="absolute top-0 left-0 w-full h-2 bg-primary"></div>
          <CardHeader className="space-y-3 pb-6 text-center">
            <div className="mx-auto bg-primary/10 w-12 h-12 rounded-full flex items-center justify-center mb-2">
              {invite ? (
                <MailCheck className="h-6 w-6 text-primary" />
              ) : (
                <Leaf className="h-6 w-6 text-primary" />
              )}
            </div>
            <CardTitle className="text-2xl font-display">Aceitar Convite</CardTitle>
            <CardDescription>
              {invite
                ? `Você foi convidado(a) como ${invite.role === 'admin' ? 'Administrador' : 'Visualizador'} com o e-mail ${invite.email}. Crie sua senha para entrar.`
                : 'Convite inválido ou já utilizado. Peça um novo convite ao administrador.'}
            </CardDescription>
          </CardHeader>
          {invite && (
            <CardContent>
              <form onSubmit={handleAcceptInvite} className="space-y-4">
                <div className="space-y-2">
                  <Label htmlFor="invite-email">E-mail</Label>
                  <Input id="invite-email" type="email" value={invite.email} disabled />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="invite-name">Nome Completo</Label>
                  <Input
                    id="invite-name"
                    type="text"
                    autoComplete="name"
                    placeholder="Ex: João da Silva"
                    value={inviteName}
                    onChange={(e) => setInviteName(e.target.value)}
                    disabled={inviteLoading}
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="invite-password">Senha</Label>
                  <div className="relative">
                    <Input
                      id="invite-password"
                      type={showPassword ? 'text' : 'password'}
                      autoComplete="new-password"
                      placeholder="Mínimo de 8 caracteres"
                      value={invitePassword}
                      onChange={(e) => setInvitePassword(e.target.value)}
                      disabled={inviteLoading}
                      required
                      minLength={8}
                    />
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon"
                      className="absolute right-0 top-0 h-full px-3 text-muted-foreground hover:text-foreground"
                      onClick={() => setShowPassword(!showPassword)}
                      disabled={inviteLoading}
                    >
                      {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                    </Button>
                  </div>
                </div>
                <Button type="submit" className="w-full mt-2" disabled={inviteLoading}>
                  {inviteLoading && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                  Criar conta e entrar
                </Button>
              </form>
            </CardContent>
          )}
        </Card>
      </div>
    )
  }

  return (
    <div className="min-h-screen bg-muted/30 flex items-center justify-center p-4">
      <Card className="w-full max-w-md border-border/50 shadow-elevation relative overflow-hidden">
        <div className="absolute top-0 left-0 w-full h-2 bg-primary"></div>
        <CardHeader className="space-y-3 pb-6 text-center">
          <div className="mx-auto bg-primary/10 w-12 h-12 rounded-full flex items-center justify-center mb-2">
            <Leaf className="h-6 w-6 text-primary" />
          </div>
          <CardTitle className="text-2xl font-display">
            {isSignUp ? 'Criar Conta' : 'Bem-vindo de volta'}
          </CardTitle>
          <CardDescription>Acesse o sistema de gestão agroflorestal.</CardDescription>
        </CardHeader>
        <CardContent>
          <div className="space-y-4 mb-6">
            <Button
              type="button"
              variant="outline"
              className="w-full"
              onClick={handleGoogleLogin}
              disabled={isGoogleLoading || isLoading}
            >
              {isGoogleLoading ? (
                <Loader2 className="mr-2 h-4 w-4 animate-spin" />
              ) : (
                <img
                  src="https://img.usecurling.com/i?q=google&shape=fill&color=multicolor"
                  alt="Google"
                  className="w-5 h-5 mr-2"
                />
              )}
              {isSignUp ? 'Cadastrar com Google' : 'Entrar com Google'}
            </Button>

            <div className="relative">
              <div className="absolute inset-0 flex items-center">
                <Separator className="w-full" />
              </div>
              <div className="relative flex justify-center text-xs uppercase">
                <span className="bg-background px-2 text-muted-foreground">
                  Ou continue com e-mail
                </span>
              </div>
            </div>
          </div>

          <form onSubmit={handleSubmit} className="space-y-4">
            <div className="space-y-2">
              <Label htmlFor="email">E-mail</Label>
              <Input
                id="email"
                type="email"
                autoComplete="email"
                placeholder="seu@email.com"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                disabled={isLoading || isGoogleLoading}
                required
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="password">Senha</Label>
              <div className="relative">
                <Input
                  id="password"
                  type={showPassword ? 'text' : 'password'}
                  autoComplete={isSignUp ? 'new-password' : 'current-password'}
                  placeholder="••••••••"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  disabled={isLoading || isGoogleLoading}
                  required
                />
                <Button
                  type="button"
                  variant="ghost"
                  size="icon"
                  className="absolute right-0 top-0 h-full px-3 text-muted-foreground hover:text-foreground"
                  onClick={() => setShowPassword(!showPassword)}
                  disabled={isLoading || isGoogleLoading}
                >
                  {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                </Button>
              </div>
            </div>
            <Button type="submit" className="w-full mt-2" disabled={isLoading || isGoogleLoading}>
              {isLoading && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
              {isSignUp ? 'Criar Conta' : 'Entrar no Sistema'}
            </Button>
          </form>

          <div className="mt-6 text-center text-sm text-muted-foreground">
            {isSignUp ? 'Já tem uma conta? ' : 'Ainda não tem conta? '}
            <button
              type="button"
              className="text-primary hover:underline font-medium"
              onClick={() => setIsSignUp(!isSignUp)}
              disabled={isLoading || isGoogleLoading}
            >
              {isSignUp ? 'Faça login' : 'Cadastre-se'}
            </button>
          </div>
        </CardContent>
      </Card>
    </div>
  )
}
