import { useMessages, type UsageChart as Chart } from '@missa/app-core';
import { useState } from 'react';
import { Pressable, View } from 'react-native';
import { Panel } from '../../ui/panel';
import { Muted, Strong } from '../../ui/text';
import { useTheme } from '../../theme/theme';

const PLOT_HEIGHT = 128;
/** A largura das marcas do eixo, à esquerda das barras. */
const AXIS_WIDTH = 32;
/** Metade da altura do texto da marca, para o meio dele ficar na linha. */
const HALF_TICK = 8;
/** Uma data a cada quatro semanas, contadas da atual: todas não caberiam. */
const LABEL_EVERY = 4;

/**
 * As doze semanas de uma contagem, em barras. Tocar numa barra diz o número da semana; o leitor de
 * tela ouve o resumo e encontra os números na lista da mesma tela.
 */
export function UsageChart({ chart }: { chart: Chart }) {
  const t = useMessages();
  const { colors, fontSize, radius } = useTheme();
  const [touched, setTouched] = useState<string | null>(null);
  const { metric, bars, ticks, average, recordedSince } = chart;
  const title = t.usage.metrics[metric];
  const top = ticks.at(-1) ?? 1;
  const summary = average ? t.usage.average(average.recent, average.previous) : t.usage.noAverage;
  const bar = bars.find(({ startsOn }) => startsOn === touched);
  const small = { fontSize: fontSize.xs, lineHeight: 2 * HALF_TICK };

  return (
    <Panel>
      <View accessible accessibilityRole="image" accessibilityLabel={t.usage.chart(title, summary)}>
        <Strong>{title}</Strong>
      </View>
      <Muted>
        {bar ? t.usage.weekCount(bar.monday, String(bar.count ?? t.usage.notRecorded)) : summary}
      </Muted>
      <View
        accessibilityElementsHidden
        importantForAccessibility="no-hide-descendants"
        style={{ paddingTop: HALF_TICK }}
      >
        <View style={{ height: PLOT_HEIGHT }}>
          {ticks.map((tick) => (
            <View
              key={tick}
              style={{
                position: 'absolute',
                left: 0,
                right: 0,
                bottom: (tick / top) * PLOT_HEIGHT - HALF_TICK,
                flexDirection: 'row',
                alignItems: 'center',
              }}
            >
              <Muted style={[small, { width: AXIS_WIDTH - 8, textAlign: 'right' }]}>{tick}</Muted>
              <View style={{ flex: 1, height: 1, marginLeft: 8, backgroundColor: colors.border }} />
            </View>
          ))}
          <View style={{ flex: 1, flexDirection: 'row', marginLeft: AXIS_WIDTH }}>
            {bars.map(({ startsOn, share, current }) => (
              // A coluna inteira responde ao toque, não só a barra; tocar de novo volta à média.
              <Pressable
                key={startsOn}
                testID={`${metric}-${startsOn}`}
                onPress={() => setTouched(startsOn === touched ? null : startsOn)}
                style={{ flex: 1, alignItems: 'center', justifyContent: 'flex-end' }}
              >
                {share !== null && (
                  <View
                    style={{
                      width: '60%',
                      maxWidth: 24,
                      height: share * PLOT_HEIGHT,
                      borderTopLeftRadius: radius.sm,
                      borderTopRightRadius: radius.sm,
                      backgroundColor: colors.primary,
                      opacity: current ? 0.45 : 1,
                    }}
                  />
                )}
              </Pressable>
            ))}
          </View>
        </View>
        <View style={{ flexDirection: 'row', marginLeft: AXIS_WIDTH, height: 24, marginTop: 8 }}>
          {bars.map(({ startsOn, monday }, index) => (
            <View key={startsOn} style={{ flex: 1, alignItems: 'center' }}>
              {(bars.length - 1 - index) % LABEL_EVERY === 0 && (
                <Muted numberOfLines={1} style={[small, { width: 44, textAlign: 'center' }]}>
                  {monday}
                </Muted>
              )}
            </View>
          ))}
        </View>
      </View>
      {recordedSince && <Muted>{t.usage.recordedSince(recordedSince)}</Muted>}
    </Panel>
  );
}
