import { View } from 'react-native';
import { useTheme } from '../../theme/theme';
import { Button } from '../../ui/button';
import { Strong } from '../../ui/text';

interface ChoicesProps<T extends string> {
  readonly label: string;
  readonly options: readonly T[];
  readonly nameOf: (option: T) => string;
  readonly chosen: T;
  readonly onChoose: (option: T) => void;
}

/** Uma escolha entre poucas opções, com o rótulo à vista. */
export function Choices<T extends string>({
  label,
  options,
  nameOf,
  chosen,
  onChoose,
}: ChoicesProps<T>) {
  const { spacing } = useTheme();
  return (
    <>
      <Strong style={{ fontSize: 14 }}>{label}</Strong>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: spacing[2] }}>
        {options.map((option) => (
          <View key={option} style={{ flexGrow: 1, flexBasis: '28%' }}>
            <Button
              label={nameOf(option)}
              variant="outline"
              selected={chosen === option}
              onPress={() => onChoose(option)}
            />
          </View>
        ))}
      </View>
    </>
  );
}
