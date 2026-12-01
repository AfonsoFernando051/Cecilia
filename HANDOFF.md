# Missa Música: do canvas para o código

Kit para um projeto **Next.js 16 + Tailwind CSS 4 + shadcn/ui**. Os valores vêm do canvas *Missa Música — Design system e protótipo* (artboards Fundamentos e Componentes).

## O que vem no kit

| Arquivo | Para quê |
| --- | --- |
| `src/app/globals.css` | Tokens claro e escuro, ponte para as classes do Tailwind e a classe `rubric` |
| `src/app/layout.tsx` | Inter e JetBrains Mono via `next/font`, tema e `lang="pt-BR"` |
| `src/components/theme-provider.tsx` | Troca de tema com next-themes |
| `src/components/brand/logo-mark.tsx` | Marca: nota musical com a haste em cruz |
| `src/domain/chordpro/` | Leitura de ChordPro, transposição e validação, com 19 testes |
| `src/features/chords/components/chord-sheet.tsx` | Cifra renderizada: prévia, editor e modo músico |
| `src/features/setlist/components/key-stepper.tsx` | Controle − tom + (44 px no toque, 32 px no desktop) |

## Como aplicar

1. No projeto, rode `npx shadcn@latest init`. Ele cria `src/lib/utils.ts` e instala `tw-animate-css`. Depois rode `npm i next-themes lucide-react`.
2. Copie a pasta `src/` do kit por cima da sua. O `globals.css` e o `layout.tsx` substituem os gerados.
3. Ajuste o Button e o Input do shadcn (seção abaixo).
4. Rode `npx vitest run src/domain/chordpro`. Os 19 testes devem passar.
5. Use os componentes:

```tsx
import { parseChordPro, semitonesBetween } from "@/domain/chordpro";
import { ChordSheet } from "@/features/chords/components/chord-sheet";
import { KeyStepper } from "@/features/setlist/components/key-stepper";

const song = parseChordPro(music.chordPro);           // cifra salva no tom original
const semitones = semitonesBetween(music.originalKey, item.key); // tom deste evento

<div style={{ fontSize }}>                             {/* 14–32 px no modo músico */}
  <ChordSheet song={song} semitones={semitones} showChords={showChords} />
</div>

<KeyStepper
  value={item.key}
  originalKey={music.originalKey}
  songTitle={music.title}
  onChange={(key) => updateItemKey(item.id, key)}       // muda só o evento
/>
```

No editor de cifras, `song.diagnostics` traz os erros com o número da linha (acorde inválido, colchete aberto, seção sem fechamento) para a barra de status.

## Ajustes no shadcn/ui

**Button** (`src/components/ui/button.tsx`): troque só o `cva`. O resto do arquivo gerado continua igual.

```ts
const buttonVariants = cva(
  "inline-flex shrink-0 items-center justify-center gap-2 whitespace-nowrap rounded-lg text-[15px] font-semibold transition-colors outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background disabled:pointer-events-none disabled:bg-muted disabled:text-muted-foreground [&_svg]:pointer-events-none [&_svg]:shrink-0 [&_svg:not([class*='size-'])]:size-5",
  {
    variants: {
      variant: {
        default: "bg-primary text-primary-foreground hover:bg-primary/90",
        secondary: "bg-secondary text-secondary-foreground hover:bg-secondary/80",
        outline: "border border-input bg-card text-foreground hover:bg-accent",
        ghost: "text-primary hover:bg-accent",
        destructive: "bg-destructive text-white hover:bg-destructive/90 dark:bg-destructive/60",
        link: "text-primary underline-offset-4 hover:underline",
      },
      size: {
        default: "h-11 px-[18px]",               // 44 px
        sm: "h-9 rounded-md px-3.5 text-sm",     // 36 px
        lg: "h-13 rounded-xl px-[22px] text-base", // 52 px
        icon: "size-11",
        "icon-sm": "size-9 rounded-md",
      },
    },
    defaultVariants: { variant: "default", size: "default" },
  },
);
```

**Input** (`src/components/ui/input.tsx`): use altura `h-12 md:h-11` (48 px no mobile e 44 no desktop), `rounded-lg`, `border-input` e `bg-card`. Mantenha `text-base` no mobile para o iOS não dar zoom ao focar.

## Regras do design que o código precisa manter

- Alvos de toque com 44 px ou mais. Ícones Lucide com `strokeWidth={1.75}`.
- Cartões e painéis usam `rounded-2xl border bg-card`, sem sombra. A sombra `shadow-overlay` fica só para folhas, menus e o item que está sendo arrastado.
- O nome do momento litúrgico usa `className="rubric"`.
- O tom alterado no evento usa `bg-key-changed text-key-changed-foreground`.
- No tema claro, `gold` nunca vira texto (o contraste é de 2,1:1).
- A barra lateral aparece a partir de `lg` (1024 px). Abaixo disso, a navegação vai para a barra inferior. Telas de detalhe trocam a barra inferior pelas ações da tela.
- **Modo músico com tema próprio:** envolva a tela num container com `className="dark"` ou `"light"`; o `globals.css` redefine os tokens nesse escopo. Dentro dela, use só tokens e não use `dark:`.
- **Cifra:** deixe pelo menos 16 px de margem lateral no container. Quando o acorde é mais largo que a sílaba, ele pode avançar até uns 2 caracteres para fora da palavra.

## Do canvas para as rotas

As rotas seguem a proposta em português, que ainda depende da sua aprovação.

| Artboard | Rota | Peças |
| --- | --- | --- |
| 1 · Entrar | `/entrar` | Input, Button, LogoMark |
| 2 · Escolher ministério | `/ministerios` | lista de links, Button `outline` |
| 3 · Início | `/inicio` | barra inferior, seletor de ministério, cartão do próximo evento |
| 4 · Novo evento | `/eventos/novo` | React Hook Form + Zod, ToggleGroup (tipo), Select |
| 5 · Repertório | `/eventos/[id]/repertorio` | dnd-kit, KeyStepper, seletor de tom em Sheet |
| 6 · Adicionar música | Sheet dentro do repertório | Command (busca) |
| 7 · Modo músico | `/eventos/[id]/modo-musico` | ChordSheet, KeyStepper, Fullscreen API |
| Desktop · Editor de repertório | `/eventos/[id]/repertorio` | barra lateral, KeyStepper `compact`, ChordSheet |
| Desktop · Editor de cifras | `/biblioteca/[id]/cifra` | Textarea, `diagnostics`, ChordSheet |

## O que já foi verificado

- Tipagem do domínio em modo strict, com `noUncheckedIndexedAccess` e `exactOptionalPropertyTypes`: ok.
- 19 testes do domínio passaram.
- O ChordSheet foi renderizado em 360, 390, 768, 1024 e 1440 px. Nos 33 acordes, nenhum ficou desalinhado da sílaba, sobreposto a outro ou fora do container.
- **Ainda falta conferir no seu projeto:** o build do Next, as classes geradas pelo Tailwind e a tipagem dos `.tsx` contra `@types/react`. Rode `npm run build` e `npx tsc --noEmit`.

**Diferença em relação ao canvas:** aqui o acorde só reserva espaço quando o seguinte também tem acorde. Por isso somem os espaços extras que aparecem no canvas em linhas como "ao  povo".
