import type { ReactNode } from 'react';
import { View } from 'react-native';

import type { Profile } from '../api/models';
import { Avatar, Card, T } from './components';
import { colors, radius, spacing, tintFor } from './theme';

/** Kolorowa wizytówka na górze profilu — w tym samym kolorze co posty tej osoby. */
export function ProfileHeader({ profile, children }: { profile: Profile; children?: ReactNode }) {
  return (
    <Card style={{ backgroundColor: tintFor(profile.userId), borderRadius: radius.lg, alignItems: 'center', gap: spacing.sm, paddingVertical: spacing.xl }}>
      <Avatar userId={profile.userId} name={profile.displayName} url={profile.avatarUrl} size={96} background={colors.background} />
      <T variant="headlineSmall" accessibilityRole="header" numberOfLines={2} style={{ textAlign: 'center' }}>
        {profile.displayName}
      </T>
      {profile.bio ? <T style={{ textAlign: 'center' }}>{profile.bio}</T> : null}
      {children ? <View style={{ marginTop: spacing.sm }}>{children}</View> : null}
    </Card>
  );
}
