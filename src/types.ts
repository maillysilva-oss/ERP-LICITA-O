export type TabId =
  | 'home'
  | 'dashboard'
  | 'kanban'
  | 'agenda'
  | 'atas'
  | 'empenhos'
  | 'contratos'
  | 'pastas'
  | 'anexos';

export interface AuthUser {
  id: string;
  name: string;
  email: string;
  createdAt?: string;
}

export interface AuthSession {
  token: string;
  user: AuthUser;
}

export type ModalType =
  | ''
  | 'kanban-col'
  | 'missao'
  | 'kanban'
  | 'agenda'
  | 'ata'
  | 'empenho'
  | 'contrato'
  | 'anexo';

export interface Attachment {
  id?: number;
  name: string;
  size: string;
  dataUrl: string | null;
  url?: string;
}

export interface Mission {
  id: number;
  title: string;
  xp: number;
  coins: number;
  done: boolean;
}

export interface KanbanCol {
  id: string;
  title: string;
  color?: string;
  badge?: string;
  trelloListId?: string;
}

export interface ChecklistItem {
  id: number;
  text: string;
  done: boolean;
}

export interface CardComment {
  id: number;
  text: string;
  date: string;
}

export type EmpresaId = 'print_band' | 'ag_comercio';

export interface EmpresaOption {
  id: EmpresaId;
  shortName: string;
  fullName: string;
  badgeCls: string;
}

export const EMPRESAS: EmpresaOption[] = [
  {
    id: 'print_band',
    shortName: 'Print Band',
    fullName: 'Print Band Produtos e Serviços para Saúde Eireli',
    badgeCls: 'bg-orange-500/15 text-orange-300 border-orange-500/30',
  },
  {
    id: 'ag_comercio',
    shortName: 'AG Comércio',
    fullName: 'AG Comércio de Máquinas e Equipamentos para Saúde',
    badgeCls: 'bg-sky-500/15 text-sky-300 border-sky-500/30',
  },
];

export interface KanbanCard {
  id: number;
  title: string;
  desc: string;
  col: string;
  priority: string;
  labels: string[];
  checklist: ChecklistItem[];
  comments: CardComment[];
  due: string;
  empresa?: EmpresaId;
  trelloCardId?: string;
  trelloUrl?: string;
  trelloLastSync?: string;
  attachments: Attachment[];
}

export interface AgendaItem {
  id: number;
  title: string;
  date: string;
  time: string;
  category: string;
  notes?: string;
}

export interface AtaARP {
  id: number;
  numero: string;
  orgao: string;
  uf?: string;
  empresa?: EmpresaId;
  objeto: string;
  adesao: 'COM' | 'SEM';
  valorTotal: number;
  saldoCarona: number;
  vigenca: string;
}

export interface EmpenhoItem {
  id: number;
  numero: string;
  tipo: 'Empenho' | 'Dispensa';
  ataId: number | string;
  orgao: string;
  valor: number;
  prazo: string;
  dataVenda?: string;
  empresa?: EmpresaId;
  status: string;
  attachments: Attachment[];
}

export interface ContratoItem {
  id: number;
  tipo: 'Comodato' | 'Aluguel';
  orgao: string;
  equipamento: string;
  franquia: string;
  valorMensal: number;
  vencimento: string;
  empresa?: EmpresaId;
}

export interface AnexoItem {
  id: number;
  nome: string;
  categoria: string;
  validade: string;
  link: string;
  empresa?: EmpresaId;
}

export interface FolderFile {
  id: number;
  name: string;
  path: string;
  folder: string;
  text: string;
}

export interface AppState {
  xp: number;
  coins: number;
  sound: boolean;
  missions: Mission[];
  kanbanCols: KanbanCol[];
  kanban: KanbanCard[];
  agenda: AgendaItem[];
  atas: AtaARP[];
  empenhos: EmpenhoItem[];
  contratos: ContratoItem[];
  anexos: AnexoItem[];
  folderFiles: FolderFile[];
}

export interface DeadlineEntry {
  title: string;
  date: string;
  time: string;
  type: string;
  days: number;
  id?: number;
  source?: string;
  targetTab?: TabId;
}

export const STORAGE_KEY = 'printpress_licitacoes_v1';

export const DEFAULT_KANBAN_COLS: KanbanCol[] = [
  { id: 'backlog', title: 'Editais / A Fazer' },
  { id: 'doing', title: 'Em Preparação / Disputa' },
  { id: 'review', title: 'Habilitação / Pós-Venda' },
  { id: 'done', title: 'Ganho / Concluído' },
];

export const TRELLO_LABELS = [
  { id: 'urgente', name: 'Urgente', cls: 'bg-rose-500/15 text-rose-300 border-rose-500/30', dot: 'bg-rose-400' },
  { id: 'edital', name: 'Edital Analisado', cls: 'bg-orange-500/15 text-orange-300 border-orange-500/30', dot: 'bg-orange-400' },
  { id: 'cotacao', name: 'Cotação OK', cls: 'bg-amber-500/15 text-amber-300 border-amber-500/30', dot: 'bg-amber-400' },
  { id: 'habilitacao', name: 'Docs / CNDs', cls: 'bg-sky-500/15 text-sky-300 border-sky-500/30', dot: 'bg-sky-400' },
  { id: 'carona', name: 'Adesão / Carona', cls: 'bg-emerald-500/15 text-emerald-300 border-emerald-500/30', dot: 'bg-emerald-400' },
];

export const EMPENHO_STEPS = ['Recebido', 'Em Separação', 'Faturado', 'Entregue', 'Pago'];

export const LEVEL_TITLES = [
  'Licitante Iniciante',
  'Analista de Pregões',
  'Estrategista de Atas',
  'Mestre da 14.133',
  'Lenda das Licitações',
];

export const BRAZIL_STATES: Array<{ uf: string; name: string }> = [
  { uf: 'AC', name: 'Acre' },
  { uf: 'AL', name: 'Alagoas' },
  { uf: 'AP', name: 'Amapá' },
  { uf: 'AM', name: 'Amazonas' },
  { uf: 'BA', name: 'Bahia' },
  { uf: 'CE', name: 'Ceará' },
  { uf: 'DF', name: 'Distrito Federal' },
  { uf: 'ES', name: 'Espírito Santo' },
  { uf: 'GO', name: 'Goiás' },
  { uf: 'MA', name: 'Maranhão' },
  { uf: 'MT', name: 'Mato Grosso' },
  { uf: 'MS', name: 'Mato Grosso do Sul' },
  { uf: 'MG', name: 'Minas Gerais' },
  { uf: 'PA', name: 'Pará' },
  { uf: 'PB', name: 'Paraíba' },
  { uf: 'PR', name: 'Paraná' },
  { uf: 'PE', name: 'Pernambuco' },
  { uf: 'PI', name: 'Piauí' },
  { uf: 'RJ', name: 'Rio de Janeiro' },
  { uf: 'RN', name: 'Rio Grande do Norte' },
  { uf: 'RS', name: 'Rio Grande do Sul' },
  { uf: 'RO', name: 'Rondônia' },
  { uf: 'RR', name: 'Roraima' },
  { uf: 'SC', name: 'Santa Catarina' },
  { uf: 'SP', name: 'São Paulo' },
  { uf: 'SE', name: 'Sergipe' },
  { uf: 'TO', name: 'Tocantins' },
];
