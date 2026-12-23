import { useActiveMinistry, useMessages } from '@missa/app-core';
import { useRouter } from 'expo-router';
import { Church, Plus, UserRound } from 'lucide-react-native';
import { Pressable, View } from 'react-native';
import { useTheme } from '../../theme/theme';
import { LoadingState } from '../../ui/states';
import { Heading, Strong } from '../../ui/text';
import { LinkRow, ProfileList } from './profile-list';

/**
 * Os ministérios da conta e o espaço pessoal, com o papel em cada um e o que está em uso. A aba
 * Ministério mostra o que está em uso: tocar num ministério passa a usá-lo e abre a aba.
 */
export function MyMinistries() {
  const t = useMessages();
  const router = useRouter();
  const { ministries, active, loaded, select } = useActiveMinistry();
  if (!loaded) return <LoadingState />;
  const belongsToOne = ministries.some(({ ministry }) => ministry.kind === 'group');
  return (
    <View style={{ gap: 12 }}>
      <Heading>{t.ministries.mine}</Heading>
      <ProfileList>
        {ministries.map(({ ministry, roleName, memberCount }) => {
          const group = ministry.kind === 'group';
          const inUse = ministry.id === active?.ministry.id;
          return (
            <LinkRow
              key={ministry.id}
              icon={group ? Church : UserRound}
              title={ministry.name}
              detail={
                group
                  ? t.ministries.roleAndMembers(roleName, memberCount)
                  : t.ministries.personalHint
              }
              badge={inUse ? t.ministries.inUse : undefined}
              hint={inUse ? undefined : t.ministries.useAndOpen}
              onPress={() => {
                select(ministry.id);
                router.push('/ministry');
              }}
            />
          );
        })}
        <AddMinistry
          label={belongsToOne ? t.ministries.createOrJoin : t.ministries.createOrJoinMinistry}
          onPress={() => router.push('/join')}
        />
      </ProfileList>
    </View>
  );
}

function AddMinistry({ label, onPress }: { readonly label: string; readonly onPress: () => void }) {
  const { colors, spacing, touchTarget } = useTheme();
  return (
    <Pressable
      accessibilityRole="link"
      accessibilityLabel={label}
      onPress={onPress}
      style={({ pressed }) => ({
        flexDirection: 'row',
        alignItems: 'center',
        gap: spacing[3],
        minHeight: touchTarget + 8,
        paddingHorizontal: 14,
        backgroundColor: pressed ? colors.accent : 'transparent',
      })}
    >
      <View style={{ width: 36, alignItems: 'center' }}>
        <Plus size={20} strokeWidth={1.75} color={colors.primary} />
      </View>
      <Strong style={{ color: colors.primary, fontSize: 14 }}>{label}</Strong>
    </Pressable>
  );
}
