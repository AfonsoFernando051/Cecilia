import { createRequire } from 'node:module';
import type { Segment, Song } from '@missa/chords';
import { interfaceMessages } from '@missa/i18n';
import PDFDocument from 'pdfkit';
import type { SetlistPdfDocument, SetlistPdfItem } from '../application/setlist-pdf';

const t = interfaceMessages.setlistPdf;

const MARGIN = 44;
const BODY_BOTTOM = 785;
const SHEET_COLUMNS = 80;
const GREEN = '#243B32';
const GOLD = '#865816';
const INK = '#252D29';
const MUTED = '#4C5B52';
const PAPER = '#F4F6F2';

const resolve = createRequire(import.meta.url).resolve;
const FONTS = {
  Inter: resolve('@expo-google-fonts/inter/400Regular/Inter_400Regular.ttf'),
  InterBold: resolve('@expo-google-fonts/inter/700Bold/Inter_700Bold.ttf'),
  Mono: resolve('@expo-google-fonts/jetbrains-mono/400Regular/JetBrainsMono_400Regular.ttf'),
  MonoBold: resolve('@expo-google-fonts/jetbrains-mono/700Bold/JetBrainsMono_700Bold.ttf'),
};

type Pdf = InstanceType<typeof PDFDocument>;

export function renderSetlistPdf(setlist: SetlistPdfDocument): Promise<Buffer> {
  return new Promise((resolve, reject) => {
    const pdf = new PDFDocument({
      size: 'A4',
      margin: MARGIN,
      autoFirstPage: false,
      info: { Title: setlist.event.title, Author: t.brand, Subject: t.title },
    });
    for (const [name, path] of Object.entries(FONTS)) pdf.registerFont(name, path);
    const chunks: Buffer[] = [];
    pdf.on('data', (chunk: Buffer) => chunks.push(chunk));
    pdf.on('error', reject);
    pdf.on('end', () => resolve(Buffer.concat(chunks)));

    let page = 0;
    pdf.on('pageAdded', () => drawPage(pdf, ++page));
    pdf.addPage();
    drawEvent(pdf, setlist);
    setlist.items.forEach((item, index) => {
      if (index > 0) pdf.addPage();
      drawItem(pdf, item, index + 1);
    });
    pdf.end();
  });
}

function drawPage(pdf: Pdf, page: number) {
  const right = pdf.page.width - MARGIN;
  pdf.rect(0, 0, pdf.page.width, 7).fill(GREEN);
  pdf.font('InterBold').fontSize(15).fillColor(GREEN).text(t.brand, MARGIN, 28);
  pdf
    .fontSize(9)
    .fillColor(GOLD)
    .text(t.title.toLocaleUpperCase(interfaceMessages.locale), MARGIN, 33, { align: 'right' });
  pdf
    .moveTo(MARGIN, BODY_BOTTOM + 8)
    .lineTo(right, BODY_BOTTOM + 8)
    .strokeColor('#CFD8D0')
    .stroke();
  pdf
    .font('Inter')
    .fontSize(9)
    .fillColor(MUTED)
    .text(`${t.brand}   /   ${page}`, MARGIN, BODY_BOTTOM + 16, {
      align: 'right',
      lineBreak: false,
    });
  pdf.x = MARGIN;
  pdf.y = 61;
}

function drawEvent(pdf: Pdf, { event, revision, items }: SetlistPdfDocument) {
  const status = revision === null ? t.draft : t.published(revision);
  const date = new Intl.DateTimeFormat(interfaceMessages.locale, {
    dateStyle: 'long',
    timeStyle: 'short',
    timeZone: event.timezone,
  }).format(new Date(event.startsAt));
  const end = event.endDate?.split('-').reverse().join('/');
  const schedule = end ? t.period(date, end, event.endTime) : date;

  pdf
    .font('InterBold')
    .fontSize(9)
    .fillColor(GOLD)
    .text(status.toLocaleUpperCase(interfaceMessages.locale));
  pdf.moveDown(0.4).fontSize(27).fillColor(GREEN).text(event.title);
  pdf.moveDown(0.5).font('Inter').fontSize(10).fillColor(MUTED).text(schedule);
  if (event.location) pdf.text(event.location);
  if (event.status === 'cancelled') pdf.text(t.cancelled);
  pdf.text(t.songCount(items.length));
  pdf.moveDown(1.5);
}

function drawItem(pdf: Pdf, entry: SetlistPdfItem, number: number) {
  const { item, title, key, attribution, song, usesOriginalKey } = entry;
  const moment = item.momentName ?? (item.moment && interfaceMessages.moments[item.moment]);
  const label = moment ? `${number}. ${moment}` : t.songNumber(number);
  const heading = title ?? t.songUnavailable;
  const width = pdf.page.width - 2 * MARGIN - 24;
  const headingHeight = pdf.font('InterBold').fontSize(15).heightOfString(heading, { width });
  const labelHeight = pdf.fontSize(9).heightOfString(label, { width });
  const attributionHeight = attribution
    ? pdf.font('Inter').fontSize(9).heightOfString(attribution)
    : 0;
  const panelHeight = 27 + labelHeight + headingHeight;
  ensureSpace(pdf, panelHeight + attributionHeight + 90);

  const y = pdf.y;
  pdf.rect(MARGIN, y, width + 24, panelHeight).fill(PAPER);
  pdf.rect(MARGIN, y, 3, panelHeight).fill(GOLD);
  pdf
    .font('InterBold')
    .fontSize(9)
    .fillColor(GOLD)
    .text(label, MARGIN + 12, y + 9, { width });
  pdf
    .fontSize(15)
    .fillColor(GREEN)
    .text(heading, MARGIN + 12, pdf.y + 3, { width });
  pdf.x = MARGIN;
  pdf.y = y + panelHeight + 7;

  pdf.font('Inter').fontSize(9).fillColor(MUTED);
  if (attribution) pdf.text(attribution);
  if (key) pdf.text(usesOriginalKey ? t.originalKey(printable(key)) : t.eventKey(printable(key)));
  pdf.moveDown(0.6);

  if (song) drawSong(pdf, song, heading);
  else pdf.text(title ? t.unlicensedSheet : t.unavailableSheet);
  pdf.y += 18;
}

function drawSong(pdf: Pdf, song: Song, heading: string) {
  const space = (height: number) => {
    if (ensureSpace(pdf, height)) {
      pdf.font('InterBold').fontSize(10).fillColor(GREEN).text(t.continued(heading));
      pdf.moveDown(0.75);
    }
  };
  for (const section of song.sections) {
    const label = section.label ?? t.section[section.type];
    if (label) drawAnnotation(pdf, label, 36, space);
    for (const line of section.lines) {
      if (line.kind === 'empty') pdf.y += 7;
      if (line.kind === 'comment') drawAnnotation(pdf, line.text, 12, space);
      if (line.kind === 'lyrics') {
        for (const row of sheetRows(line.segments)) {
          space(26);
          drawSheetRow(pdf, row);
        }
      }
    }
  }
}

function drawAnnotation(
  pdf: Pdf,
  text: string,
  followingSpace: number,
  reserve: (height: number) => void,
) {
  const annotation = printable(text);
  const height = pdf.font('InterBold').fontSize(9).heightOfString(annotation);
  reserve(height + followingSpace);
  pdf.font('InterBold').fontSize(9).fillColor(GREEN).text(annotation);
}

interface SheetRow {
  readonly chords: string;
  readonly lyrics: string;
}

function sheetRows(segments: readonly Segment[]): SheetRow[] {
  const rows: SheetRow[] = [];
  let chords = '';
  let lyrics = '';
  for (const segment of segments) {
    const chord = printable(segment.chord?.text ?? '');
    const lyric = printable(segment.lyric);
    const width = Math.max(chord ? chord.length + 1 : 0, lyric.length);
    if (lyrics && lyrics.length + width > SHEET_COLUMNS && chord) {
      rows.push({ chords, lyrics });
      chords = '';
      lyrics = '';
    }
    chords += chord.padEnd(width);
    lyrics += lyric.padEnd(width);
    while (lyrics.length > SHEET_COLUMNS) {
      rows.push({ chords: chords.slice(0, SHEET_COLUMNS), lyrics: lyrics.slice(0, SHEET_COLUMNS) });
      chords = chords.slice(SHEET_COLUMNS);
      lyrics = lyrics.slice(SHEET_COLUMNS);
    }
  }
  if (lyrics) rows.push({ chords, lyrics });
  return rows;
}

function drawSheetRow(pdf: Pdf, row: SheetRow) {
  const chords = row.chords.trimEnd();
  const lyrics = row.lyrics.trimEnd();
  pdf.fontSize(10);
  if (chords) {
    pdf.font('MonoBold').fillColor(GOLD).text(chords, MARGIN, pdf.y, { lineBreak: false });
    pdf.y += 12;
  }
  if (lyrics) {
    pdf.font('Mono').fillColor(INK).text(lyrics, MARGIN, pdf.y, { lineBreak: false });
    pdf.y += 12;
  }
  pdf.x = MARGIN;
}

function printable(text: string) {
  return text.normalize('NFC').replaceAll('♯', '#').replaceAll('♭', 'b').replaceAll('\t', '    ');
}

function ensureSpace(pdf: Pdf, height: number) {
  if (pdf.y + height <= BODY_BOTTOM) return false;
  pdf.addPage();
  return true;
}
