import { useState } from 'react';

/** Estado de envio de um formulário, com a mensagem de erro já traduzida. */
export function useSubmit(describe: (error: unknown) => string) {
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const submit = async (action: () => Promise<unknown>) => {
    setPending(true);
    setError(null);
    try {
      await action();
    } catch (caught) {
      setError(describe(caught));
    } finally {
      setPending(false);
    }
  };

  return { pending, error, submit };
}
