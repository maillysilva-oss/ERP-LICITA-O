import { useState } from 'react';
import { signInWithPopup, User } from 'firebase/auth';
import { ArrowRight, CheckCircle2, Moon, ShieldCheck, Sun } from 'lucide-react';
import { auth, googleProvider } from '../firebase';
import { PrintPressLogo } from './PrintPressLogo';

interface LandingViewProps {
  currentUser: User | null;
  authReady: boolean;
  theme: 'dark' | 'light';
  onToggleTheme: () => void;
  onAuthSuccess: (user: User, mode: 'login' | 'signup') => void;
  onContinueSession: () => void;
}

function mapFirebaseAuthError(error: unknown): string {
  const code =
    typeof error === 'object' && error !== null && 'code' in error
      ? String((error as { code?: string }).code)
      : '';

  if (code === 'auth/popup-closed-by-user') {
    return 'A janela de login foi fechada antes de concluir a autenticação.';
  }
  if (code === 'auth/popup-blocked') {
    return 'O navegador bloqueou o pop-up do Google. Permita pop-ups para este site e tente novamente.';
  }
  if (code === 'auth/cancelled-popup-request') {
    return 'Solicitação de login substituída por uma nova tentativa.';
  }
  if (code === 'auth/network-request-failed') {
    return 'Falha de conexão com o Firebase. Verifique sua internet e tente novamente.';
  }
  if (code === 'auth/unauthorized-domain') {
    return `Domínio (${window.location.hostname}) não autorizado no Firebase Auth. Adicione este domínio em Authentication > Settings > Authorized domains.`;
  }
  if (code === 'auth/operation-not-allowed') {
    return 'O login com Google não está ativado no Firebase Auth deste projeto.';
  }
  if (code === 'auth/user-disabled') {
    return 'Esta conta foi desativada no Firebase Authentication.';
  }
  if (code === 'auth/invalid-api-key' || code === 'auth/app-not-authorized') {
    return `Configuração de API/App não autorizada no Firebase (${code}).`;
  }
  return code
    ? `Não foi possível autenticar com o Firebase (${code}).`
    : 'Não foi possível autenticar com o Firebase. Tente novamente.';
}

export function LandingView({
  currentUser,
  authReady,
  theme,
  onToggleTheme,
  onAuthSuccess,
  onContinueSession,
}: LandingViewProps) {
  const [mode, setMode] = useState<'login' | 'signup'>('login');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);

  const switchMode = (nextMode: 'login' | 'signup') => {
    setMode(nextMode);
    setAuthError(null);
  };

  const handleGoogleAuth = async () => {
    if (isSubmitting) return;
    setAuthError(null);
    setIsSubmitting(true);

    try {
      const result = await signInWithPopup(auth, googleProvider);
      if (result.user) {
        onAuthSuccess(result.user, mode);
      }
    } catch (error) {
      setAuthError(mapFirebaseAuthError(error));
    } finally {
      setIsSubmitting(false);
    }
  };

  const displayName =
    currentUser?.displayName ||
    currentUser?.email?.split('@')[0] ||
    'Usuário';

  return (
    <div className="min-h-screen bg-[#09090b] text-zinc-100 flex flex-col">
      {/* Top Bar */}
      <header className="h-16 border-b border-zinc-800/80 px-6 lg:px-12 flex items-center justify-between">
        <div className="flex items-center gap-3 whitespace-nowrap shrink-0">
          <PrintPressLogo className="w-9 h-9" />
          <span className="text-base font-extrabold italic tracking-tight text-zinc-50">
            PrintPress
          </span>
        </div>

        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={onToggleTheme}
            data-slug="alternar-tema"
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#121215] hover:bg-zinc-800 border border-zinc-800 text-xs font-medium text-zinc-300 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            title={theme === 'dark' ? 'Mudar para Modo Claro' : 'Mudar para Modo Escuro'}
          >
            {theme === 'dark' ? (
              <>
                <Sun className="w-3.5 h-3.5 text-amber-400" />
                <span>Modo Claro</span>
              </>
            ) : (
              <>
                <Moon className="w-3.5 h-3.5 text-zinc-400" />
                <span>Modo Escuro</span>
              </>
            )}
          </button>
          <span className="hidden sm:inline text-xs font-mono-num text-zinc-500">
            /pagina-inicial
          </span>
        </div>
      </header>

      {/* Main Centered Hero + Firebase Auth Panel */}
      <main className="flex-1 flex items-center justify-center px-4 sm:px-6 lg:px-12 py-12">
        <div className="max-w-5xl w-full grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12 items-center">
          {/* Left Column: Logo + Objective Value Proposition */}
          <div className="lg:col-span-7 space-y-6">
            <div className="flex items-center gap-3.5">
              <PrintPressLogo className="w-14 h-14" />
              <div>
                <p className="text-2xl font-extrabold italic tracking-tight text-zinc-50 leading-none">
                  PrintPress
                </p>
                <p className="text-xs font-bold tracking-[0.18em] uppercase text-orange-400 mt-1.5">
                  Soluções
                </p>
              </div>
            </div>

            <div className="space-y-4">
              <h1 className="text-3xl sm:text-4xl font-extrabold tracking-tight text-zinc-50 leading-[1.15] text-balance">
                Gestão completa de licitações públicas, atas e empenhos em um só lugar.
              </h1>
              <p className="text-sm sm:text-base text-zinc-400 leading-relaxed max-w-xl">
                Organize pregões no quadro Trello, monitore prazos de sessões e certidões, controle atas com ou sem adesão, acompanhe contratos de comodato e aluguel e consulte editais com assistência inteligente.
              </p>
            </div>

            <div className="pt-4 border-t border-zinc-800/80 divide-y divide-zinc-800/60 max-w-xl">
              <div className="py-3 flex items-baseline gap-3">
                <span className="text-xs font-mono-num font-bold text-orange-400">
                  01.
                </span>
                <p className="text-xs sm:text-sm text-zinc-300">
                  Quadro Kanban estilo Trello com checklists, etiquetas e anexos por pregão.
                </p>
              </div>
              <div className="py-3 flex items-baseline gap-3">
                <span className="text-xs font-mono-num font-bold text-orange-400">
                  02.
                </span>
                <p className="text-xs sm:text-sm text-zinc-300">
                  Controle de Atas ARP (com/sem carona), esteira de Empenhos e contratos recorrentes.
                </p>
              </div>
              <div className="py-3 flex items-baseline gap-3">
                <span className="text-xs font-mono-num font-bold text-orange-400">
                  03.
                </span>
                <p className="text-xs sm:text-sm text-zinc-300">
                  Agenda unificada de vencimentos, cofre de CNDs e leitura inteligente de editais.
                </p>
              </div>
            </div>
          </div>

          {/* Right Column: Firebase Login & Sign In Card */}
          <div className="lg:col-span-5">
            <div className="bg-[#121215] border border-zinc-800 rounded-xl p-6 sm:p-8">
              {currentUser && (
                <div className="mb-5 pb-4 border-b border-zinc-800 flex items-center justify-between gap-3">
                  <div className="min-w-0">
                    <p className="text-xs font-semibold text-zinc-200 truncate">
                      Sessão ativa: {displayName}
                    </p>
                    <p className="text-[11px] text-zinc-500 truncate">
                      {currentUser.email || 'Conta Google conectada'}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={onContinueSession}
                    className="px-3 py-1.5 rounded-lg bg-orange-500/15 hover:bg-orange-500/25 border border-orange-500/35 text-xs font-semibold text-orange-300 whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    Ir ao Painel
                  </button>
                </div>
              )}

              {/* Segmented Login / Sign In Switch */}
              <div className="grid grid-cols-2 gap-1 p-1 bg-zinc-900 border border-zinc-800 rounded-lg mb-6">
                <button
                  type="button"
                  data-slug="login"
                  onClick={() => switchMode('login')}
                  className={`py-2 text-xs font-semibold rounded-md transition-colors cursor-pointer ${
                    mode === 'login'
                      ? 'bg-orange-500 text-zinc-950'
                      : 'text-zinc-400 hover:text-zinc-100'
                  }`}
                >
                  Login (Entrar)
                </button>
                <button
                  type="button"
                  data-slug="sign-in"
                  onClick={() => switchMode('signup')}
                  className={`py-2 text-xs font-semibold rounded-md transition-colors cursor-pointer ${
                    mode === 'signup'
                      ? 'bg-orange-500 text-zinc-950'
                      : 'text-zinc-400 hover:text-zinc-100'
                  }`}
                >
                  Sign In (Cadastrar)
                </button>
              </div>

              <div className="mb-5">
                <h2 className="text-lg font-bold text-zinc-50">
                  {mode === 'login'
                    ? 'Acessar sua conta'
                    : 'Criar conta no sistema'}
                </h2>
                <p className="text-xs text-zinc-400 mt-1">
                  {mode === 'login'
                    ? 'Autentique-se via Google para abrir seu painel sincronizado na nuvem.'
                    : 'Crie seu espaço de trabalho sincronizado no Cloud Firestore em um clique.'}
                </p>
              </div>

              {authError && (
                <div className="mb-4 px-3.5 py-2.5 rounded-lg bg-rose-500/10 border border-rose-500/30 text-xs text-rose-300">
                  {authError}
                </div>
              )}

              <div className="space-y-4">
                <button
                  type="button"
                  disabled={!authReady || isSubmitting}
                  onClick={handleGoogleAuth}
                  data-slug={
                    mode === 'login' ? 'entrar-login' : 'criar-conta-signin'
                  }
                  className="w-full inline-flex items-center justify-center gap-3 py-3 px-4 rounded-lg bg-orange-500 hover:bg-orange-400 disabled:opacity-60 text-sm font-bold text-zinc-950 transition-colors cursor-pointer"
                >
                  <span className="w-5 h-5 rounded-full bg-zinc-950/15 flex items-center justify-center shrink-0">
                    <svg viewBox="0 0 24 24" className="w-3.5 h-3.5" aria-hidden="true">
                      <path
                        fill="currentColor"
                        d="M21.35 11.1h-9.17v2.73h6.51c-.33 3.81-3.5 5.44-6.5 5.44C8.36 19.27 5 16.25 5 12c0-4.1 3.2-7.27 7.2-7.27c3.09 0 4.9 1.97 4.9 1.97L19 4.72S16.56 2 12.1 2C6.42 2 2.03 6.8 2.03 12c0 5.05 4.13 10 10.22 10c5.35 0 9.25-3.67 9.25-9.09c0-1.15-.15-1.81-.15-1.81Z"
                      />
                    </svg>
                  </span>
                  <span>
                    {!authReady
                      ? 'Verificando sessão...'
                      : isSubmitting
                      ? 'Autenticando com Google...'
                      : mode === 'login'
                      ? 'Entrar com Google'
                      : 'Cadastrar com Google'}
                  </span>
                  <ArrowRight className="w-4 h-4 shrink-0" />
                </button>

                <div className="pt-4 border-t border-zinc-800/80 space-y-2.5 text-xs text-zinc-400">
                  <div className="flex items-start gap-2">
                    <ShieldCheck className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />
                    <span>
                      Autenticação segura via Firebase Auth com isolamento privado por usuário.
                    </span>
                  </div>
                  <div className="flex items-start gap-2">
                    <CheckCircle2 className="w-4 h-4 text-orange-400 shrink-0 mt-0.5" />
                    <span>
                      Seus pregões, atas, empenhos e certidões são salvos em tempo real no Firestore.
                    </span>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </main>

      <footer className="border-t border-zinc-900 px-6 lg:px-12 py-4 flex flex-wrap items-center justify-between gap-2 text-xs text-zinc-500">
        <span>PrintPress Soluções</span>
        <span>Gestão Operacional de Pregões, Atas e Contratos</span>
      </footer>
    </div>
  );
}
