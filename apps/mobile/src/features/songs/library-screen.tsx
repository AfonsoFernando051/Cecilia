import {
  changeFilters,
  NO_FILTERS,
  showsResults,
  useApiMode,
  useMessages,
  type LibraryFilters,
} from '@missa/app-core';
import { useFocusEffect, useRouter } from 'expo-router';
import { Plus } from 'lucide-react-native';
import { useCallback, useState } from 'react';
import { BackHandler, View } from 'react-native';
import { Button } from '../../ui/button';
import { Screen } from '../../ui/screen';
import { Muted } from '../../ui/text';
import { LibraryHome } from './library-home';
import { LibraryResults } from './library-results';
import { LibrarySearch } from './library-search';

/**
 * Biblioteca pública de cifras publicadas (RF05, RF06), como a da web: a descoberta sem busca
 * nem filtro e os resultados com eles. A busca, os filtros e a página ficam na tela, então quem
 * volta da música ou do artista cai no mesmo lugar.
 */
export function LibraryScreen() {
  const t = useMessages();
  const demo = useApiMode() === 'demo';
  const router = useRouter();
  const [filters, setFilters] = useState<LibraryFilters>(NO_FILTERS);
  const results = showsResults(filters);

  // O voltar do Android, nos resultados, volta à descoberta, e não a outra aba.
  useFocusEffect(
    useCallback(() => {
      if (!results) return undefined;
      const subscription = BackHandler.addEventListener('hardwareBackPress', () => {
        setFilters(NO_FILTERS);
        return true;
      });
      return () => subscription.remove();
    }, [results]),
  );

  const search = useCallback(
    (query: string) => setFilters((current) => changeFilters(current, { query })),
    [],
  );

  return (
    <Screen title={t.navigation.library}>
      <Muted>{demo ? t.library.demoDescription : t.library.description}</Muted>
      <View style={{ alignSelf: 'flex-start' }}>
        <Button
          label={t.library.contribute}
          variant="outline"
          icon={Plus}
          onPress={() => router.push('/songs/new')}
        />
      </View>
      <LibrarySearch query={filters.query} onSearch={search} />
      {results ? (
        <LibraryResults filters={filters} onChange={setFilters} />
      ) : (
        <LibraryHome onOpen={setFilters} />
      )}
    </Screen>
  );
}
