import { ChangeEvent, DragEvent, Fragment, ReactNode, useRef, useState } from 'react';
import {
  Bot,
  FileText,
  FolderOpen,
  FolderUp,
  RotateCcw,
  Send,
  Sparkles,
  Trash2,
  Upload,
} from 'lucide-react';
import { AppState } from '../types';
import {
  buildSmartEditalContext,
  DroppedFileItem,
  extractDroppedFiles,
  searchEditaisLocally,
} from '../utils';

interface ChatMessage {
  id: number;
  sender: 'system' | 'user' | 'ai' | 'warn';
  label?: string;
  content: string;
}

interface PastasIAViewProps {
  state: AppState;
  onUploadFiles: (
    files: FileList | File[] | DroppedFileItem[] | null
  ) => Promise<void>;
  onRemoveFolderFile: (id: number) => void;
}

const INITIAL_MESSAGE: ChatMessage = {
  id: 1,
  sender: 'system',
  content:
    'Conecte sua pasta de editais ao lado e faça perguntas sobre objeto, prazos de entrega, exigências técnicas, atestados, penalidades, riscos de impugnação ou adesão (carona).',
};

function renderInlineFormatting(text: string): ReactNode[] {
  const parts = text.split(/(\*\*[^*]+\*\*|`[^`]+`)/g);
  return parts.map((part, idx) => {
    if (part.startsWith('**') && part.endsWith('**') && part.length > 4) {
      return (
        <strong key={idx} className="font-bold text-zinc-50">
          {part.slice(2, -2)}
        </strong>
      );
    }
    if (part.startsWith('`') && part.endsWith('`') && part.length > 2) {
      return (
        <code
          key={idx}
          className="px-1.5 py-0.5 rounded bg-zinc-800 text-orange-300 font-mono-num text-[11px]"
        >
          {part.slice(1, -1)}
        </code>
      );
    }
    return <Fragment key={idx}>{part}</Fragment>;
  });
}

function FormattedAiText({ content }: { content: string }) {
  const lines = content.split('\n');
  const elements: ReactNode[] = [];

  lines.forEach((rawLine, idx) => {
    const line = rawLine.trim();
    if (!line) {
      elements.push(<div key={`sp-${idx}`} className="h-1.5" />);
      return;
    }

    if (line.startsWith('### ') || line.startsWith('## ')) {
      const heading = line.replace(/^#{2,3}\s+/, '');
      elements.push(
        <h4
          key={`h-${idx}`}
          className="text-xs sm:text-sm font-bold text-orange-300 mt-2.5 mb-1 first:mt-0"
        >
          {renderInlineFormatting(heading)}
        </h4>
      );
      return;
    }

    if (line.startsWith('- ') || line.startsWith('* ')) {
      const itemText = line.slice(2);
      elements.push(
        <div key={`li-${idx}`} className="flex items-start gap-2 pl-1 my-0.5">
          <span className="text-orange-400 font-bold mt-0.5 shrink-0">•</span>
          <span className="flex-1">{renderInlineFormatting(itemText)}</span>
        </div>
      );
      return;
    }

    const numMatch = line.match(/^(\d+\.)\s+(.+)$/);
    if (numMatch) {
      elements.push(
        <div key={`ol-${idx}`} className="flex items-start gap-2 pl-1 my-0.5">
          <span className="text-orange-400 font-mono-num font-bold shrink-0">
            {numMatch[1]}
          </span>
          <span className="flex-1">{renderInlineFormatting(numMatch[2])}</span>
        </div>
      );
      return;
    }

    elements.push(
      <p key={`p-${idx}`} className="my-0.5">
        {renderInlineFormatting(line)}
      </p>
    );
  });

  return <div className="space-y-0.5 leading-relaxed">{elements}</div>;
}

export function PastasIAView({
  state,
  onUploadFiles,
  onRemoveFolderFile,
}: PastasIAViewProps) {
  const [scope, setScope] = useState('ALL');
  const [question, setQuestion] = useState('');
  const [isAsking, setIsAsking] = useState(false);
  const [deepAnalysis, setDeepAnalysis] = useState(false);
  const [messages, setMessages] = useState<ChatMessage[]>([INITIAL_MESSAGE]);

  const [isDraggingFiles, setIsDraggingFiles] = useState(false);

  const chatEndRef = useRef<HTMLDivElement>(null);
  const dragDepthRef = useRef(0);
  const folders = [...new Set(state.folderFiles.map((f) => f.folder))];

  const scrollToBottom = () => {
    setTimeout(
      () => chatEndRef.current?.scrollIntoView({ behavior: 'smooth' }),
      60
    );
  };

  const handleFileChange = async (e: ChangeEvent<HTMLInputElement>) => {
    await onUploadFiles(e.target.files);
    e.target.value = '';
  };

  const hasDraggedFiles = (e: DragEvent<HTMLElement>) =>
    Array.from(e.dataTransfer?.types || []).includes('Files');

  const handleDragEnter = (e: DragEvent<HTMLDivElement>) => {
    if (!hasDraggedFiles(e)) return;
    e.preventDefault();
    e.stopPropagation();
    dragDepthRef.current += 1;
    setIsDraggingFiles(true);
  };

  const handleDragOver = (e: DragEvent<HTMLDivElement>) => {
    if (!hasDraggedFiles(e)) return;
    e.preventDefault();
    e.stopPropagation();
    e.dataTransfer.dropEffect = 'copy';
  };

  const handleDragLeave = (e: DragEvent<HTMLDivElement>) => {
    if (!hasDraggedFiles(e)) return;
    e.preventDefault();
    e.stopPropagation();
    dragDepthRef.current = Math.max(0, dragDepthRef.current - 1);
    if (dragDepthRef.current === 0) {
      setIsDraggingFiles(false);
    }
  };

  const handleDrop = async (e: DragEvent<HTMLDivElement>) => {
    if (!hasDraggedFiles(e)) return;
    e.preventDefault();
    e.stopPropagation();
    dragDepthRef.current = 0;
    setIsDraggingFiles(false);
    const dropped = await extractDroppedFiles(e.dataTransfer);
    if (dropped.length > 0) {
      await onUploadFiles(dropped);
    }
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
      scrollToBottom();
      return;
    }

    const totalExtractedChars = targetFiles.reduce(
      (sum, f) => sum + (f.text?.trim().length || 0),
      0
    );

    if (totalExtractedChars === 0) {
      setMessages((prev) => [
        ...prev,
        userMsg,
        {
          id: Date.now() + 1,
          sender: 'warn',
          content:
            'Os arquivos selecionados não possuem texto extraível (0 caracteres — possivelmente PDF escaneado como imagem). Converta o PDF com OCR ou anexe a versão pesquisável do edital.',
        },
      ]);
      scrollToBottom();
      return;
    }

    const history = messages
      .filter((m) => m.sender === 'user' || m.sender === 'ai')
      .slice(-6)
      .map((m) => ({
        role: m.sender === 'user' ? ('user' as const) : ('assistant' as const),
        content: m.content,
      }));

    setMessages((prev) => [...prev, userMsg]);
    setIsAsking(true);
    scrollToBottom();

    const contextText = buildSmartEditalContext(targetFiles, q, 110000);
    let fallbackReason: string | null = null;

    try {
      const resp = await fetch('/api/edital-ai', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          question: q,
          contextText,
          history,
          deepAnalysis,
        }),
      });

      const contentType = resp.headers.get('content-type') || '';
      if (contentType.includes('application/json')) {
        const data = (await resp.json()) as {
          available?: boolean;
          answer?: string;
          error?: string;
          reason?: string;
        };

        if (resp.ok && data.available && data.answer) {
          setMessages((prev) => [
            ...prev,
            {
              id: Date.now() + 2,
              sender: 'ai',
              label: deepAnalysis
                ? 'Assistente Gemini IA · Análise Profunda'
                : 'Assistente Gemini IA',
              content: data.answer!,
            },
          ]);
          setIsAsking(false);
          scrollToBottom();
          return;
        }

        if (data.error) {
          fallbackReason = data.error;
        } else if (data.reason === 'missing_api_key') {
          fallbackReason =
            'Chave GEMINI_API_KEY não configurada no ambiente do servidor.';
        }
      } else if (!resp.ok) {
        fallbackReason = `Rota /api/edital-ai indisponível (HTTP ${resp.status}).`;
      }
    } catch {
      fallbackReason = 'Não foi possível conectar ao serviço Gemini IA.';
    }

    // Intelligent accent-insensitive & synonym-expanded local fallback
    const top = searchEditaisLocally(targetFiles, q);
    const localReply = top.length
      ? top
          .map((m) => `### ${m.file}\n- ${m.snippet}...`)
          .join('\n\n')
      : 'Não encontrei trechos correspondentes nos arquivos selecionados. Tente termos mais específicos (ex.: "prazo entrega", "atestado", "carona", "multa").';

    const headerNotice = fallbackReason
      ? `**Aviso:** ${fallbackReason} Exibindo resultados da busca local:\n\n`
      : '';

    setMessages((prev) => [
      ...prev,
      {
        id: Date.now() + 2,
        sender: 'ai',
        label: 'Busca Local nos Editais',
        content: `${headerNotice}${localReply}`,
      },
    ]);
    setIsAsking(false);
    scrollToBottom();
  };

  return (
    <div
      className="space-y-5 relative"
      onDragEnter={handleDragEnter}
      onDragOver={handleDragOver}
      onDragLeave={handleDragLeave}
      onDrop={(e) => void handleDrop(e)}
    >
      {isDraggingFiles && (
        <div className="fixed inset-0 z-40 bg-zinc-950/80 backdrop-blur-xs flex items-center justify-center p-6 pointer-events-none">
          <div className="max-w-md w-full rounded-2xl border-2 border-dashed border-orange-500 bg-[#121215] p-8 text-center shadow-2xl">
            <Upload className="w-10 h-10 text-orange-400 mx-auto mb-3 animate-bounce" />
            <p className="text-base font-bold text-zinc-50">
              Solte arquivos ou pastas aqui
            </p>
            <p className="text-xs text-zinc-400 mt-1">
              Os editais serão anexados e indexados automaticamente para a IA.
            </p>
          </div>
        </div>
      )}

      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="text-lg font-bold text-zinc-50">
            Diretório de Editais & Assistente IA
          </h2>
          <p className="text-xs text-zinc-400 mt-0.5">
            Conecte sua pasta organizada por Ano / Mês / Dia / Edital (PDF, DOCX, XLSX, TXT) para análise jurídica e técnica completa.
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

          <div className="mb-3 rounded-lg border border-dashed border-zinc-700/80 bg-zinc-900/50 px-3 py-2.5 text-center">
            <p className="text-[11px] font-medium text-zinc-300 inline-flex items-center justify-center gap-1.5">
              <Upload className="w-3.5 h-3.5 text-orange-400 shrink-0" />
              Arraste arquivos ou pastas para cá para anexar na hora
            </p>
          </div>

          <div className="divide-y divide-zinc-800/70 overflow-y-auto max-h-[380px] flex-1">
            {state.folderFiles.length === 0 ? (
              <p className="text-xs text-zinc-500 py-8 text-center">
                Nenhuma pasta carregada ainda. Arraste arquivos/pastas para esta área ou use os botões acima.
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
                      {f.folder} · {f.text.length.toLocaleString('pt-BR')} caracteres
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
        <div className="lg:col-span-2 bg-[#121215] border border-zinc-800/90 rounded-xl p-5 flex flex-col justify-between min-h-[540px]">
          <div className="flex-1 flex flex-col min-h-0">
            <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-zinc-800/80">
              <div className="flex items-center gap-2.5">
                <Bot className="w-4 h-4 text-orange-400 shrink-0" />
                <div>
                  <h3 className="text-sm font-bold text-zinc-100">
                    Copiloto de Editais (Lei 14.133/2021)
                  </h3>
                  <p className="text-xs text-zinc-400">
                    Analisa até 120 páginas por arquivo com citação de página, cláusula e riscos
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setDeepAnalysis((prev) => !prev)}
                  className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg border text-[11px] font-semibold transition-colors cursor-pointer ${
                    deepAnalysis
                      ? 'bg-orange-500/15 border-orange-500/40 text-orange-300'
                      : 'bg-zinc-900 border-zinc-800 text-zinc-400 hover:text-zinc-200'
                  }`}
                  title="Usa raciocínio máximo para auditoria jurídica detalhada"
                >
                  <Sparkles className="w-3 h-3" />
                  Análise Profunda {deepAnalysis ? 'ON' : 'OFF'}
                </button>

                {messages.length > 1 && (
                  <button
                    type="button"
                    onClick={() => setMessages([INITIAL_MESSAGE])}
                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-zinc-900 hover:bg-zinc-800 border border-zinc-800 text-[11px] font-medium text-zinc-400 hover:text-zinc-100 transition-colors cursor-pointer"
                    title="Limpar histórico da conversa"
                  >
                    <RotateCcw className="w-3 h-3" />
                    Limpar
                  </button>
                )}
              </div>
            </div>

            <div className="py-4 space-y-3 flex-1 min-h-[300px] max-h-[420px] overflow-y-auto text-xs sm:text-sm pr-1">
              {messages.map((msg) => (
                <div
                  key={msg.id}
                  className={`p-3.5 rounded-xl border ${
                    msg.sender === 'user'
                      ? 'bg-orange-500/10 border-orange-500/30 text-zinc-100 ml-10'
                      : msg.sender === 'warn'
                      ? 'bg-amber-500/10 border-amber-500/30 text-amber-200 mr-10'
                      : 'bg-zinc-900/70 border-zinc-800 text-zinc-300 mr-6'
                  }`}
                >
                  {msg.label && (
                    <span className="block text-[11px] font-bold text-orange-400 mb-1.5">
                      {msg.label}
                    </span>
                  )}
                  {msg.sender === 'user' && (
                    <span className="block text-[11px] font-bold text-orange-300 mb-1">
                      Você
                    </span>
                  )}
                  {msg.sender === 'ai' ? (
                    <FormattedAiText content={msg.content} />
                  ) : (
                    <p className="whitespace-pre-line leading-relaxed">
                      {msg.content}
                    </p>
                  )}
                </div>
              ))}
              {isAsking && (
                <div className="p-3.5 rounded-xl bg-zinc-900/70 border border-zinc-800 text-zinc-400 text-xs mr-10 flex items-center gap-2.5">
                  <div className="w-3.5 h-3.5 rounded-full border-2 border-orange-500 border-t-transparent animate-spin shrink-0" />
                  <span>
                    {deepAnalysis
                      ? 'Executando auditoria jurídica profunda nos editais...'
                      : 'Analisando cláusulas e páginas dos editais...'}
                  </span>
                </div>
              )}
              <div ref={chatEndRef} />
            </div>
          </div>

          <div className="pt-3 border-t border-zinc-800/80 space-y-2.5">
            <div className="flex flex-wrap gap-1.5">
              <button
                type="button"
                onClick={() =>
                  askAI(
                    'Faça um Raio-X completo deste edital: órgão, objeto, modalidade/critério, data da sessão, valor estimado, prazos de entrega e vigência, exigências de habilitação técnica, se permite adesão (carona) e principais riscos.'
                  )
                }
                className="px-2.5 py-1.5 rounded-lg bg-orange-500/10 hover:bg-orange-500/20 border border-orange-500/30 text-[11px] font-semibold text-orange-300 transition-colors cursor-pointer"
              >
                Raio-X do Edital
              </button>
              <button
                type="button"
                onClick={() =>
                  askAI(
                    'Quais os prazos de entrega, instalação, pagamento, validade da proposta e vigência da ata ou contrato?'
                  )
                }
                className="px-2.5 py-1.5 rounded-lg bg-zinc-900 hover:bg-zinc-800 border border-zinc-800 text-[11px] font-medium text-zinc-300 transition-colors cursor-pointer"
              >
                Prazos & Vigência
              </button>
              <button
                type="button"
                onClick={() =>
                  askAI(
                    'Este edital ou minuta de ata permite adesão (carona) por órgãos não participantes? Quais os limites e regras?'
                  )
                }
                className="px-2.5 py-1.5 rounded-lg bg-zinc-900 hover:bg-zinc-800 border border-zinc-800 text-[11px] font-medium text-zinc-300 transition-colors cursor-pointer"
              >
                Permite carona?
              </button>
              <button
                type="button"
                onClick={() =>
                  askAI(
                    'Quais documentos de habilitação jurídica, fiscal, econômico-financeira e atestados de capacidade técnica são exigidos?'
                  )
                }
                className="px-2.5 py-1.5 rounded-lg bg-zinc-900 hover:bg-zinc-800 border border-zinc-800 text-[11px] font-medium text-zinc-300 transition-colors cursor-pointer"
              >
                Habilitação & Atestados
              </button>
              <button
                type="button"
                onClick={() =>
                  askAI(
                    'Identifique cláusulas restritivas, exigência de amostra ou marca, multas severas e possíveis pontos para pedido de esclarecimento ou impugnação.'
                  )
                }
                className="px-2.5 py-1.5 rounded-lg bg-zinc-900 hover:bg-zinc-800 border border-zinc-800 text-[11px] font-medium text-zinc-300 transition-colors cursor-pointer"
              >
                Riscos & Impugnação
              </button>
            </div>

            <div className="flex gap-2">
              <input
                type="text"
                value={question}
                onChange={(e) => setQuestion(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') void askAI();
                }}
                placeholder="Pergunte sobre cláusulas, especificações, prazos, garantia ou multas..."
                className="flex-1 bg-zinc-900 border border-zinc-800 rounded-lg px-3.5 py-2.5 text-xs sm:text-sm text-zinc-100 placeholder-zinc-500 focus:outline-none focus:border-orange-500"
              />
              <button
                type="button"
                onClick={() => void askAI()}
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
