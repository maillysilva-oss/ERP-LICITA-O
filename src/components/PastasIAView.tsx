import { ChangeEvent, useRef, useState } from 'react';
import {
  Bot,
  FileText,
  FolderOpen,
  FolderUp,
  Send,
  Trash2,
} from 'lucide-react';
import { AppState } from '../types';

interface ChatMessage {
  id: number;
  sender: 'system' | 'user' | 'ai' | 'warn';
  label?: string;
  content: string;
}

interface PastasIAViewProps {
  state: AppState;
  onUploadFiles: (files: FileList | null) => Promise<void>;
  onRemoveFolderFile: (id: number) => void;
}

export function PastasIAView({
  state,
  onUploadFiles,
  onRemoveFolderFile,
}: PastasIAViewProps) {
  const [scope, setScope] = useState('ALL');
  const [question, setQuestion] = useState('');
  const [isAsking, setIsAsking] = useState(false);
  const [messages, setMessages] = useState<ChatMessage[]>([
    {
      id: 1,
      sender: 'system',
      content:
        'Conecte sua pasta de editais ao lado e faça perguntas sobre prazos, exigências técnicas, atestados, penalidades ou adesão (carona). Funciona com busca local instantânea e análise inteligente via Gemini quando disponível.',
    },
  ]);

  const chatEndRef = useRef<HTMLDivElement>(null);

  const folders = [...new Set(state.folderFiles.map((f) => f.folder))];

  const handleFileChange = async (e: ChangeEvent<HTMLInputElement>) => {
    await onUploadFiles(e.target.files);
    e.target.value = '';
  };

  const askAI = async (customQ?: string) => {
    const q = (customQ ?? question).trim();
    if (!q || isAsking) return;
    if (!customQ) setQuestion('');

    const userMsg: ChatMessage = {
      id: Date.now(),
      sender: 'user',
      content: q,
    };

    let targetFiles = state.folderFiles;
    if (scope.startsWith('FOLDER:')) {
      targetFiles = state.folderFiles.filter(
        (f) => f.folder === scope.replace('FOLDER:', '')
      );
    } else if (scope.startsWith('FILE:')) {
      targetFiles = state.folderFiles.filter(
        (f) => String(f.id) === scope.replace('FILE:', '')
      );
    }

    if (targetFiles.length === 0) {
      setMessages((prev) => [
        ...prev,
        userMsg,
        {
          id: Date.now() + 1,
          sender: 'warn',
          content:
            'Nenhum arquivo indexado neste filtro. Conecte sua pasta de editais primeiro.',
        },
      ]);
      return;
    }

    setMessages((prev) => [...prev, userMsg]);
    setIsAsking(true);

    const contextText = targetFiles
      .map((f) => `--- ARQUIVO: ${f.path} ---\n${f.text.slice(0, 6000)}`)
      .join('\n\n')
      .slice(0, 28000);

    try {
      const resp = await fetch('/api/edital-ai', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ question: q, contextText }),
      });

      if (resp.ok) {
        const data = await resp.json();
        if (data.available && data.answer) {
          setMessages((prev) => [
            ...prev,
            {
              id: Date.now() + 2,
              sender: 'ai',
              label: 'Assistente Gemini IA',
              content: data.answer,
            },
          ]);
          setIsAsking(false);
          setTimeout(() => chatEndRef.current?.scrollIntoView({ behavior: 'smooth' }), 50);
          return;
        }
      }
    } catch {
      // fallback gracefully to local search
    }

    // Local offline intelligent keyword search
    const terms = q
      .toLowerCase()
      .split(/\s+/)
      .filter((w) => w.length > 3);
    const matches: Array<{ file: string; snippet: string; score: number }> = [];

    targetFiles.forEach((f) => {
      const sentences = f.text.split(/[.!?;\n]+/);
      sentences.forEach((s) => {
        const low = s.toLowerCase();
        const score = terms.reduce(
          (acc, t) => acc + (low.includes(t) ? 1 : 0),
          0
        );
        if (score > 0 && s.trim().length > 15) {
          matches.push({ file: f.name, snippet: s.trim(), score });
        }
      });
    });

    matches.sort((a, b) => b.score - a.score);
    const top = matches.slice(0, 4);

    const reply = top.length
      ? top.map((m) => `${m.file}: "...${m.snippet}..."`).join('\n\n')
      : 'Não encontrei trechos exatos com essas palavras-chave nos arquivos selecionados. Tente outros termos específicos.';

    setMessages((prev) => [
      ...prev,
      {
        id: Date.now() + 2,
        sender: 'ai',
        label: 'Busca Local nos Editais',
        content: reply,
      },
    ]);
    setIsAsking(false);
    setTimeout(() => chatEndRef.current?.scrollIntoView({ behavior: 'smooth' }), 50);
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="text-lg font-bold text-zinc-50">
            Diretório de Editais & Assistente IA
          </h2>
          <p className="text-xs text-zinc-400 mt-0.5">
            Conecte sua pasta organizada por Ano / Mês / Dia / Edital (PDF, DOCX, XLSX, TXT) e consulte os arquivos.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <label className="cursor-pointer inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-orange-500 hover:bg-orange-400 text-xs font-semibold text-zinc-950 transition-colors whitespace-nowrap shrink-0">
            <FolderUp className="w-3.5 h-3.5" />
            Conectar Pasta Completa
            <input
              type="file"
              {...({ webkitdirectory: '', directory: '' } as Record<string, string>)}
              multiple
              className="hidden"
              onChange={handleFileChange}
            />
          </label>

          <label className="cursor-pointer inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-[#121215] hover:bg-zinc-800/80 border border-zinc-800 text-xs font-semibold text-zinc-200 transition-colors whitespace-nowrap shrink-0">
            <FileText className="w-3.5 h-3.5" />
            Anexar Arquivos Soltos
            <input
              type="file"
              multiple
              accept=".pdf,.docx,.xlsx,.xls,.txt,.csv"
              className="hidden"
              onChange={handleFileChange}
            />
          </label>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 items-stretch">
        {/* Indexed Structure */}
        <div className="bg-[#121215] border border-zinc-800/90 rounded-xl p-5 flex flex-col">
          <div className="flex items-center justify-between pb-3 border-b border-zinc-800/80">
            <div className="flex items-center gap-2">
              <FolderOpen className="w-4 h-4 text-orange-400" />
              <h3 className="text-sm font-bold text-zinc-100">
                Estrutura Indexada
              </h3>
            </div>
            <span className="text-xs font-mono-num font-semibold text-orange-400">
              {state.folderFiles.length} arquivos
            </span>
          </div>

          <select
            value={scope}
            onChange={(e) => setScope(e.target.value)}
            className="w-full my-3 bg-zinc-900 border border-zinc-800 rounded-lg px-3 py-2 text-xs text-zinc-200 focus:outline-none focus:border-orange-500"
          >
            <option value="ALL">
              Conversar com TODA a pasta ({state.folderFiles.length} arq.)
            </option>
            {folders.map((fld) => (
              <option key={fld} value={`FOLDER:${fld}`}>
                Pasta: {fld}
              </option>
            ))}
            {state.folderFiles.map((f) => (
              <option key={f.id} value={`FILE:${f.id}`}>
                Arquivo: {f.name}
              </option>
            ))}
          </select>

          <div className="divide-y divide-zinc-800/70 overflow-y-auto max-h-[360px] flex-1">
            {state.folderFiles.length === 0 ? (
              <p className="text-xs text-zinc-500 py-8 text-center">
                Nenhuma pasta carregada ainda. Selecione sua pasta de editais acima.
              </p>
            ) : (
              state.folderFiles.map((f) => (
                <div
                  key={f.id}
                  className="py-2.5 flex items-center justify-between gap-2"
                >
                  <div className="min-w-0">
                    <p className="text-xs font-semibold text-zinc-100 truncate">
                      {f.name}
                    </p>
                    <p className="text-[11px] text-zinc-500 truncate font-mono-num">
                      {f.folder} · {f.text.length} caracteres
                    </p>
                  </div>
                  <button
                    onClick={() => onRemoveFolderFile(f.id)}
                    className="p-1 text-zinc-500 hover:text-rose-400 transition-colors cursor-pointer shrink-0"
                    title="Remover arquivo"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              ))
            )}
          </div>
        </div>

        {/* AI Copiloto */}
        <div className="lg:col-span-2 bg-[#121215] border border-zinc-800/90 rounded-xl p-5 flex flex-col justify-between min-h-[480px]">
          <div>
            <div className="flex items-center justify-between gap-2 pb-3 border-b border-zinc-800/80">
              <div className="flex items-center gap-2.5">
                <Bot className="w-4 h-4 text-orange-400 shrink-0" />
                <div>
                  <h3 className="text-sm font-bold text-zinc-100">
                    Copiloto de Editais
                  </h3>
                  <p className="text-xs text-zinc-400">
                    Pergunte sobre prazos, exigências técnicas, atestados, penalidades ou carona
                  </p>
                </div>
              </div>
            </div>

            <div className="py-4 space-y-3 max-h-[300px] overflow-y-auto text-xs sm:text-sm">
              {messages.map((msg) => (
                <div
                  key={msg.id}
                  className={`p-3.5 rounded-xl border whitespace-pre-line leading-relaxed ${
                    msg.sender === 'user'
                      ? 'bg-orange-500/10 border-orange-500/30 text-zinc-100 ml-10'
                      : msg.sender === 'warn'
                      ? 'bg-amber-500/10 border-amber-500/30 text-amber-200 mr-10'
                      : 'bg-zinc-900/70 border-zinc-800 text-zinc-300 mr-10'
                  }`}
                >
                  {msg.label && (
                    <span className="block text-[11px] font-bold text-orange-400 mb-1">
                      {msg.label}
                    </span>
                  )}
                  {msg.sender === 'user' && (
                    <span className="block text-[11px] font-bold text-orange-300 mb-1">
                      Você
                    </span>
                  )}
                  {msg.content}
                </div>
              ))}
              {isAsking && (
                <div className="p-3 rounded-xl bg-zinc-900/70 border border-zinc-800 text-zinc-400 text-xs mr-10">
                  Analisando editais indexados...
                </div>
              )}
              <div ref={chatEndRef} />
            </div>
          </div>

          <div className="pt-3 border-t border-zinc-800/80 space-y-2.5">
            <div className="flex flex-wrap gap-1.5">
              <button
                onClick={() =>
                  askAI('Quais os prazos de entrega e vigência nestes editais?')
                }
                className="px-2.5 py-1.5 rounded-lg bg-zinc-900 hover:bg-zinc-800 border border-zinc-800 text-[11px] font-medium text-zinc-300 transition-colors cursor-pointer"
              >
                Prazos de entrega
              </button>
              <button
                onClick={() =>
                  askAI('Este edital permite adesão (carona) de outros órgãos?')
                }
                className="px-2.5 py-1.5 rounded-lg bg-zinc-900 hover:bg-zinc-800 border border-zinc-800 text-[11px] font-medium text-zinc-300 transition-colors cursor-pointer"
              >
                Permite carona?
              </button>
              <button
                onClick={() =>
                  askAI(
                    'Quais documentos de habilitação técnica e atestados são exigidos?'
                  )
                }
                className="px-2.5 py-1.5 rounded-lg bg-zinc-900 hover:bg-zinc-800 border border-zinc-800 text-[11px] font-medium text-zinc-300 transition-colors cursor-pointer"
              >
                Habilitação técnica
              </button>
            </div>

            <div className="flex gap-2">
              <input
                type="text"
                value={question}
                onChange={(e) => setQuestion(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') askAI();
                }}
                placeholder="Pergunte algo sobre os editais anexados..."
                className="flex-1 bg-zinc-900 border border-zinc-800 rounded-lg px-3.5 py-2.5 text-xs sm:text-sm text-zinc-100 placeholder-zinc-500 focus:outline-none focus:border-orange-500"
              />
              <button
                onClick={() => askAI()}
                disabled={isAsking}
                className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-lg bg-orange-500 hover:bg-orange-400 disabled:opacity-50 font-semibold text-xs sm:text-sm text-zinc-950 transition-colors cursor-pointer"
              >
                <Send className="w-3.5 h-3.5" />
                Enviar
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
