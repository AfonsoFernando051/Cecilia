import { interfaceMessages } from '@missa/i18n';
import type { SheetLine, Slide } from './plan-slides';
import type { ArchivedFile } from './zip-archive';

/**
 * O PowerPoint do repertório (ADR-045), escrito à mão no formato aberto do Office (ECMA-376):
 * um mestre, um leiaute em branco e um slide por item do plano. Fundo preto e letra branca, em
 * Arial e Courier New, que todo computador tem: o arquivo costuma abrir no da igreja, sem as
 * fontes do app.
 */
const t = interfaceMessages.setlistFile;

const EMU_PER_POINT = 12_700;
const SLIDE_WIDTH = 12_192_000;
const SLIDE_HEIGHT = 6_858_000;
const MARGIN = 457_200;
const CONTENT_WIDTH = SLIDE_WIDTH - 2 * MARGIN;
const CONTENT_POINTS = CONTENT_WIDTH / EMU_PER_POINT;

const BLACK = '000000';
const WHITE = 'FFFFFF';
const GRAY = 'BFBFBF';
const AMBER = 'FFC000';
const SANS = 'Arial';
const MONO = 'Courier New';

/** Largura média de um caractere da Arial, em fração do tamanho da fonte. */
const SANS_WIDTH = 0.5;
const SANS_BOLD_WIDTH = 0.55;
const LYRICS = { largest: 48, smallest: 28 };
const TITLE = { largest: 54, smallest: 32 };
const DETAIL_SIZE = 24;
const PART_SIZE = 20;
/** 52 colunas de Courier New (0,6 do tamanho) em 28 pt ocupam a largura do slide. */
const SHEET_SIZE = 28;

const NS = {
  a: 'http://schemas.openxmlformats.org/drawingml/2006/main',
  r: 'http://schemas.openxmlformats.org/officeDocument/2006/relationships',
  p: 'http://schemas.openxmlformats.org/presentationml/2006/main',
  package: 'http://schemas.openxmlformats.org/package/2006/relationships',
};
const PML = `xmlns:a="${NS.a}" xmlns:r="${NS.r}" xmlns:p="${NS.p}"`;
const DECLARATION = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n';
const RELATIONSHIP = `${NS.r}/`;
const CONTENT_TYPE = 'application/vnd.openxmlformats-officedocument.';

export function presentationFiles(slides: readonly Slide[], title: string): ArchivedFile[] {
  const numbers = slides.map((_, index) => index + 1);
  return [
    { path: '[Content_Types].xml', data: contentTypes(numbers) },
    {
      path: '_rels/.rels',
      data: relationships([
        ['officeDocument', 'ppt/presentation.xml'],
        [
          'http://schemas.openxmlformats.org/package/2006/relationships/metadata/core-properties',
          'docProps/core.xml',
        ],
        ['extended-properties', 'docProps/app.xml'],
      ]),
    },
    { path: 'docProps/core.xml', data: coreProperties(title) },
    { path: 'docProps/app.xml', data: appProperties(slides.length) },
    { path: 'ppt/presentation.xml', data: presentation(numbers) },
    {
      path: 'ppt/_rels/presentation.xml.rels',
      data: relationships([
        ['slideMaster', 'slideMasters/slideMaster1.xml'],
        ['theme', 'theme/theme1.xml'],
        ['presProps', 'presProps.xml'],
        ['viewProps', 'viewProps.xml'],
        ['tableStyles', 'tableStyles.xml'],
        ...numbers.map((number): [string, string] => ['slide', `slides/slide${number}.xml`]),
      ]),
    },
    { path: 'ppt/presProps.xml', data: `${DECLARATION}<p:presentationPr ${PML}/>` },
    { path: 'ppt/viewProps.xml', data: `${DECLARATION}<p:viewPr ${PML}/>` },
    {
      path: 'ppt/tableStyles.xml',
      data: `${DECLARATION}<a:tblStyleLst xmlns:a="${NS.a}" def="{5C22544A-7EE6-4342-B048-85BDC9FD1C3A}"/>`,
    },
    { path: 'ppt/theme/theme1.xml', data: theme() },
    { path: 'ppt/slideMasters/slideMaster1.xml', data: master() },
    {
      path: 'ppt/slideMasters/_rels/slideMaster1.xml.rels',
      data: relationships([
        ['slideLayout', '../slideLayouts/slideLayout1.xml'],
        ['theme', '../theme/theme1.xml'],
      ]),
    },
    { path: 'ppt/slideLayouts/slideLayout1.xml', data: layout() },
    {
      path: 'ppt/slideLayouts/_rels/slideLayout1.xml.rels',
      data: relationships([['slideMaster', '../slideMasters/slideMaster1.xml']]),
    },
    ...slides.flatMap((slide, index) => [
      { path: `ppt/slides/slide${index + 1}.xml`, data: slideXml(slide) },
      {
        path: `ppt/slides/_rels/slide${index + 1}.xml.rels`,
        data: relationships([['slideLayout', '../slideLayouts/slideLayout1.xml']]),
      },
    ]),
  ];
}

function contentTypes(numbers: readonly number[]): string {
  const override = (part: string, type: string) =>
    `<Override PartName="/${part}" ContentType="${type}"/>`;
  return `${DECLARATION}<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">${[
    '<Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>',
    '<Default Extension="xml" ContentType="application/xml"/>',
    override('ppt/presentation.xml', `${CONTENT_TYPE}presentationml.presentation.main+xml`),
    override('ppt/slideMasters/slideMaster1.xml', `${CONTENT_TYPE}presentationml.slideMaster+xml`),
    override('ppt/slideLayouts/slideLayout1.xml', `${CONTENT_TYPE}presentationml.slideLayout+xml`),
    ...numbers.map((number) =>
      override(`ppt/slides/slide${number}.xml`, `${CONTENT_TYPE}presentationml.slide+xml`),
    ),
    override('ppt/theme/theme1.xml', `${CONTENT_TYPE}theme+xml`),
    override('ppt/presProps.xml', `${CONTENT_TYPE}presentationml.presProps+xml`),
    override('ppt/viewProps.xml', `${CONTENT_TYPE}presentationml.viewProps+xml`),
    override('ppt/tableStyles.xml', `${CONTENT_TYPE}presentationml.tableStyles+xml`),
    override('docProps/core.xml', 'application/vnd.openxmlformats-package.core-properties+xml'),
    override('docProps/app.xml', `${CONTENT_TYPE}extended-properties+xml`),
  ].join('')}</Types>`;
}

/** Tipo curto é dos relacionamentos do Office; o endereço inteiro vale como está. */
function relationships(targets: readonly (readonly [string, string])[]): string {
  const items = targets.map(([type, target], index) => {
    const uri = type.startsWith('http') ? type : `${RELATIONSHIP}${type}`;
    return `<Relationship Id="rId${index + 1}" Type="${uri}" Target="${target}"/>`;
  });
  return `${DECLARATION}<Relationships xmlns="${NS.package}">${items.join('')}</Relationships>`;
}

function coreProperties(title: string): string {
  return `${DECLARATION}<cp:coreProperties xmlns:cp="http://schemas.openxmlformats.org/package/2006/metadata/core-properties" xmlns:dc="http://purl.org/dc/elements/1.1/"><dc:title>${escapeXml(title)}</dc:title><dc:creator>${escapeXml(t.brand)}</dc:creator></cp:coreProperties>`;
}

function appProperties(count: number): string {
  return `${DECLARATION}<Properties xmlns="http://schemas.openxmlformats.org/officeDocument/2006/extended-properties"><Application>${escapeXml(t.brand)}</Application><Slides>${count}</Slides></Properties>`;
}

function presentation(numbers: readonly number[]): string {
  const slides = numbers
    .map((number) => `<p:sldId id="${255 + number}" r:id="rId${5 + number}"/>`)
    .join('');
  return `${DECLARATION}<p:presentation ${PML}><p:sldMasterIdLst><p:sldMasterId id="2147483648" r:id="rId1"/></p:sldMasterIdLst>${
    slides ? `<p:sldIdLst>${slides}</p:sldIdLst>` : ''
  }<p:sldSz cx="${SLIDE_WIDTH}" cy="${SLIDE_HEIGHT}"/><p:notesSz cx="6858000" cy="9144000"/></p:presentation>`;
}

function theme(): string {
  const color = (name: string, value: string) =>
    `<a:${name}><a:srgbClr val="${value}"/></a:${name}>`;
  const font = (name: string) =>
    `<a:${name}><a:latin typeface="${SANS}"/><a:ea typeface=""/><a:cs typeface=""/></a:${name}>`;
  const fill = '<a:solidFill><a:schemeClr val="phClr"/></a:solidFill>';
  const line = (width: number) => `<a:ln w="${width}">${fill}</a:ln>`;
  const name = escapeXml(t.brand);
  return `${DECLARATION}<a:theme xmlns:a="${NS.a}" name="${name}"><a:themeElements><a:clrScheme name="${name}">${[
    color('dk1', BLACK),
    color('lt1', WHITE),
    color('dk2', '1F1F1F'),
    color('lt2', GRAY),
    color('accent1', AMBER),
    color('accent2', 'ED7D31'),
    color('accent3', 'A5A5A5'),
    color('accent4', '5B9BD5'),
    color('accent5', '70AD47'),
    color('accent6', '4472C4'),
    color('hlink', '5B9BD5'),
    color('folHlink', '954F72'),
  ].join(
    '',
  )}</a:clrScheme><a:fontScheme name="${name}">${font('majorFont')}${font('minorFont')}</a:fontScheme><a:fmtScheme name="${name}"><a:fillStyleLst>${fill.repeat(3)}</a:fillStyleLst><a:lnStyleLst>${line(6350)}${line(12700)}${line(19050)}</a:lnStyleLst><a:effectStyleLst>${'<a:effectStyle><a:effectLst/></a:effectStyle>'.repeat(3)}</a:effectStyleLst><a:bgFillStyleLst>${fill.repeat(3)}</a:bgFillStyleLst></a:fmtScheme></a:themeElements><a:objectDefaults/><a:extraClrSchemeLst/></a:theme>`;
}

const EMPTY_TREE =
  '<p:nvGrpSpPr><p:cNvPr id="1" name=""/><p:cNvGrpSpPr/><p:nvPr/></p:nvGrpSpPr><p:grpSpPr><a:xfrm><a:off x="0" y="0"/><a:ext cx="0" cy="0"/><a:chOff x="0" y="0"/><a:chExt cx="0" cy="0"/></a:xfrm></p:grpSpPr>';

function master(): string {
  // Texto que alguém acrescentar no PowerPoint sai claro sobre o fundo escuro.
  const textStyle = (size: number) =>
    `<a:lvl1pPr><a:defRPr sz="${size * 100}"><a:solidFill><a:schemeClr val="tx1"/></a:solidFill><a:latin typeface="${SANS}"/></a:defRPr></a:lvl1pPr>`;
  return `${DECLARATION}<p:sldMaster ${PML}><p:cSld><p:bg><p:bgPr><a:solidFill><a:srgbClr val="${BLACK}"/></a:solidFill><a:effectLst/></p:bgPr></p:bg><p:spTree>${EMPTY_TREE}</p:spTree></p:cSld><p:clrMap bg1="dk1" tx1="lt1" bg2="dk2" tx2="lt2" accent1="accent1" accent2="accent2" accent3="accent3" accent4="accent4" accent5="accent5" accent6="accent6" hlink="hlink" folHlink="folHlink"/><p:sldLayoutIdLst><p:sldLayoutId id="2147483649" r:id="rId1"/></p:sldLayoutIdLst><p:txStyles><p:titleStyle>${textStyle(TITLE.largest)}</p:titleStyle><p:bodyStyle>${textStyle(LYRICS.largest)}</p:bodyStyle><p:otherStyle>${textStyle(DETAIL_SIZE)}</p:otherStyle></p:txStyles></p:sldMaster>`;
}

function layout(): string {
  return `${DECLARATION}<p:sldLayout ${PML} type="blank" preserve="1"><p:cSld name="${escapeXml(t.slides.layout)}"><p:spTree>${EMPTY_TREE}</p:spTree></p:cSld><p:clrMapOvr><a:masterClrMapping/></p:clrMapOvr></p:sldLayout>`;
}

interface Run {
  readonly text: string;
  readonly size: number;
  readonly color: string;
  readonly font: string;
  readonly bold?: boolean;
  readonly italic?: boolean;
}

interface Paragraph {
  readonly runs: readonly Run[];
  readonly align: 'l' | 'ctr';
  readonly spaceBefore?: number;
  readonly lineSpacing?: number;
}

interface TextBox {
  readonly name: string;
  readonly y: number;
  readonly height: number;
  readonly anchor: 't' | 'ctr';
  readonly wrap: boolean;
  readonly paragraphs: readonly Paragraph[];
}

function slideXml(slide: Slide): string {
  const boxes = textBoxes(slide)
    .map((box, index) => shape(box, index + 2))
    .join('');
  return `${DECLARATION}<p:sld ${PML}><p:cSld><p:spTree>${EMPTY_TREE}${boxes}</p:spTree></p:cSld><p:clrMapOvr><a:masterClrMapping/></p:clrMapOvr></p:sld>`;
}

function textBoxes(slide: Slide): TextBox[] {
  const full = { y: MARGIN, height: SLIDE_HEIGHT - 2 * MARGIN };
  switch (slide.kind) {
    case 'cover':
    case 'song': {
      const eyebrow = slide.kind === 'cover' ? slide.status : slide.label;
      const size = fitting(slide.title, SANS_BOLD_WIDTH, TITLE);
      return [
        {
          name: t.slides.heading,
          ...full,
          anchor: 'ctr',
          wrap: true,
          paragraphs: [
            centered({ text: eyebrow, size: DETAIL_SIZE, color: GRAY, font: SANS }),
            centered({ text: slide.title, size, color: WHITE, font: SANS, bold: true }, 12),
            ...slide.details.map((detail, index) =>
              centered(
                { text: detail, size: DETAIL_SIZE, color: GRAY, font: SANS },
                index === 0 ? 18 : 0,
              ),
            ),
          ],
        },
      ];
    }
    case 'lyrics': {
      const longest = slide.lines.reduce((longest, line) => Math.max(longest, line.length), 1);
      const byHeight = Math.floor(full.height / EMU_PER_POINT / (slide.lines.length * 1.25));
      const size = Math.min(
        fitting('x'.repeat(longest), SANS_WIDTH, LYRICS),
        Math.max(byHeight, LYRICS.smallest),
      );
      return [
        {
          name: t.slides.lyrics,
          ...full,
          anchor: 'ctr',
          wrap: true,
          paragraphs: slide.lines.map((line) => ({
            ...centered({ text: line, size, color: WHITE, font: SANS }),
            lineSpacing: 110,
          })),
        },
      ];
    }
    case 'sheet': {
      const top = 822_960;
      const sheet: TextBox = {
        name: t.slides.sheet,
        y: top,
        height: SLIDE_HEIGHT - top - MARGIN,
        anchor: 't',
        wrap: false,
        paragraphs: slide.lines.map((line) => ({ align: 'l', runs: [sheetRun(line)] })),
      };
      if (!slide.part) return [sheet];
      const part: TextBox = {
        name: t.slides.part,
        y: 274_320,
        height: 502_920,
        anchor: 't',
        wrap: false,
        paragraphs: [
          { align: 'l', runs: [{ text: slide.part, size: PART_SIZE, color: GRAY, font: SANS }] },
        ],
      };
      return [part, sheet];
    }
  }
}

function sheetRun(line: SheetLine): Run {
  if (line.kind === 'chords') {
    return { text: line.text, size: SHEET_SIZE, color: AMBER, font: MONO, bold: true };
  }
  if (line.kind === 'note') {
    return { text: line.text, size: SHEET_SIZE, color: GRAY, font: SANS, italic: true };
  }
  return { text: line.text, size: SHEET_SIZE, color: WHITE, font: MONO };
}

function centered(run: Run, spaceBefore = 0): Paragraph {
  return { align: 'ctr', runs: [run], spaceBefore };
}

/** O maior tamanho, entre os limites, em que o texto cabe numa linha do slide. */
function fitting(
  text: string,
  width: number,
  { largest, smallest }: { largest: number; smallest: number },
) {
  const size = Math.floor(CONTENT_POINTS / (Math.max(text.length, 1) * width));
  return Math.max(smallest, Math.min(largest, size));
}

function shape(box: TextBox, id: number): string {
  const body = `<a:bodyPr wrap="${box.wrap ? 'square' : 'none'}" lIns="0" tIns="0" rIns="0" bIns="0" anchor="${box.anchor}"><a:noAutofit/></a:bodyPr><a:lstStyle/>`;
  return `<p:sp><p:nvSpPr><p:cNvPr id="${id}" name="${escapeXml(box.name)}"/><p:cNvSpPr txBox="1"/><p:nvPr/></p:nvSpPr><p:spPr><a:xfrm><a:off x="${MARGIN}" y="${box.y}"/><a:ext cx="${CONTENT_WIDTH}" cy="${box.height}"/></a:xfrm><a:prstGeom prst="rect"><a:avLst/></a:prstGeom><a:noFill/></p:spPr><p:txBody>${body}${box.paragraphs.map(paragraph).join('')}</p:txBody></p:sp>`;
}

function paragraph({ runs, align, spaceBefore = 0, lineSpacing }: Paragraph): string {
  const spacing = lineSpacing ? `<a:lnSpc><a:spcPct val="${lineSpacing * 1000}"/></a:lnSpc>` : '';
  const before = spaceBefore ? `<a:spcBef><a:spcPts val="${spaceBefore * 100}"/></a:spcBef>` : '';
  return `<a:p><a:pPr algn="${align}">${spacing}${before}</a:pPr>${runs.map(run).join('')}</a:p>`;
}

function run({ text, size, color, font, bold = false, italic = false }: Run): string {
  const style = `${bold ? ' b="1"' : ''}${italic ? ' i="1"' : ''}`;
  return `<a:r><a:rPr lang="pt-BR" sz="${size * 100}"${style} dirty="0"><a:solidFill><a:srgbClr val="${color}"/></a:solidFill><a:latin typeface="${font}"/><a:cs typeface="${font}"/></a:rPr><a:t>${escapeXml(text)}</a:t></a:r>`;
}

/** O XML 1.0 não aceita caracteres de controle nem metade de um par substituto. */
function escapeXml(text: string): string {
  return Array.from(text)
    .filter((character) => allowedInXml(character.codePointAt(0) ?? 0))
    .join('')
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;');
}

function allowedInXml(code: number): boolean {
  return (
    code === 0x9 ||
    code === 0xa ||
    code === 0xd ||
    (code >= 0x20 && code <= 0xd7ff) ||
    (code >= 0xe000 && code <= 0xfffd) ||
    code >= 0x10000
  );
}
