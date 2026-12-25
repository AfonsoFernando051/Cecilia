'use client';

import { usageCharts, usageRows, useMessages, useUsage, type UsageRow } from '@missa/app-core';
import type { UsageReport } from '@missa/api-client';
import { PageHeader } from '../../components/page-header';
import { ErrorState, LoadingState } from '../../components/states';
import { AdminOnly } from './admin-only';
import { UsageChart } from './usage-chart';

/** Quanto o Cecília é usado, em totais, só para quem administra a plataforma (BR57). */
export function UsageScreen() {
  const t = useMessages();
  return (
    <>
      <PageHeader title={t.navigation.usage} description={t.usage.description} />
      <AdminOnly>
        <Usage />
      </AdminOnly>
    </>
  );
}

function Usage() {
  const t = useMessages();
  const usage = useUsage();
  if (usage.isPending) return <LoadingState label={t.usage.loading} />;
  if (usage.isError) {
    return <ErrorState error={usage.error} onRetry={() => void usage.refetch()} />;
  }
  return (
    <div className="grid gap-8">
      <Summary report={usage.data} />
      <Charts weeks={usage.data.weeks} />
      <Weeks rows={usageRows(usage.data.weeks)} />
    </div>
  );
}

function Summary({ report }: { report: UsageReport }) {
  const t = useMessages();
  return (
    <div className="panel grid max-w-3xl gap-1 p-4">
      <p className="text-lg font-semibold">
        {t.usage.regular(report.regularMinistries, report.ministries)}
      </p>
      <p className="text-sm text-muted-foreground">{t.usage.regularHint}</p>
      <p>{t.usage.accounts(report.accounts)}</p>
    </div>
  );
}

function Charts({ weeks }: { weeks: UsageReport['weeks'] }) {
  const t = useMessages();
  return (
    <>
      {usageCharts(weeks).map(({ question, charts }) => (
        <section key={question} aria-labelledby={`usage-${question}`} className="grid gap-4">
          <h2 id={`usage-${question}`} className="text-xl">
            {t.usage.questions[question]}
          </h2>
          <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
            {charts.map((chart) => (
              <UsageChart key={chart.metric} chart={chart} />
            ))}
          </div>
        </section>
      ))}
      <p className="text-sm text-muted-foreground">{t.usage.unfinishedBar}</p>
    </>
  );
}

function Weeks({ rows }: { rows: readonly UsageRow[] }) {
  const t = useMessages();
  const metrics = rows[0]?.counts.map(({ metric }) => metric) ?? [];
  return (
    // A tabela rola na horizontal em telas estreitas; com foco, também pelo teclado.
    <div
      role="region"
      aria-label={t.usage.byWeek}
      tabIndex={0}
      className="panel relative overflow-x-auto"
    >
      <table className="w-full min-w-[52rem] text-sm">
        <caption className="sr-only">{t.usage.byWeek}</caption>
        <thead>
          <tr className="border-b">
            <th scope="col" className="p-3 text-left align-bottom">
              {t.usage.week}
            </th>
            {metrics.map((metric) => (
              <th key={metric} scope="col" className="p-3 text-right align-bottom">
                {t.usage.metrics[metric]}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map(({ startsOn, current, monday, counts }) => (
            <tr key={startsOn} className="border-b last:border-b-0">
              <th scope="row" className="p-3 text-left font-semibold whitespace-nowrap">
                {current ? t.usage.unfinished(monday) : monday}
              </th>
              {counts.map(({ metric, count }) => (
                <td
                  key={metric}
                  className={
                    count === null
                      ? 'p-3 text-right text-muted-foreground'
                      : 'p-3 text-right tabular-nums'
                  }
                >
                  {count ?? t.usage.notRecorded}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
