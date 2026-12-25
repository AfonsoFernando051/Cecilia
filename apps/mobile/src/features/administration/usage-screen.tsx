import { usageCharts, usageRows, useMessages, useUsage, type UsageRow } from '@missa/app-core';
import { useRouter } from 'expo-router';
import { Fragment } from 'react';
import { View } from 'react-native';
import { Panel } from '../../ui/panel';
import { Screen } from '../../ui/screen';
import { ErrorState, LoadingState } from '../../ui/states';
import { Body, Heading, Muted, Strong } from '../../ui/text';
import { AdminOnly } from './admin-only';
import { UsageChart } from './usage-chart';

/** Quanto o Cecília é usado, em totais, só para quem administra a plataforma (BR57). */
export function UsageScreen() {
  const t = useMessages();
  const router = useRouter();
  // Sem aba própria, chega-se aqui pelo Perfil: o caminho de volta leva a ele.
  return (
    <Screen title={t.navigation.usage} back onBack={() => router.navigate('/profile')}>
      <Muted>{t.usage.description}</Muted>
      <AdminOnly>
        <Usage />
      </AdminOnly>
    </Screen>
  );
}

function Usage() {
  const t = useMessages();
  const usage = useUsage();
  if (usage.isPending) return <LoadingState label={t.usage.loading} />;
  if (usage.isError) {
    return <ErrorState error={usage.error} onRetry={() => void usage.refetch()} />;
  }
  const { accounts, ministries, regularMinistries, weeks } = usage.data;
  return (
    <>
      <Panel>
        <Strong>{t.usage.regular(regularMinistries, ministries)}</Strong>
        <Muted>{t.usage.regularHint}</Muted>
        <Body>{t.usage.accounts(accounts)}</Body>
      </Panel>
      {usageCharts(weeks).map(({ question, charts }) => (
        <Fragment key={question}>
          <Heading>{t.usage.questions[question]}</Heading>
          {charts.map((chart) => (
            <UsageChart key={chart.metric} chart={chart} />
          ))}
        </Fragment>
      ))}
      <Muted>{t.usage.unfinishedBar}</Muted>
      <Heading>{t.usage.byWeek}</Heading>
      {usageRows(weeks).map((row) => (
        <Week key={row.startsOn} row={row} />
      ))}
    </>
  );
}

function Week({ row }: { row: UsageRow }) {
  const t = useMessages();
  return (
    <Panel>
      <Strong accessibilityRole="header">
        {row.current ? t.usage.unfinished(row.monday) : row.monday}
      </Strong>
      {row.counts.map(({ metric, count }) => {
        const label = t.usage.metrics[metric];
        const value = String(count ?? t.usage.notRecorded);
        return (
          <View
            key={metric}
            accessible
            accessibilityLabel={`${label}: ${value}`}
            style={{ flexDirection: 'row', justifyContent: 'space-between', gap: 12 }}
          >
            <Muted style={{ flexShrink: 1 }}>{label}</Muted>
            <Body>{value}</Body>
          </View>
        );
      })}
    </Panel>
  );
}
