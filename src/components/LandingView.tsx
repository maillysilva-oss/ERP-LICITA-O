import { FormEvent, useState } from 'react';
import { ArrowRight, Mail, Phone, User } from 'lucide-react';
import { LeadInfo } from '../types';
import { PrintPressLogo } from './PrintPressLogo';

interface LandingViewProps {
  existingLead: LeadInfo | null;
  onSubmitLead: (lead: LeadInfo) => void;
}

function formatBrazilianPhone(raw: string): string {
  const digits = raw.replace(/\D/g, '').slice(0, 11);
  if (digits.length <= 2) return digits;
  if (digits.length <= 6) return `(${digits.slice(0, 2)}) ${digits.slice(2)}`;
  if (digits.length <= 10) {
    return `(${digits.slice(0, 2)}) ${digits.slice(2, 6)}-${digits.slice(6)}`;
  }
  return `(${digits.slice(0, 2)}) ${digits.slice(2, 7)}-${digits.slice(7)}`;
}

export function LandingView({
  existingLead,
  onSubmitLead,
}: LandingViewProps) {
  const [name, setName] = useState(existingLead?.name || '');
  const [email, setEmail] = useState(existingLead?.email || '');
  const [phone, setPhone] = useState(existingLead?.phone || '');
  const [errors, setErrors] = useState<{
    name?: string;
    email?: string;
    phone?: string;
  }>({});

  const handleSubmit = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const nextErrors: { name?: string; email?: string; phone?: string } = {};

    const cleanName = name.trim();
    const cleanEmail = email.trim();
    const phoneDigits = phone.replace(/\D/g, '');

    if (cleanName.length < 2) {
      nextErrors.name = 'Informe seu nome completo.';
    }

    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
      nextErrors.email = 'Informe um e-mail válido.';
    }

    if (phoneDigits.length < 10) {
      nextErrors.phone = 'Informe um telefone com DDD (mínimo 10 dígitos).';
    }

    if (Object.keys(nextErrors).length > 0) {
      setErrors(nextErrors);
      return;
    }

    setErrors({});
    onSubmitLead({
      name: cleanName,
      email: cleanEmail,
      phone: phone.trim(),
      createdAt: new Date().toISOString(),
    });
  };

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

        <span className="text-xs font-mono-num text-zinc-500">
          /pagina-inicial
        </span>
      </header>

      {/* Main Centered Hero + Lead Form */}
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

          {/* Right Column: Lead Capture Form */}
          <div className="lg:col-span-5">
            <div className="bg-[#121215] border border-zinc-800 rounded-xl p-6 sm:p-8">
              <div className="mb-6">
                <h2 className="text-lg font-bold text-zinc-50">
                  Acesse o sistema
                </h2>
                <p className="text-xs text-zinc-400 mt-1">
                  Informe seu nome, e-mail e telefone para entrar no painel operacional.
                </p>
              </div>

              <form onSubmit={handleSubmit} noValidate className="space-y-4">
                <div>
                  <label
                    htmlFor="lead-name"
                    className="block text-xs font-semibold text-zinc-300 mb-1.5"
                  >
                    Nome completo
                  </label>
                  <div className="relative">
                    <User className="w-4 h-4 text-zinc-500 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                    <input
                      id="lead-name"
                      type="text"
                      required
                      value={name}
                      onChange={(e) => {
                        setName(e.target.value);
                        if (errors.name) setErrors((p) => ({ ...p, name: undefined }));
                      }}
                      placeholder="Ex: Maria Silva"
                      className={`w-full bg-zinc-900 border rounded-lg pl-9 pr-3 py-2.5 text-sm text-zinc-100 placeholder-zinc-500 focus:outline-none transition-colors ${
                        errors.name
                          ? 'border-rose-500 focus:border-rose-400'
                          : 'border-zinc-800 focus:border-orange-500'
                      }`}
                    />
                  </div>
                  {errors.name && (
                    <p className="text-xs text-rose-400 mt-1">{errors.name}</p>
                  )}
                </div>

                <div>
                  <label
                    htmlFor="lead-email"
                    className="block text-xs font-semibold text-zinc-300 mb-1.5"
                  >
                    E-mail
                  </label>
                  <div className="relative">
                    <Mail className="w-4 h-4 text-zinc-500 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                    <input
                      id="lead-email"
                      type="email"
                      required
                      value={email}
                      onChange={(e) => {
                        setEmail(e.target.value);
                        if (errors.email) setErrors((p) => ({ ...p, email: undefined }));
                      }}
                      placeholder="nome@empresa.com.br"
                      className={`w-full bg-zinc-900 border rounded-lg pl-9 pr-3 py-2.5 text-sm text-zinc-100 placeholder-zinc-500 focus:outline-none transition-colors ${
                        errors.email
                          ? 'border-rose-500 focus:border-rose-400'
                          : 'border-zinc-800 focus:border-orange-500'
                      }`}
                    />
                  </div>
                  {errors.email && (
                    <p className="text-xs text-rose-400 mt-1">{errors.email}</p>
                  )}
                </div>

                <div>
                  <label
                    htmlFor="lead-phone"
                    className="block text-xs font-semibold text-zinc-300 mb-1.5"
                  >
                    Telefone / WhatsApp
                  </label>
                  <div className="relative">
                    <Phone className="w-4 h-4 text-zinc-500 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                    <input
                      id="lead-phone"
                      type="tel"
                      required
                      value={phone}
                      onChange={(e) => {
                        setPhone(formatBrazilianPhone(e.target.value));
                        if (errors.phone) setErrors((p) => ({ ...p, phone: undefined }));
                      }}
                      placeholder="(41) 99999-9999"
                      className={`w-full bg-zinc-900 border rounded-lg pl-9 pr-3 py-2.5 text-sm text-zinc-100 font-mono-num placeholder-zinc-500 focus:outline-none transition-colors ${
                        errors.phone
                          ? 'border-rose-500 focus:border-rose-400'
                          : 'border-zinc-800 focus:border-orange-500'
                      }`}
                    />
                  </div>
                  {errors.phone && (
                    <p className="text-xs text-rose-400 mt-1">{errors.phone}</p>
                  )}
                </div>

                <button
                  type="submit"
                  data-slug="entrar-painel"
                  className="w-full inline-flex items-center justify-center gap-2 py-3 px-4 rounded-lg bg-orange-500 hover:bg-orange-400 text-sm font-bold text-zinc-950 transition-colors cursor-pointer mt-2"
                >
                  <span>Entrar no Painel</span>
                  <ArrowRight className="w-4 h-4" />
                </button>
              </form>
            </div>
          </div>
        </div>
      </main>

      <footer className="border-t border-zinc-900 px-6 lg:px-12 py-4 flex flex-wrap items-center justify-between gap-2 text-xs text-zinc-500">
        <span>PrintPress Soluções — Licitações</span>
        <span>Gestão Operacional de Pregões, Atas e Contratos</span>
      </footer>
    </div>
  );
}
