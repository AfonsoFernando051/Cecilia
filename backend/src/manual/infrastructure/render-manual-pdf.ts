import { createRequire } from 'node:module';
import { interfaceMessages, type ManualChapter, type ManualTopic } from '@missa/i18n';
import PDFDocument from 'pdfkit';

const { common, manual: labels, locale } = interfaceMessages;

const MARGIN = 56;
const FOOTER_SPACE = 44;
const CHAPTER_GAP = 18;
/** O espaço para o título, a introdução e o começo da primeira tarefa ficarem juntos. */
const CHAPTER_OPENING = 190;
const STEP_INDENT = 20;
const TIP_PADDING = 12;
const GREEN = '#243B32';
const GOLD = '#865816';
const INK = '#252D29';
const MUTED = '#4C5B52';
const PAPER = '#F4F6F2';
const RULE = '#CFD8D0';

const resolve = createRequire(import.meta.url).resolve;
const REGULAR = resolve('@expo-google-fonts/inter/400Regular/Inter_400Regular.ttf');
const BOLD = resolve('@expo-google-fonts/inter/700Bold/Inter_700Bold.ttf');

type Pdf = InstanceType<typeof PDFDocument>;

export interface ManualDocument {
  readonly title: string;
  readonly intro: string;
  readonly chapters: readonly ManualChapter[];
}

/** O manual em A4: capa com o sumário e os capítulos em sequência, com links e marcadores. */
export function renderManualPdf(manual: ManualDocument): Promise<Buffer> {
  return new Promise((resolve, reject) => {
    const pdf = new PDFDocument({
      size: 'A4',
      margins: { top: MARGIN, left: MARGIN, right: MARGIN, bottom: MARGIN + FOOTER_SPACE },
      lang: locale,
      displayTitle: true,
      bufferPages: true,
      info: { Title: manual.title, Author: common.appName },
    });
    pdf.registerFont('Regular', REGULAR);
    pdf.registerFont('Bold', BOLD);
    const chunks: Buffer[] = [];
    pdf.on('data', (chunk: Buffer) => chunks.push(chunk));
    pdf.on('error', reject);
    pdf.on('end', () => resolve(Buffer.concat(chunks)));

    drawCover(pdf, manual);
    pdf.addPage();
    for (const [index, chapter] of manual.chapters.entries()) {
      drawChapter(pdf, chapter, index + 1);
    }
    drawFooters(pdf, manual.title);
    pdf.end();
  });
}

const contentWidth = (pdf: Pdf) => pdf.page.width - 2 * MARGIN;

function drawCover(pdf: Pdf, { title, intro, chapters }: ManualDocument) {
  pdf.rect(0, 0, pdf.page.width, 7).fill(GREEN);
  pdf.font('Bold').fontSize(30).fillColor(GREEN).text(title, MARGIN, 92);
  pdf.moveDown(0.4);
  pdf.font('Regular').fontSize(12.5).fillColor(INK).text(intro, { lineGap: 4 });
  pdf.moveDown(2);
  pdf.font('Bold').fontSize(14).fillColor(GREEN).text(labels.contents);
  pdf.moveDown(0.6);
  for (const [index, chapter] of chapters.entries()) {
    const y = pdf.y;
    pdf
      .font('Bold')
      .fontSize(12)
      .fillColor(GOLD)
      .text(String(index + 1), MARGIN, y, { width: 24 });
    pdf
      .font('Regular')
      .fillColor(INK)
      .text(chapter.title, MARGIN + 28, y, { goTo: chapter.id, width: contentWidth(pdf) - 28 });
    pdf.y += 9;
  }
}

function drawChapter(pdf: Pdf, chapter: ManualChapter, number: number) {
  if (pdf.y > MARGIN) pdf.y += CHAPTER_GAP;
  reserve(pdf, CHAPTER_OPENING);
  pdf.addNamedDestination(chapter.id, 'XYZ', null, pdf.y, null);
  pdf.outline.addItem(`${number}. ${chapter.title}`);
  pdf.font('Bold').fontSize(12).fillColor(GOLD).text(String(number), MARGIN, pdf.y);
  pdf.fontSize(22).fillColor(GREEN).text(chapter.title);
  pdf.moveDown(0.35);
  pdf.font('Regular').fontSize(11.5).fillColor(MUTED).text(chapter.intro, { lineGap: 3 });
  pdf.y += 18;
  for (const topic of chapter.topics) drawTopic(pdf, topic);
}

function drawTopic(pdf: Pdf, topic: ManualTopic) {
  const { title, text, steps = [], tip } = topic;
  // Uma tarefa inteira na mesma página: ninguém vira a folha no meio dos passos.
  reserve(pdf, topicHeight(pdf, topic));

  pdf
    .font('Bold')
    .fontSize(13)
    .fillColor(GREEN)
    .text(title, MARGIN, pdf.y, { width: contentWidth(pdf) });
  pdf.y += 5;
  if (text) {
    pdf.font('Regular').fontSize(11).fillColor(INK).text(text, bodyOptions(pdf));
    pdf.y += 4;
  }
  for (const [index, step] of steps.entries()) drawStep(pdf, step, index + 1);
  if (tip) drawTip(pdf, tip);
  pdf.x = MARGIN;
  pdf.y += 15;
}

const bodyOptions = (pdf: Pdf) => ({ width: contentWidth(pdf), lineGap: 3 });
const stepOptions = (pdf: Pdf) => ({ width: contentWidth(pdf) - STEP_INDENT, lineGap: 3 });
const tipOptions = (pdf: Pdf) => ({ width: contentWidth(pdf) - 2 * TIP_PADDING, lineGap: 2 });
const tipText = (tip: string) => `${labels.tip}: ${tip}`;

function topicHeight(pdf: Pdf, { title, text, steps = [], tip }: ManualTopic): number {
  let height =
    5 +
    pdf
      .font('Bold')
      .fontSize(13)
      .heightOfString(title, { width: contentWidth(pdf) });
  pdf.font('Regular').fontSize(11);
  if (text) height += 4 + pdf.heightOfString(text, bodyOptions(pdf));
  for (const step of steps) height += 4 + pdf.heightOfString(step, stepOptions(pdf));
  if (tip) height += 4 + tipHeight(pdf, tip);
  return height;
}

function tipHeight(pdf: Pdf, tip: string): number {
  pdf.font('Regular').fontSize(10.5);
  return pdf.heightOfString(tipText(tip), tipOptions(pdf)) + 2 * TIP_PADDING - 4;
}

function drawStep(pdf: Pdf, step: string, number: number) {
  const y = pdf.y;
  pdf
    .font('Bold')
    .fontSize(11)
    .fillColor(GOLD)
    .text(`${number}.`, MARGIN, y, { width: STEP_INDENT });
  pdf
    .font('Regular')
    .fillColor(INK)
    .text(step, MARGIN + STEP_INDENT, y, stepOptions(pdf));
  pdf.y += 4;
}

function drawTip(pdf: Pdf, tip: string) {
  const height = tipHeight(pdf, tip);
  const y = pdf.y + 4;
  pdf.rect(MARGIN, y, contentWidth(pdf), height).fill(PAPER);
  pdf.rect(MARGIN, y, 3, height).fill(GOLD);
  pdf.fillColor(INK).text(tipText(tip), MARGIN + TIP_PADDING, y + TIP_PADDING - 2, tipOptions(pdf));
  pdf.y = y + height;
}

function reserve(pdf: Pdf, height: number) {
  if (pdf.y + height > pdf.page.maxY()) pdf.addPage();
}

/** Só no fim se sabe quantas páginas há. */
function drawFooters(pdf: Pdf, title: string) {
  const { count } = pdf.bufferedPageRange();
  for (let page = 0; page < count; page += 1) {
    pdf.switchToPage(page);
    // Escrever abaixo da margem abriria outra página.
    pdf.page.margins.bottom = 0;
    const y = pdf.page.height - MARGIN;
    const right = pdf.page.width - MARGIN;
    pdf
      .moveTo(MARGIN, y - 10)
      .lineTo(right, y - 10)
      .strokeColor(RULE)
      .stroke();
    pdf.font('Regular').fontSize(9).fillColor(MUTED);
    pdf.text(title, MARGIN, y, { lineBreak: false });
    pdf.text(`${page + 1} / ${count}`, MARGIN, y, {
      width: contentWidth(pdf),
      align: 'right',
      lineBreak: false,
    });
  }
}
