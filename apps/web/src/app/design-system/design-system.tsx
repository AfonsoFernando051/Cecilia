'use client';

import { formatKey, listKeys, parseChordPro, parseKey, transposeSong } from '@missa/chords';
import { useTheme } from 'next-themes';
import { useState } from 'react';
import { ChordSheet } from '../../components/chord-sheet';
import { Button } from '../../components/ui/button';
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogTitle,
  DialogTrigger,
} from '../../components/ui/dialog';

const example = parseChordPro(
  '{title: Caminho da manhã}\n[C/G]A manhã abre caminho\n[Am]Seguimos juntos [F]pela estrada',
);
const originalKey = { tonic: 0, mode: 'major' } as const;
const keys = listKeys('major').map(formatKey);

export function DesignSystem() {
  const [key, setKey] = useState('C');
  const { setTheme } = useTheme();
  const destination = parseKey(key);
  const song = destination
    ? transposeSong(example, { from: originalKey, to: destination })
    : example;

  return (
    <main id="content">
      <header className="masthead">
        <div className="frame masthead-content">
          <strong>Missa Música</strong>
          <label className="theme-control">
            Tema
            <select defaultValue="" onChange={(event) => setTheme(event.currentTarget.value)}>
              <option value="" disabled>
                Alterar tema
              </option>
              <option value="system">Sistema</option>
              <option value="light">Claro</option>
              <option value="dark">Escuro</option>
            </select>
          </label>
        </div>
      </header>
      <div className="frame">
        <div className="intro">
          <h1>Sistema de design</h1>
          <p>Prévia dos componentes do Missa Música com dados fictícios.</p>
        </div>
        <div className="showcase">
          <section className="panel" aria-labelledby="preview-title">
            <div className="panel-heading">
              <div>
                <p className="eyebrow">Cifra de demonstração</p>
                <h2 id="preview-title">{example.metadata.title}</h2>
              </div>
              <label>
                Tom da prévia
                <select value={key} onChange={(event) => setKey(event.currentTarget.value)}>
                  {keys.map((option) => (
                    <option key={option}>{option}</option>
                  ))}
                </select>
              </label>
            </div>
            <ChordSheet song={song} />
          </section>
          <section className="panel" aria-labelledby="states-title">
            <h2 id="states-title">Controles e estados</h2>
            <label>
              Nome do repertório
              <input placeholder="Ex.: Ensaio de sábado" />
            </label>
            <div className="actions">
              <Dialog>
                <DialogTrigger asChild>
                  <Button>Ver detalhes</Button>
                </DialogTrigger>
                <DialogContent>
                  <DialogTitle>Sobre esta prévia</DialogTitle>
                  <DialogDescription>
                    A letra e os acordes foram escritos para a demonstração.
                  </DialogDescription>
                  <DialogClose asChild>
                    <Button>Fechar</Button>
                  </DialogClose>
                </DialogContent>
              </Dialog>
              <Button disabled>Publicar repertório</Button>
            </div>
            <div className="notice">
              <strong>Sem conexão</strong>
              <p>Exemplo de aviso para o modo offline.</p>
            </div>
          </section>
        </div>
      </div>
    </main>
  );
}
