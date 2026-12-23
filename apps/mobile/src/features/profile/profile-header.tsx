import { useMessages } from '@missa/app-core';
import type { User } from '@missa/domain';
import { ShieldCheck, Users, type LucideIcon } from 'lucide-react-native';
import { Text, View } from 'react-native';
import { fonts, useTheme } from '../../theme/theme';
import { Muted, Title } from '../../ui/text';

/** Quem é a pessoa: a capitular, o nome, o e-mail e os papéis dela na plataforma. */
export function ProfileHeader({ user }: { readonly user: User }) {
  const t = useMessages();
  const { colors, spacing, radius } = useTheme();
  const { title, moderator, admin } = t.profile.platformRoles;
  const roles: ReadonlyArray<{ label: string; icon: LucideIcon }> = [
    ...(user.isModerator ? [{ label: moderator, icon: ShieldCheck }] : []),
    ...(user.isAdmin ? [{ label: admin, icon: Users }] : []),
  ];
  return (
    <View style={{ gap: spacing[3] }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: spacing[4] }}>
        <Capital name={user.displayName} />
        <View style={{ flex: 1, gap: spacing[1] }}>
          <Title style={{ fontSize: 28, lineHeight: 34 }}>{user.displayName}</Title>
          <Muted style={{ fontSize: 15 }}>{user.email}</Muted>
        </View>
      </View>
      {roles.length > 0 && (
        // Um só elemento para o leitor de tela, que diz de que são os selos.
        <View
          testID="platform-roles"
          accessible
          accessibilityLabel={`${title}: ${roles.map(({ label }) => label).join(', ')}`}
          style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}
        >
          {roles.map(({ label, icon: Icon }) => (
            <View
              key={label}
              style={{
                flexDirection: 'row',
                alignItems: 'center',
                gap: 6,
                height: 24,
                paddingHorizontal: 10,
                borderRadius: radius.full,
                backgroundColor: colors.muted,
              }}
            >
              <Icon size={14} strokeWidth={1.75} color={colors.primary} />
              <Text style={{ color: colors.foreground, fontFamily: fonts.bold, fontSize: 12 }}>
                {label}
              </Text>
            </View>
          ))}
        </View>
      )}
    </View>
  );
}

/**
 * A inicial do nome como a capitular de um missal, no lugar da foto: fundo claro da paleta, letra
 * na cor dela e filete dourado. É desenho; o nome vem ao lado.
 */
function Capital({ name }: { readonly name: string }) {
  const { colors } = useTheme();
  const [initial = ''] = name.trim();
  return (
    <View
      testID="capital"
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      style={{
        width: 64,
        height: 64,
        alignItems: 'center',
        justifyContent: 'center',
        borderWidth: 1,
        borderColor: colors.border,
        borderRadius: 14,
        backgroundColor: colors.secondary,
      }}
    >
      <View
        style={{
          position: 'absolute',
          top: 5,
          right: 5,
          bottom: 5,
          left: 5,
          borderWidth: 1,
          borderColor: colors.gold,
          borderRadius: 9,
        }}
      />
      <Text style={{ color: colors.primary, fontFamily: fonts.bold, fontSize: 34, lineHeight: 38 }}>
        {initial.toUpperCase()}
      </Text>
    </View>
  );
}
