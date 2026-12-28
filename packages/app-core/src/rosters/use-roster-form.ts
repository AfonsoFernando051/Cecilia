'use client';

import {
  cleanRosterFunctions,
  normalizeSearchText,
  ROSTER_FUNCTION_NAME_MAX,
  ROSTER_FUNCTIONS,
  type RosterEntry,
  type RosterFunction,
  type RosterFunctions,
} from '@missa/domain';
import { useState } from 'react';
import { useMessages } from '../platform/services';

interface RosterFormOptions {
  /** Quem já está na escala, para mudar as funções; `null` para escalar alguém. */
  readonly entry: RosterEntry | null;
  /** Funções criadas antes, para escolher sem digitar de novo. */
  readonly usedFunctions: readonly string[];
  /** Grava e diz se deu certo. */
  readonly onSave: (userId: string, functions: RosterFunctions) => Promise<boolean>;
}

const isListed = (key: string): key is RosterFunction =>
  (ROSTER_FUNCTIONS as readonly string[]).includes(key);

function withoutRepetition(names: readonly string[]): string[] {
  return [...new Map(names.map((name) => [normalizeSearchText(name), name])).values()];
}

/** O formulário de uma pessoa na escala: quem é e o que vai fazer (BR59). */
export function useRosterForm({ entry, usedFunctions, onSave }: RosterFormOptions) {
  const t = useMessages();
  /** O nome de uma função da lista vira o código dela; os outros ficam como foram escritos. */
  const keyOf = (name: string): string => {
    const written = normalizeSearchText(name.trim().replace(/\s+/g, ' '));
    const isNamed = (key: RosterFunction) =>
      normalizeSearchText(t.roster.functions[key]) === written;
    return ROSTER_FUNCTIONS.find(isNamed) ?? name;
  };
  const [person, setPerson] = useState(entry?.userId ?? '');
  const [chosen, setChosen] = useState<readonly string[]>([
    ...(entry?.functions ?? []),
    ...(entry?.customFunctions ?? []).map(keyOf),
  ]);
  const [others, setOthers] = useState('');
  const [submitted, setSubmitted] = useState(false);

  const created = withoutRepetition([...usedFunctions, ...(entry?.customFunctions ?? [])]).filter(
    (name) => !isListed(keyOf(name)),
  );
  const options = [
    ...ROSTER_FUNCTIONS.map((key) => ({ key: key as string, name: t.roster.functions[key] })),
    ...created.map((name) => ({ key: name, name })),
  ].map((option) => ({ ...option, checked: chosen.includes(option.key) }));

  const written = others.split(',').map((name) => name.trim());
  const keys = [...chosen, ...written.map(keyOf)];
  const cleaned = cleanRosterFunctions({
    functions: keys.filter(isListed),
    customFunctions: keys.filter((key) => !isListed(key)),
  });
  const error = written.some((name) => name.length > ROSTER_FUNCTION_NAME_MAX)
    ? 'roster-function-too-long'
    : cleaned.ok
      ? null
      : cleaned.error;

  return {
    person,
    choosePerson: setPerson,
    options,
    toggle: (key: string) =>
      setChosen((keys) =>
        keys.includes(key) ? keys.filter((other) => other !== key) : [...keys, key],
      ),
    others,
    writeOthers: setOthers,
    /** Só depois de tentar salvar. */
    missingPerson: submitted && person === '',
    invalidFunctions: submitted && error ? t.roster.refusals[error] : undefined,
    save: async (): Promise<boolean> => {
      setSubmitted(true);
      if (person === '' || error || !cleaned.ok) return false;
      return onSave(person, cleaned.value);
    },
  };
}
