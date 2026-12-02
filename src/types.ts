export type TabId =
  | 'home'
  | 'dashboard'
  | 'kanban'
  | 'agenda'
  | 'atas'
  | 'empenhos'
  | 'contratos'
  | 'pastas'
  | 'anexos'
  | 'propostas';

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

export interface AtaItem {
  id: number;
  descricao: string;
  unidade: string;
  quantidade: number;
  valorUnitario: number;
}

export interface AtaAditivo {
  id: number;
  numero: string;
  tipo: string;
  dataAssinatura: string;
  novaVigencia: string;
  valorAditivo: number;
  observacao: string;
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
  itens?: AtaItem[];
  aditivos?: AtaAditivo[];
}

export interface EmpenhoBaixaItem {
  ataItemId: number;
  descricao: string;
  unidade: string;
  quantidade: number;
  valorUnitario: number;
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
  itensBaixa?: EmpenhoBaixaItem[];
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

export type PropostaTipo =
  | 'proposta_pregao'
  | 'orcamento'
  | 'carona'
  | 'dispensa';

export interface PropostaDestinatario {
  nome: string;
  cnpj: string;
  ie: string;
  endereco: string;
  bairro: string;
  municipio: string;
  cep: string;
  telefone: string;
  email: string;
  contato: string;
}

export interface PropostaProponente {
  razaoSocial: string;
  cnpj: string;
  ie: string;
  endereco: string;
  cep: string;
  telefone: string;
  email: string;
  representante: string;
  cpf: string;
  banco: string;
  agencia: string;
  contaCorrente: string;
}

export interface PropostaLineItem {
  id: number;
  descricao: string;
  unidade: string;
  quantidade: number;
  marca: string;
  valorUnitario: number;
}

export interface PropostaItem {
  id: number;
  tipo: PropostaTipo;
  empresa: EmpresaId;
  referencia: string;
  dataEmissao: string;
  validadeDias: number;
  prazoEntrega: string;
  condicaoPagamento: string;
  garantia: string;
  incluirDeclaracoes: boolean;
  observacoes: string;
  destinatario: PropostaDestinatario;
  proponente: PropostaProponente;
  itens: PropostaLineItem[];
  valorTotal: number;
}

export const PROPONENTE_PRESETS: Record<EmpresaId, PropostaProponente> = {
  print_band: {
    razaoSocial: 'PRINT BAND PRODUTOS E SERVIÇOS PARA SAUDE EIRELI-ME',
    cnpj: '07.990.743/0001-03',
    ie: '90372984-81',
    endereco: 'RUA RAIMUNDO CORRÊA, 234 - ZONA 06',
    cep: '87.015-400',
    telefone: '(44) 3046-8900 / (44) 3029-3007',
    email: 'LICITACAO@PRINTPRESSSOLUCOES.COM.BR',
    representante: 'GIOVANI FIRMINO DE GOES',
    cpf: '008.192.909-03',
    banco: 'BANCO DO BRASIL',
    agencia: '1187-8',
    contaCorrente: '125247-X',
  },
  ag_comercio: {
    razaoSocial: 'AG COMERCIO DE MAQUINAS E EQUIPAMENTOS PARA SAUDE LTDA',
    cnpj: '13.944.402/0001-96',
    ie: '90613570-14',
    endereco: 'RUA RAIMUNDO CORRÊA, 234 - ZONA 06',
    cep: '87.015-400',
    telefone: '(44) 3046-8900 / (44) 3029-3007',
    email: 'LICITACAO@PRINTPRESSSOLUCOES.COM.BR',
    representante: 'MARIELLEN KARILIA FERNANDES',
    cpf: '031.001.729-73',
    banco: 'ITAU',
    agencia: '35273-4',
    contaCorrente: '3713',
  },
};

export interface QuickCatalogEntry {
  label: string;
  descricao: string;
  unidade: string;
  marca: string;
  valorUnitario: number;
}

export const QUICK_CATALOG_ITEMS: QuickCatalogEntry[] = [
  {
    label: 'Etiqueta Térmica 3,3x2,1cm (Branco)',
    descricao:
      'ROLO DE ETIQUETA PARA IMPRESSORA TÉRMICA, FABRICADA EM MATERIAL COUCHE BRILHO AUTO ADESIVO - TAMANHO 3,3 CM DE LARGURA X 2,1 CM DE ALTURA, ROLO CONTENDO 3 ETIQUETAS POR FILEIRA COM 35 METROS - 4369 ETIQUETAS NA COR BRANCO - COMPATÍVEL COM IMPRESSORA TÉRMICA ARGOX.',
    unidade: 'ROLO',
    marca: 'PRINT PRESS',
    valorUnitario: 18.8,
  },
  {
    label: 'Etiqueta Térmica 3,3x2,1cm (Vermelho)',
    descricao:
      'ROLO DE ETIQUETA PARA IMPRESSORA TÉRMICA, FABRICADA EM MATERIAL COUCHE BRILHO AUTO ADESIVO - TAMANHO 3,3 CM DE LARGURA X 2,1 CM DE ALTURA, ROLO CONTENDO 3 ETIQUETAS POR FILEIRA COM 35 METROS - 4369 ETIQUETAS NA COR VERMELHA - COMPATÍVEL COM IMPRESSORA TÉRMICA ARGOX.',
    unidade: 'ROLO',
    marca: 'PRINT PRESS',
    valorUnitario: 20.68,
  },
  {
    label: 'Pulseira Hospitalar Branca Adulto',
    descricao:
      'PULSEIRAS PARA INTERNAÇÃO HOSPITALAR NA COR BRANCA, COM IDENTIFICAÇÃO DE PACIENTES. CONFECCIONADA EM MATERIAL DE ALTA DURABILIDADE, RESISTENTE A BANHOS E A PRODUTOS QUÍMICOS, SINTÉTICO, ANTIBACTERIANO E ANTIALÉRGICO. COM SISTEMA DE FECHAMENTO INVIOLÁVEL. DIMENSÕES APROXIMADAS DE 2,5 CM DE LARGURA E 27 CM DE COMPRIMENTO.',
    unidade: 'UNIDADE',
    marca: 'PRINT PRESS',
    valorUnitario: 0.9,
  },
  {
    label: 'Pulseira Hospitalar Pediátrica',
    descricao:
      'PULSEIRAS PARA INTERNAÇÃO HOSPITALAR NA COR BRANCA COM IDENTIFICAÇÃO DE PACIENTES PEDIÁTRICO. CONFECCIONADA EM MATERIAL DE ALTA DURABILIDADE, RESISTENTE A BANHOS E A PRODUTOS QUÍMICOS, SINTÉTICO, ANTIBACTERIANO E ANTIALÉRGICO. COM SISTEMA DE FECHAMENTO INVIOLÁVEL. DIMENSÕES APROXIMADAS DE 2,0 CM DE LARGURA E 16 CM DE COMPRIMENTO.',
    unidade: 'UNIDADE',
    marca: 'PRINT PRESS',
    valorUnitario: 0.1,
  },
  {
    label: 'Pulseira Hospitalar Neonatal',
    descricao:
      'PULSEIRAS PARA INTERNAÇÃO HOSPITALAR NA COR BRANCA, COM IDENTIFICAÇÃO DE PACIENTES NEONATAL. CONFECCIONADA EM MATERIAL DE ALTA DURABILIDADE, RESISTENTE A BANHOS E A PRODUTOS QUÍMICOS, SINTÉTICO, ANTIBACTERIANO E ANTIALÉRGICO. COM SISTEMA DE FECHAMENTO INVIOLÁVEL. DIMENSÕES APROXIMADAS DE 1,5 CM DE LARGURA E 14,5 CM DE COMPRIMENTO.',
    unidade: 'UNIDADE',
    marca: 'PRINT PRESS',
    valorUnitario: 0.9,
  },
  {
    label: 'Mecanismo Classificação de Risco',
    descricao:
      'MECANISMO DE CLASSIFICAÇÃO DE RISCO (COR AMARELA / AZUL / VERMELHA / ROXA / ROSA). CONFECCIONADO EM MATERIAL DE ALTA DURABILIDADE, RESISTENTE A BANHOS E A PRODUTOS QUÍMICOS, SINTÉTICO, ANTIBACTERIANO E ANTIALÉRGICO. COM DIMENSÕES COMPATÍVEIS COM AS PULSEIRAS DE IDENTIFICAÇÃO.',
    unidade: 'UNIDADE',
    marca: 'PRINT PRESS',
    valorUnitario: 0.11,
  },
  {
    label: 'Locação Multifuncional Laser A3/A4',
    descricao:
      'LOCAÇÃO / OUTSOURCING DE EQUIPAMENTO MULTIFUNCIONAL LASER MONOCROMÁTICO A3/A4 COM FORNECIMENTO INTEGRAL DE TONER, CILINDRO, PEÇAS E MANUTENÇÃO PREVENTIVA E CORRETIVA (EXCETO PAPEL), COM FRANQUIA MENSAL.',
    unidade: 'MÊS',
    marca: 'PRINT PRESS',
    valorUnitario: 790.0,
  },
];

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
  propostas: PropostaItem[];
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
