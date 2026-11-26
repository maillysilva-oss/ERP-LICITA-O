import { jsPDF } from 'jspdf';
import autoTable from 'jspdf-autotable';
import {
  AlignmentType,
  BorderStyle,
  Document,
  Footer,
  Header,
  ImageRun,
  Packer,
  Paragraph,
  ShadingType,
  Table,
  TableCell,
  TableRow,
  TextRun,
  WidthType,
} from 'docx';
import { PropostaItem, PropostaTipo } from '../types';
import { PRINTPRESS_P_PATHS } from '../components/PrintPressLogo';

const MONTHS_PT = [
  'janeiro',
  'fevereiro',
  'março',
  'abril',
  'maio',
  'junho',
  'julho',
  'agosto',
  'setembro',
  'outubro',
  'novembro',
  'dezembro',
];

const UNIDADES = [
  '',
  'um',
  'dois',
  'três',
  'quatro',
  'cinco',
  'seis',
  'sete',
  'oito',
  'nove',
  'dez',
  'onze',
  'doze',
  'treze',
  'quatorze',
  'quinze',
  'dezesseis',
  'dezessete',
  'dezoito',
  'dezenove',
];

const DEZENAS = [
  '',
  '',
  'vinte',
  'trinta',
  'quarenta',
  'cinquenta',
  'sessenta',
  'setenta',
  'oitenta',
  'noventa',
];

const CENTENAS = [
  '',
  'cento',
  'duzentos',
  'trezentos',
  'quatrocentos',
  'quinhentos',
  'seiscentos',
  'setecentos',
  'oitocentos',
  'novecentos',
];

function groupToWords(n: number): string {
  if (n === 0) return '';
  if (n === 100) return 'cem';
  const c = Math.floor(n / 100);
  const rest = n % 100;
  const parts: string[] = [];
  if (c > 0) parts.push(CENTENAS[c]);
  if (rest > 0) {
    if (rest < 20) {
      parts.push(UNIDADES[rest]);
    } else {
      const d = Math.floor(rest / 10);
      const u = rest % 10;
      parts.push(u > 0 ? `${DEZENAS[d]} e ${UNIDADES[u]}` : DEZENAS[d]);
    }
  }
  return parts.join(' e ');
}

export function integerToWordsPt(num: number): string {
  const n = Math.floor(Math.abs(num));
  if (n === 0) return 'zero';

  const scales: Array<[number, string, string]> = [
    [1_000_000_000, 'bilhão', 'bilhões'],
    [1_000_000, 'milhão', 'milhões'],
    [1_000, 'mil', 'mil'],
    [1, '', ''],
  ];

  const parts: string[] = [];
  let rem = n;

  for (const [divisor, singular, plural] of scales) {
    const qty = Math.floor(rem / divisor);
    if (qty > 0) {
      rem %= divisor;
      if (divisor === 1000 && qty === 1) {
        parts.push('mil');
      } else {
        const w = groupToWords(qty);
        const label = qty === 1 ? singular : plural;
        parts.push(label ? `${w} ${label}` : w);
      }
    }
  }

  if (parts.length === 1) return parts[0];
  const last = parts[parts.length - 1];
  const head = parts.slice(0, -1).join(', ');
  const useConjunction = !last.includes(' e ') || n % 1000 < 100;
  return useConjunction ? `${head} e ${last}` : `${head}, ${last}`;
}

export function valorPorExtenso(valor: number): string {
  const rounded = Math.round(Math.max(0, valor) * 100);
  const reais = Math.floor(rounded / 100);
  const centavos = rounded % 100;

  const chunks: string[] = [];
  if (reais > 0) {
    chunks.push(
      `${integerToWordsPt(reais)} ${reais === 1 ? 'real' : 'reais'}`
    );
  }
  if (centavos > 0) {
    chunks.push(
      `${integerToWordsPt(centavos)} ${centavos === 1 ? 'centavo' : 'centavos'}`
    );
  }
  if (chunks.length === 0) return 'zero reais';
  return chunks.join(' e ');
}

export function formatDatePtLong(isoDate?: string): string {
  const base = isoDate && /^\d{4}-\d{2}-\d{2}$/.test(isoDate)
    ? new Date(`${isoDate}T12:00:00`)
    : new Date();
  const day = String(base.getDate()).padStart(2, '0');
  const month = MONTHS_PT[base.getMonth()] || 'janeiro';
  const year = base.getFullYear();
  return `${day} de ${month} de ${year}`;
}

export function formatCurrencyBRL(v: number): string {
  return Number(v || 0).toLocaleString('pt-BR', {
    style: 'currency',
    currency: 'BRL',
  });
}

export function formatQtyDisplay(q: number): string {
  const n = Number(q || 0);
  if (Number.isInteger(n)) {
    return n.toLocaleString('pt-BR');
  }
  return n.toLocaleString('pt-BR', {
    minimumFractionDigits: 0,
    maximumFractionDigits: 3,
  });
}

export function getTipoDocumentLabel(tipo: PropostaTipo): string {
  switch (tipo) {
    case 'orcamento':
      return 'ORÇAMENTO COMERCIAL';
    case 'carona':
      return 'PROPOSTA PARA ADESÃO À ATA DE REGISTRO DE PREÇOS (CARONA)';
    case 'dispensa':
      return 'PROPOSTA DE PREÇOS — DISPENSA DE LICITAÇÃO';
    case 'proposta_pregao':
    default:
      return 'PROPOSTA DE PREÇOS';
  }
}

async function renderPrintPressLogo(): Promise<{
  dataUrl: string;
  bytes: Uint8Array;
}> {
  const width = 964;
  const height = 332;
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');

  if (ctx) {
    ctx.clearRect(0, 0, width, height);

    // Exact vectorized PrintPress "P" folded-ribbon emblem (from PRINTPRESS_P_PATHS)
    ctx.save();
    ctx.translate(-52, -22);
    ctx.scale(2.68, 2.68);

    const mainGrad = ctx.createLinearGradient(34, 14, 98, 86);
    mainGrad.addColorStop(0, '#F99D2B');
    mainGrad.addColorStop(0.55, '#F47A20');
    mainGrad.addColorStop(1, '#EB6519');
    ctx.fillStyle = mainGrad;
    ctx.fill(new Path2D(PRINTPRESS_P_PATHS.main));

    const foldGrad = ctx.createLinearGradient(26, 62, 54, 92);
    foldGrad.addColorStop(0, 'rgba(238, 112, 28, 0.55)');
    foldGrad.addColorStop(1, 'rgba(223, 87, 20, 0.55)');
    ctx.fillStyle = foldGrad;
    ctx.fill(new Path2D(PRINTPRESS_P_PATHS.fold));

    const ribbonGrad = ctx.createLinearGradient(26, 72, 63, 126);
    ribbonGrad.addColorStop(0, '#F7941D');
    ribbonGrad.addColorStop(0.5, '#F2751E');
    ribbonGrad.addColorStop(1, '#EB6519');
    ctx.fillStyle = ribbonGrad;
    ctx.fill(new Path2D(PRINTPRESS_P_PATHS.ribbon));

    ctx.strokeStyle = 'rgba(251, 176, 64, 0.8)';
    ctx.lineWidth = 1.2;
    ctx.lineCap = 'round';
    ctx.stroke(new Path2D(PRINTPRESS_P_PATHS.highlight));
    ctx.restore();

    // Wordmark "PrintPress"
    const startX = 286;
    let fontSize = 120;
    ctx.font = `italic 800 ${fontSize}px "Plus Jakarta Sans", "Segoe UI", Arial, Helvetica, sans-serif`;
    let wordWidth = ctx.measureText('PrintPress').width;
    const maxWordWidth = width - startX - 16;
    if (wordWidth > maxWordWidth) {
      fontSize = Math.floor(fontSize * (maxWordWidth / wordWidth));
      ctx.font = `italic 800 ${fontSize}px "Plus Jakarta Sans", "Segoe UI", Arial, Helvetica, sans-serif`;
      wordWidth = ctx.measureText('PrintPress').width;
    }

    ctx.fillStyle = '#111111';
    ctx.textBaseline = 'alphabetic';
    ctx.textAlign = 'left';
    ctx.fillText('PrintPress', startX, 224);

    // Subtitle "SOLUÇÕES" right-aligned below "Press"
    ctx.fillStyle = '#F47A20';
    ctx.font =
      'italic 600 38px "Plus Jakarta Sans", "Segoe UI", Arial, Helvetica, sans-serif';
    ctx.textAlign = 'right';
    ctx.fillText('S O L U Ç Õ E S', startX + wordWidth - 4, 280);
  }

  const dataUrl = canvas.toDataURL('image/png');
  const base64 = dataUrl.split(',')[1] || '';
  const binary = atob(base64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return { dataUrl, bytes };
}

function buildSafeFilename(proposta: PropostaItem, ext: 'pdf' | 'docx'): string {
  const kind = proposta.tipo === 'orcamento' ? 'ORCAMENTO' : 'PROPOSTA';
  const target = (proposta.destinatario.nome || 'CLIENTE')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-zA-Z0-9]+/g, '_')
    .replace(/^_+|_+$/g, '')
    .slice(0, 40);
  return `${kind}_${target || 'PRINTPRESS'}_${proposta.dataEmissao || '2026'}.${ext}`;
}

export async function exportProposalPdf(proposta: PropostaItem): Promise<void> {
  const doc = new jsPDF({
    orientation: 'portrait',
    unit: 'mm',
    format: 'a4',
  });

  const { dataUrl: logoUrl } = await renderPrintPressLogo();
  const pageWidth = doc.internal.pageSize.getWidth();
  const pageHeight = doc.internal.pageSize.getHeight();
  const marginX = 14;
  const contentW = pageWidth - marginX * 2;

  const drawHeaderAndFooter = (pageNum: number, totalPages: number) => {
    doc.setPage(pageNum);
    // Centered Header Logo (exact 241:83 aspect ratio -> 48mm x 16.5mm)
    doc.addImage(logoUrl, 'PNG', (pageWidth - 48) / 2, 6, 48, 16.53);

    // Exact 3-column PrintPress Footer
    const footY = pageHeight - 17;
    doc.setDrawColor(235, 235, 235);
    doc.setLineWidth(0.2);
    doc.line(marginX, footY - 2, pageWidth - marginX, footY - 2);

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(7.2);
    doc.setTextColor(217, 119, 6);
    doc.text('44 99141-3402', marginX, footY + 1.5);
    doc.text('44 3029-3007', marginX, footY + 4.8);
    doc.text('/printpresssolucoes', marginX, footY + 8.1);
    doc.text('printpresssolucoes.com.br', marginX, footY + 11.4);

    doc.setFont('helvetica', 'normal');
    doc.setTextColor(82, 82, 91);
    doc.text('Rua Raimundo Corrêa, 234', 82, footY + 1.5);
    doc.text('Zona 06', 82, footY + 4.8);
    doc.text('CEP: 87015-400 - Maringá-PR', 82, footY + 8.1);

    doc.text('Rua Itaipu, 103 - Salas 01 e 02', 142, footY + 1.5);
    doc.text('Mirandópolis', 142, footY + 4.8);
    doc.text('CEP: 04052-010 - São Paulo-SP', 142, footY + 8.1);

    doc.setFontSize(6.5);
    doc.setTextColor(140, 140, 150);
    doc.text(
      `Pág. ${pageNum}/${totalPages}`,
      pageWidth - marginX,
      footY + 11.4,
      { align: 'right' }
    );
  };

  let y = 27;

  // Document type / reference strip (only if reference present or non-default)
  const docLabel = getTipoDocumentLabel(proposta.tipo);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(10);
  doc.setTextColor(24, 24, 27);
  doc.text(
    proposta.referencia
      ? `${docLabel} — ${proposta.referencia}`
      : docLabel,
    marginX,
    y
  );
  y += 6;

  // Destinatário Block
  const dest = proposta.destinatario;
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(9.5);
  doc.setTextColor(17, 24, 39);
  doc.text(`À ${(dest.nome || 'ÓRGÃO / DESTINATÁRIO').toUpperCase()}`, marginX, y);
  y += 4.6;

  const drawLabelValue = (
    label: string,
    val: string,
    xPos: number,
    yPos: number
  ) => {
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(8.5);
    doc.text(label, xPos, yPos);
    const lw = doc.getTextWidth(label + ' ');
    doc.setFont('helvetica', 'normal');
    doc.text(val || '-', xPos + lw, yPos);
  };

  drawLabelValue('CNPJ:', dest.cnpj || '-', marginX, y);
  drawLabelValue('Insc. Estadual:', dest.ie || 'ISENTO', marginX + 82, y);
  y += 4.3;

  if (dest.endereco) {
    drawLabelValue('Endereço:', dest.endereco, marginX, y);
    y += 4.3;
  }
  if (dest.bairro || dest.municipio) {
    drawLabelValue('Bairro:', dest.bairro || '-', marginX, y);
    drawLabelValue('Município:', dest.municipio || '-', marginX + 82, y);
    y += 4.3;
  }
  if (dest.cep || dest.telefone) {
    drawLabelValue('CEP:', dest.cep || '-', marginX, y);
    drawLabelValue('Telefone:', dest.telefone || '-', marginX + 82, y);
    y += 4.3;
  }
  if (dest.email || dest.contato) {
    drawLabelValue('E-mail:', dest.email || '-', marginX, y);
    drawLabelValue('Contato:', dest.contato || '-', marginX + 82, y);
    y += 5;
  }

  y += 2;

  // Proponente Bordered Table (exact replica of user's PDFs)
  const prop = proposta.proponente;
  autoTable(doc, {
    startY: y,
    margin: { left: marginX, right: marginX, top: 27, bottom: 24 },
    theme: 'grid',
    styles: {
      font: 'helvetica',
      fontSize: 8.2,
      textColor: [17, 24, 39],
      lineColor: [60, 60, 65],
      lineWidth: 0.25,
      cellPadding: { top: 1.8, right: 2.5, bottom: 1.8, left: 2.5 },
      valign: 'middle',
    },
    body: [
      [
        {
          content: `RAZÃO SOCIAL: ${prop.razaoSocial}`,
          colSpan: 2,
          styles: { fontStyle: 'bold', halign: 'center' },
        },
      ],
      [
        { content: `CNPJ: ${prop.cnpj}`, styles: { halign: 'center', fontStyle: 'bold' } },
        { content: `I.E: ${prop.ie}`, styles: { halign: 'center' } },
      ],
      [
        {
          content: `ENDEREÇO: ${prop.endereco}\nCEP: ${prop.cep}`,
          colSpan: 2,
          styles: { halign: 'center' },
        },
      ],
      [
        {
          content: `TELEFONE: ${prop.telefone}`,
          styles: { halign: 'center' },
        },
        {
          content: `EMPENHO\nE-MAIL: ${prop.email}`,
          styles: { halign: 'center' },
        },
      ],
      [
        {
          content: `REPRESENTANTE LEGAL: ${prop.representante}`,
          styles: { halign: 'center' },
        },
        {
          content: `CPF: ${prop.cpf}`,
          styles: { halign: 'center' },
        },
      ],
      [
        {
          content: 'DADOS BANCÁRIOS',
          colSpan: 2,
          styles: { fontStyle: 'bold', halign: 'center', fillColor: [248, 248, 250] },
        },
      ],
      [
        {
          content: `CONTA CORRENTE: ${prop.banco}`,
          colSpan: 2,
          styles: { halign: 'center' },
        },
      ],
      [
        {
          content: `CONTA CORRENTE: ${prop.contaCorrente}`,
          styles: { halign: 'center' },
        },
        {
          content: `AGÊNCIA: ${prop.agencia}`,
          styles: { halign: 'center' },
        },
      ],
    ],
  });

  y = ((doc as unknown as { lastAutoTable?: { finalY?: number } }).lastAutoTable?.finalY ?? y + 48) + 6;

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9.5);
  doc.setTextColor(17, 24, 39);
  doc.text('Apresentamos nossa proposta:', marginX + 8, y);
  y += 3.5;

  // Items Table
  const totalGeral = proposta.itens.reduce(
    (sum, item) => sum + Number(item.quantidade || 0) * Number(item.valorUnitario || 0),
    0
  );

  const tableRows = proposta.itens.map((item, idx) => {
    const subtotal = Number(item.quantidade || 0) * Number(item.valorUnitario || 0);
    return [
      String(idx + 1),
      item.descricao || '-',
      item.unidade || 'UNIDADE',
      formatQtyDisplay(item.quantidade),
      item.marca || '-',
      formatCurrencyBRL(item.valorUnitario),
      formatCurrencyBRL(subtotal),
    ];
  });

  autoTable(doc, {
    startY: y,
    margin: { left: marginX, right: marginX, top: 27, bottom: 24 },
    theme: 'grid',
    headStyles: {
      fillColor: [244, 244, 245],
      textColor: [17, 24, 39],
      fontStyle: 'bold',
      fontSize: 7.8,
      halign: 'center',
      lineColor: [60, 60, 65],
      lineWidth: 0.25,
    },
    styles: {
      font: 'helvetica',
      fontSize: 7.8,
      textColor: [17, 24, 39],
      lineColor: [60, 60, 65],
      lineWidth: 0.25,
      cellPadding: 2,
      valign: 'middle',
      overflow: 'linebreak',
    },
    columnStyles: {
      0: { cellWidth: 10, halign: 'center' },
      1: { cellWidth: 74, halign: 'left' },
      2: { cellWidth: 18, halign: 'center' },
      3: { cellWidth: 20, halign: 'center' },
      4: { cellWidth: 22, halign: 'center' },
      5: { cellWidth: 19, halign: 'right', fontStyle: 'bold' },
      6: { cellWidth: 19, halign: 'right', fontStyle: 'bold' },
    },
    head: [
      [
        'ITEM',
        'DESCRIÇÃO',
        'UNID.',
        'QUANT.',
        'MARCA',
        'UNIT',
        'TOTAL',
      ],
    ],
    body: [
      ...tableRows,
      [
        {
          content: `VALOR TOTAL GLOBAL (${valorPorExtenso(totalGeral).toUpperCase()})`,
          colSpan: 5,
          styles: { fontStyle: 'bold', fillColor: [250, 250, 252], halign: 'right' },
        },
        {
          content: formatCurrencyBRL(totalGeral),
          colSpan: 2,
          styles: { fontStyle: 'bold', fillColor: [255, 247, 237], halign: 'right', fontSize: 8.5 },
        },
      ],
    ],
  });

  y = ((doc as unknown as { lastAutoTable?: { finalY?: number } }).lastAutoTable?.finalY ?? y + 30) + 7;

  const ensureSpace = (neededMm: number) => {
    if (y + neededMm > pageHeight - 24) {
      doc.addPage();
      y = 26;
    }
  };

  // Commercial Conditions
  const valDays = Math.max(1, Math.floor(proposta.validadeDias || 60));
  ensureSpace(22);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(8.8);
  doc.text('Validade da Proposta:', marginX, y);
  const vw = doc.getTextWidth('Validade da Proposta: ');
  doc.setFont('helvetica', 'normal');
  doc.text(`${valDays} (${integerToWordsPt(valDays)}) dias`, marginX + vw, y);
  y += 4.8;

  if (proposta.prazoEntrega.trim()) {
    ensureSpace(8);
    drawLabelValue('Prazo de Entrega / Execução:', proposta.prazoEntrega.trim(), marginX, y);
    y += 4.8;
  }
  if (proposta.condicaoPagamento.trim()) {
    ensureSpace(8);
    drawLabelValue('Condição de Pagamento:', proposta.condicaoPagamento.trim(), marginX, y);
    y += 4.8;
  }
  if (proposta.garantia.trim()) {
    ensureSpace(8);
    drawLabelValue('Garantia / Assistência:', proposta.garantia.trim(), marginX, y);
    y += 4.8;
  }
  if (proposta.observacoes.trim()) {
    ensureSpace(12);
    const obsLines = doc.splitTextToSize(
      `Observações: ${proposta.observacoes.trim()}`,
      contentW
    ) as string[];
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8.3);
    doc.text(obsLines, marginX, y);
    y += obsLines.length * 4 + 2;
  }

  if (proposta.incluirDeclaracoes) {
    ensureSpace(26);
    y += 2;
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(8.5);
    doc.text('DECLARAÇÕES:', marginX, y);
    y += 4.2;
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8);
    const declText =
      'Declaramos que nos preços propostos estão incluídos todos os custos diretos e indiretos, tributos, encargos sociais e trabalhistas, fretes, seguros e demais despesas necessárias ao fiel cumprimento do objeto, bem como que temos pleno conhecimento e concordamos com todas as condições do edital/termo de referência e da Lei nº 14.133/2021.';
    const declLines = doc.splitTextToSize(declText, contentW) as string[];
    doc.text(declLines, marginX, y);
    y += declLines.length * 3.8 + 4;
  }

  // City / Date + Signature block
  ensureSpace(36);
  y += 4;
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9.5);
  doc.text(
    `Maringá-PR, ${formatDatePtLong(proposta.dataEmissao)}.`,
    pageWidth - marginX,
    y,
    { align: 'right' }
  );

  y += 18;
  doc.setDrawColor(60, 60, 65);
  doc.setLineWidth(0.3);
  doc.line(marginX + 26, y, pageWidth - marginX - 26, y);
  y += 4.5;

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(8.8);
  doc.text(prop.razaoSocial, pageWidth / 2, y, { align: 'center' });
  y += 4.3;
  doc.text(`CNPJ: ${prop.cnpj}`, pageWidth / 2, y, { align: 'center' });
  y += 4.3;
  doc.text(prop.representante, pageWidth / 2, y, { align: 'center' });
  y += 4.3;
  doc.text(`CPF Nº ${prop.cpf}`, pageWidth / 2, y, { align: 'center' });

  const totalPages = doc.getNumberOfPages();
  for (let p = 1; p <= totalPages; p++) {
    drawHeaderAndFooter(p, totalPages);
  }

  doc.save(buildSafeFilename(proposta, 'pdf'));
}

export async function exportProposalDocx(proposta: PropostaItem): Promise<void> {
  const { bytes: logoBytes } = await renderPrintPressLogo();
  const dest = proposta.destinatario;
  const prop = proposta.proponente;

  const thinBorder = {
    style: BorderStyle.SINGLE,
    size: 6,
    color: '3F3F46',
  };
  const cellBorders = {
    top: thinBorder,
    bottom: thinBorder,
    left: thinBorder,
    right: thinBorder,
  };
  const noBorder = {
    style: BorderStyle.NONE,
    size: 0,
    color: 'FFFFFF',
  };
  const noBorders = {
    top: noBorder,
    bottom: noBorder,
    left: noBorder,
    right: noBorder,
  };

  const makeInfoLine = (label: string, val: string, secondLabel?: string, secondVal?: string) => {
    const runs: TextRun[] = [
      new TextRun({ text: `${label} `, bold: true, size: 19, font: 'Calibri' }),
      new TextRun({ text: val || '-', size: 19, font: 'Calibri' }),
    ];
    if (secondLabel) {
      runs.push(
        new TextRun({ text: `     ${secondLabel} `, bold: true, size: 19, font: 'Calibri' }),
        new TextRun({ text: secondVal || '-', size: 19, font: 'Calibri' })
      );
    }
    return new Paragraph({
      spacing: { after: 50 },
      children: runs,
    });
  };

  const makeCompanyCell = (
    text: string,
    options: {
      colSpan?: number;
      bold?: boolean;
      shaded?: boolean;
    } = {}
  ) =>
    new TableCell({
      columnSpan: options.colSpan,
      borders: cellBorders,
      shading: options.shaded
        ? { type: ShadingType.CLEAR, fill: 'F4F4F5' }
        : undefined,
      margins: { top: 70, bottom: 70, left: 100, right: 100 },
      children: text.split('\n').map(
        (line) =>
          new Paragraph({
            alignment: AlignmentType.CENTER,
            spacing: { after: 20 },
            children: [
              new TextRun({
                text: line,
                bold: options.bold,
                size: 18,
                font: 'Calibri',
              }),
            ],
          })
      ),
    });

  const companyTable = new Table({
    width: { size: 100, type: WidthType.PERCENTAGE },
    rows: [
      new TableRow({
        children: [
          makeCompanyCell(`RAZÃO SOCIAL: ${prop.razaoSocial}`, {
            colSpan: 2,
            bold: true,
          }),
        ],
      }),
      new TableRow({
        children: [
          makeCompanyCell(`CNPJ: ${prop.cnpj}`, { bold: true }),
          makeCompanyCell(`I.E: ${prop.ie}`),
        ],
      }),
      new TableRow({
        children: [
          makeCompanyCell(`ENDEREÇO: ${prop.endereco}\nCEP: ${prop.cep}`, {
            colSpan: 2,
          }),
        ],
      }),
      new TableRow({
        children: [
          makeCompanyCell(`TELEFONE: ${prop.telefone}`),
          makeCompanyCell(`EMPENHO\nE-MAIL: ${prop.email}`),
        ],
      }),
      new TableRow({
        children: [
          makeCompanyCell(`REPRESENTANTE LEGAL: ${prop.representante}`),
          makeCompanyCell(`CPF: ${prop.cpf}`),
        ],
      }),
      new TableRow({
        children: [
          makeCompanyCell('DADOS BANCÁRIOS', {
            colSpan: 2,
            bold: true,
            shaded: true,
          }),
        ],
      }),
      new TableRow({
        children: [
          makeCompanyCell(`CONTA CORRENTE: ${prop.banco}`, { colSpan: 2 }),
        ],
      }),
      new TableRow({
        children: [
          makeCompanyCell(`CONTA CORRENTE: ${prop.contaCorrente}`),
          makeCompanyCell(`AGÊNCIA: ${prop.agencia}`),
        ],
      }),
    ],
  });

  const totalGeral = proposta.itens.reduce(
    (sum, item) => sum + Number(item.quantidade || 0) * Number(item.valorUnitario || 0),
    0
  );

  const itemHeaderCell = (text: string, widthPct: number) =>
    new TableCell({
      width: { size: widthPct, type: WidthType.PERCENTAGE },
      borders: cellBorders,
      shading: { type: ShadingType.CLEAR, fill: 'F4F4F5' },
      margins: { top: 80, bottom: 80, left: 70, right: 70 },
      children: [
        new Paragraph({
          alignment: AlignmentType.CENTER,
          children: [
            new TextRun({ text, bold: true, size: 17, font: 'Calibri' }),
          ],
        }),
      ],
    });

  const itemBodyCell = (
    text: string,
    widthPct: number,
    align: (typeof AlignmentType)[keyof typeof AlignmentType] = AlignmentType.CENTER,
    bold = false
  ) =>
    new TableCell({
      width: { size: widthPct, type: WidthType.PERCENTAGE },
      borders: cellBorders,
      margins: { top: 80, bottom: 80, left: 70, right: 70 },
      children: [
        new Paragraph({
          alignment: align,
          children: [
            new TextRun({ text, bold, size: 17, font: 'Calibri' }),
          ],
        }),
      ],
    });

  const itemRows = proposta.itens.map((item, idx) => {
    const subtotal = Number(item.quantidade || 0) * Number(item.valorUnitario || 0);
    return new TableRow({
      children: [
        itemBodyCell(String(idx + 1), 6, AlignmentType.CENTER),
        itemBodyCell(item.descricao || '-', 39, AlignmentType.LEFT),
        itemBodyCell(item.unidade || 'UNIDADE', 10, AlignmentType.CENTER),
        itemBodyCell(formatQtyDisplay(item.quantidade), 11, AlignmentType.CENTER),
        itemBodyCell(item.marca || '-', 12, AlignmentType.CENTER),
        itemBodyCell(formatCurrencyBRL(item.valorUnitario), 11, AlignmentType.RIGHT, true),
        itemBodyCell(formatCurrencyBRL(subtotal), 11, AlignmentType.RIGHT, true),
      ],
    });
  });

  const itemsTable = new Table({
    width: { size: 100, type: WidthType.PERCENTAGE },
    rows: [
      new TableRow({
        tableHeader: true,
        children: [
          itemHeaderCell('ITEM', 6),
          itemHeaderCell('DESCRIÇÃO', 39),
          itemHeaderCell('UNID.', 10),
          itemHeaderCell('QUANT.', 11),
          itemHeaderCell('MARCA', 12),
          itemHeaderCell('UNIT', 11),
          itemHeaderCell('TOTAL', 11),
        ],
      }),
      ...itemRows,
      new TableRow({
        children: [
          new TableCell({
            columnSpan: 5,
            borders: cellBorders,
            shading: { type: ShadingType.CLEAR, fill: 'FAFAFA' },
            margins: { top: 80, bottom: 80, left: 90, right: 90 },
            children: [
              new Paragraph({
                alignment: AlignmentType.RIGHT,
                children: [
                  new TextRun({
                    text: `VALOR TOTAL GLOBAL (${valorPorExtenso(totalGeral).toUpperCase()})`,
                    bold: true,
                    size: 17,
                    font: 'Calibri',
                  }),
                ],
              }),
            ],
          }),
          new TableCell({
            columnSpan: 2,
            borders: cellBorders,
            shading: { type: ShadingType.CLEAR, fill: 'FFF7ED' },
            margins: { top: 80, bottom: 80, left: 90, right: 90 },
            children: [
              new Paragraph({
                alignment: AlignmentType.RIGHT,
                children: [
                  new TextRun({
                    text: formatCurrencyBRL(totalGeral),
                    bold: true,
                    size: 19,
                    font: 'Calibri',
                  }),
                ],
              }),
            ],
          }),
        ],
      }),
    ],
  });

  const footerTable = new Table({
    width: { size: 100, type: WidthType.PERCENTAGE },
    rows: [
      new TableRow({
        children: [
          new TableCell({
            borders: noBorders,
            children: [
              new Paragraph({
                children: [new TextRun({ text: '44 99141-3402', color: 'D97706', bold: true, size: 15, font: 'Calibri' })],
              }),
              new Paragraph({
                children: [new TextRun({ text: '44 3029-3007', color: 'D97706', bold: true, size: 15, font: 'Calibri' })],
              }),
              new Paragraph({
                children: [new TextRun({ text: '/printpresssolucoes', color: 'D97706', bold: true, size: 15, font: 'Calibri' })],
              }),
              new Paragraph({
                children: [new TextRun({ text: 'printpresssolucoes.com.br', color: 'D97706', bold: true, size: 15, font: 'Calibri' })],
              }),
            ],
          }),
          new TableCell({
            borders: noBorders,
            children: [
              new Paragraph({
                children: [new TextRun({ text: 'Rua Raimundo Corrêa, 234', color: '52525B', size: 15, font: 'Calibri' })],
              }),
              new Paragraph({
                children: [new TextRun({ text: 'Zona 06', color: '52525B', size: 15, font: 'Calibri' })],
              }),
              new Paragraph({
                children: [new TextRun({ text: 'CEP: 87015-400 - Maringá-PR', color: '52525B', size: 15, font: 'Calibri' })],
              }),
            ],
          }),
          new TableCell({
            borders: noBorders,
            children: [
              new Paragraph({
                children: [new TextRun({ text: 'Rua Itaipu, 103 - Salas 01 e 02', color: '52525B', size: 15, font: 'Calibri' })],
              }),
              new Paragraph({
                children: [new TextRun({ text: 'Mirandópolis', color: '52525B', size: 15, font: 'Calibri' })],
              }),
              new Paragraph({
                children: [new TextRun({ text: 'CEP: 04052-010 - São Paulo-SP', color: '52525B', size: 15, font: 'Calibri' })],
              }),
            ],
          }),
        ],
      }),
    ],
  });

  const valDays = Math.max(1, Math.floor(proposta.validadeDias || 60));
  const docTitle = getTipoDocumentLabel(proposta.tipo);

  const bodyChildren: Array<Paragraph | Table> = [
    new Paragraph({
      spacing: { after: 120 },
      children: [
        new TextRun({
          text: proposta.referencia ? `${docTitle} — ${proposta.referencia}` : docTitle,
          bold: true,
          size: 22,
          font: 'Calibri',
        }),
      ],
    }),
    new Paragraph({
      spacing: { after: 60 },
      children: [
        new TextRun({
          text: `À ${(dest.nome || 'ÓRGÃO / DESTINATÁRIO').toUpperCase()}`,
          bold: true,
          size: 20,
          font: 'Calibri',
        }),
      ],
    }),
    makeInfoLine('CNPJ:', dest.cnpj, 'Insc. Estadual:', dest.ie || 'ISENTO'),
    ...(dest.endereco ? [makeInfoLine('Endereço:', dest.endereco)] : []),
    ...(dest.bairro || dest.municipio
      ? [makeInfoLine('Bairro:', dest.bairro, 'Município:', dest.municipio)]
      : []),
    ...(dest.cep || dest.telefone
      ? [makeInfoLine('CEP:', dest.cep, 'Telefone:', dest.telefone)]
      : []),
    ...(dest.email || dest.contato
      ? [makeInfoLine('E-mail:', dest.email, 'Contato:', dest.contato)]
      : []),
    new Paragraph({ spacing: { after: 120 }, children: [] }),
    companyTable,
    new Paragraph({
      spacing: { before: 180, after: 100 },
      children: [
        new TextRun({
          text: '     Apresentamos nossa proposta:',
          size: 20,
          font: 'Calibri',
        }),
      ],
    }),
    itemsTable,
    new Paragraph({
      spacing: { before: 180, after: 80 },
      children: [
        new TextRun({ text: 'Validade da Proposta: ', bold: true, size: 19, font: 'Calibri' }),
        new TextRun({
          text: `${valDays} (${integerToWordsPt(valDays)}) dias`,
          size: 19,
          font: 'Calibri',
        }),
      ],
    }),
  ];

  if (proposta.prazoEntrega.trim()) {
    bodyChildren.push(
      makeInfoLine('Prazo de Entrega / Execução:', proposta.prazoEntrega.trim())
    );
  }
  if (proposta.condicaoPagamento.trim()) {
    bodyChildren.push(
      makeInfoLine('Condição de Pagamento:', proposta.condicaoPagamento.trim())
    );
  }
  if (proposta.garantia.trim()) {
    bodyChildren.push(
      makeInfoLine('Garantia / Assistência:', proposta.garantia.trim())
    );
  }
  if (proposta.observacoes.trim()) {
    bodyChildren.push(
      makeInfoLine('Observações:', proposta.observacoes.trim())
    );
  }

  if (proposta.incluirDeclaracoes) {
    bodyChildren.push(
      new Paragraph({
        spacing: { before: 120, after: 40 },
        children: [
          new TextRun({ text: 'DECLARAÇÕES:', bold: true, size: 18, font: 'Calibri' }),
        ],
      }),
      new Paragraph({
        spacing: { after: 120 },
        children: [
          new TextRun({
            text: 'Declaramos que nos preços propostos estão incluídos todos os custos diretos e indiretos, tributos, encargos sociais e trabalhistas, fretes, seguros e demais despesas necessárias ao fiel cumprimento do objeto, bem como que temos pleno conhecimento e concordamos com todas as condições do edital/termo de referência e da Lei nº 14.133/2021.',
            size: 18,
            font: 'Calibri',
          }),
        ],
      })
    );
  }

  bodyChildren.push(
    new Paragraph({
      alignment: AlignmentType.RIGHT,
      spacing: { before: 220, after: 420 },
      children: [
        new TextRun({
          text: `Maringá-PR, ${formatDatePtLong(proposta.dataEmissao)}.`,
          size: 20,
          font: 'Calibri',
        }),
      ],
    }),
    new Paragraph({
      alignment: AlignmentType.CENTER,
      spacing: { after: 60 },
      children: [
        new TextRun({
          text: '_____________________________________________________________________',
          size: 18,
          font: 'Calibri',
        }),
      ],
    }),
    new Paragraph({
      alignment: AlignmentType.CENTER,
      spacing: { after: 40 },
      children: [new TextRun({ text: prop.razaoSocial, bold: true, size: 19, font: 'Calibri' })],
    }),
    new Paragraph({
      alignment: AlignmentType.CENTER,
      spacing: { after: 40 },
      children: [new TextRun({ text: `CNPJ: ${prop.cnpj}`, bold: true, size: 19, font: 'Calibri' })],
    }),
    new Paragraph({
      alignment: AlignmentType.CENTER,
      spacing: { after: 40 },
      children: [new TextRun({ text: prop.representante, bold: true, size: 19, font: 'Calibri' })],
    }),
    new Paragraph({
      alignment: AlignmentType.CENTER,
      children: [new TextRun({ text: `CPF Nº ${prop.cpf}`, bold: true, size: 19, font: 'Calibri' })],
    })
  );

  const wordDoc = new Document({
    sections: [
      {
        properties: {
          page: {
            margin: {
              top: 1100,
              bottom: 1100,
              left: 900,
              right: 900,
            },
          },
        },
        headers: {
          default: new Header({
            children: [
              new Paragraph({
                alignment: AlignmentType.CENTER,
                children: [
                  new ImageRun({
                    type: 'png',
                    data: logoBytes,
                    transformation: { width: 168, height: 58 },
                  }),
                ],
              }),
            ],
          }),
        },
        footers: {
          default: new Footer({
            children: [footerTable],
          }),
        },
        children: bodyChildren,
      },
    ],
  });

  const blob = await Packer.toBlob(wordDoc);
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = buildSafeFilename(proposta, 'docx');
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
