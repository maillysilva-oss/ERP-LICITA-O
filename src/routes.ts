import { ModalType, TabId } from './types';

export interface TabRouteMeta {
  id: TabId;
  slug: string;
  path: string;
  label: string;
  aliases: string[];
}

export const TAB_ROUTES: Record<TabId, TabRouteMeta> = {
  home: {
    id: 'home',
    slug: 'pagina-inicial',
    path: '/pagina-inicial',
    label: 'Página Inicial',
    aliases: ['pagina-inicial', 'inicio', 'home'],
  },
  dashboard: {
    id: 'dashboard',
    slug: 'painel',
    path: '/painel',
    label: 'Painel & Tarefas',
    aliases: ['painel', 'painel-tarefas', 'painel-gerencial', 'painel-missoes', 'painel-emissoes', 'missoes', 'dashboard'],
  },
  kanban: {
    id: 'kanban',
    slug: 'quadro-trello',
    path: '/quadro-trello',
    label: 'Quadro Trello',
    aliases: ['quadro-trello', 'trello', 'kanban'],
  },
  agenda: {
    id: 'agenda',
    slug: 'agenda-prazos',
    path: '/agenda-prazos',
    label: 'Agenda & Prazos',
    aliases: ['agenda-prazos', 'agenda', 'prazos'],
  },
  atas: {
    id: 'atas',
    slug: 'atas-arp',
    path: '/atas-arp',
    label: 'Atas (ARP)',
    aliases: ['atas-arp', 'atas', 'arp'],
  },
  empenhos: {
    id: 'empenhos',
    slug: 'empenhos-dispensas',
    path: '/empenhos-dispensas',
    label: 'Empenhos & Dispensas',
    aliases: ['empenhos-dispensas', 'empenhos', 'dispensas'],
  },
  contratos: {
    id: 'contratos',
    slug: 'comodato-aluguel',
    path: '/comodato-aluguel',
    label: 'Comodato & Aluguel',
    aliases: ['comodato-aluguel', 'comodato', 'aluguel', 'contratos'],
  },
  pastas: {
    id: 'pastas',
    slug: 'pastas-editais-ia',
    path: '/pastas-editais-ia',
    label: 'Pastas de Editais & IA',
    aliases: ['pastas-editais-ia', 'pastas-editais', 'editais-ia', 'pastas'],
  },
  anexos: {
    id: 'anexos',
    slug: 'cofre-cnds',
    path: '/cofre-cnds',
    label: 'Cofre & CNDs',
    aliases: ['cofre-cnds', 'cofre', 'cnds', 'anexos'],
  },
  propostas: {
    id: 'propostas',
    slug: 'emissao-proposta',
    path: '/emissao-proposta',
    label: 'Emissão de Proposta',
    aliases: ['emissao-proposta', 'propostas', 'proposta', 'orcamentos'],
  },
};

export const MODAL_ACTION_SLUGS: Record<
  Exclude<ModalType, ''>,
  { tab: TabId; slug: string }
> = {
  missao: { tab: 'dashboard', slug: 'nova-missao' },
  kanban: { tab: 'kanban', slug: 'novo-cartao' },
  'kanban-col': { tab: 'kanban', slug: 'nova-lista' },
  agenda: { tab: 'agenda', slug: 'novo-prazo' },
  ata: { tab: 'atas', slug: 'nova-ata' },
  empenho: { tab: 'empenhos', slug: 'novo-empenho' },
  contrato: { tab: 'contratos', slug: 'novo-contrato' },
  anexo: { tab: 'anexos', slug: 'novo-documento' },
};

export interface ParsedRoute {
  tab: TabId;
  modalType: ModalType;
  editId: number | null;
  detailCardId: number | null;
}

export function parseLocationPath(
  pathname: string,
  defaultWhenRoot: TabId = 'home'
): ParsedRoute {
  const rawSegments = pathname
    .split('/')
    .map((s) => s.trim().toLowerCase())
    .filter(Boolean);

  // Support optional leading "slug/" prefix if accessed directly
  const segments =
    rawSegments[0] === 'slug' ? rawSegments.slice(1) : rawSegments;

  const first = segments[0] || '';
  const second = segments[1] || '';

  let matchedTab: TabId = first ? 'dashboard' : defaultWhenRoot;
  for (const meta of Object.values(TAB_ROUTES)) {
    if (meta.aliases.includes(first)) {
      matchedTab = meta.id;
      break;
    }
  }

  let modalType: ModalType = '';
  let editId: number | null = null;
  let detailCardId: number | null = null;

  if (second) {
    if (matchedTab === 'kanban' && second.startsWith('cartao-')) {
      const id = Number(second.replace('cartao-', ''));
      if (!Number.isNaN(id) && id > 0) {
        detailCardId = id;
      }
    } else if (matchedTab === 'atas' && second.startsWith('editar-')) {
      const id = Number(second.replace('editar-', ''));
      if (!Number.isNaN(id) && id > 0) {
        modalType = 'ata';
        editId = id;
      }
    } else if (matchedTab === 'empenhos' && second.startsWith('editar-')) {
      const id = Number(second.replace('editar-', ''));
      if (!Number.isNaN(id) && id > 0) {
        modalType = 'empenho';
        editId = id;
      }
    } else if (matchedTab === 'kanban' && second.startsWith('editar-')) {
      const id = Number(second.replace('editar-', ''));
      if (!Number.isNaN(id) && id > 0) {
        modalType = 'kanban';
        editId = id;
      }
    } else {
      for (const [mType, cfg] of Object.entries(MODAL_ACTION_SLUGS)) {
        if (cfg.tab === matchedTab && cfg.slug === second) {
          modalType = mType as ModalType;
          break;
        }
      }
    }
  }

  return { tab: matchedTab, modalType, editId, detailCardId };
}

export function buildRoutePath(options: {
  tab: TabId;
  modalType?: ModalType;
  editId?: number | null;
  detailCardId?: number | null;
}): string {
  const basePath = TAB_ROUTES[options.tab].path;

  if (options.detailCardId && options.tab === 'kanban') {
    return `${basePath}/cartao-${options.detailCardId}`;
  }

  if (options.modalType) {
    if (options.editId) {
      return `${basePath}/editar-${options.editId}`;
    }
    const actionCfg = MODAL_ACTION_SLUGS[options.modalType];
    if (actionCfg) {
      return `${TAB_ROUTES[actionCfg.tab].path}/${actionCfg.slug}`;
    }
  }

  return basePath;
}
