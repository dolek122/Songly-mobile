import { useQuery, useQueryClient } from '@tanstack/react-query';
import { router, useLocalSearchParams } from 'expo-router';
import { useState, type ReactElement } from 'react';
import { FlatList, View } from 'react-native';

import { api } from '../../../api/client';
import { errorMessage, isApiError } from '../../../api/errors';
import {
  isCommunityMember,
  isCommunityModerator,
  isCommunityOwner,
  type BanDetails,
  type Community,
  type CommunityMember,
} from '../../../api/models';
import { formatDate, formatDateTime } from '../../../lib/relativeTime';
import { REFETCH_ON_OPEN, useMyUserId, usePagedList } from '../../../features/common';
import { CommunityTile, communityKeys, membersLabel } from '../../../features/communities';
import { CommunityModeration } from '../../../features/CommunityModeration';
import { appealLabel } from '../../../features/moderation';
import { PostList } from '../../../features/PostList';
import { postKeys } from '../../../features/posts';
import {
  Button,
  Card,
  Centered,
  ErrorText,
  Header,
  IconButton,
  KeyboardAware,
  ListFooter,
  onTint,
  Pill,
  Row,
  T,
  TextField,
} from '../../../ui/components';
import { ActionSheet, Dialog, useToast } from '../../../ui/overlays';
import { PersonRow } from '../../../ui/PersonRow';
import { colors, radius, spacing, tintFor } from '../../../ui/theme';

type Tab = 'POSTS' | 'MEMBERS' | 'MODERATION';
const BAN_DURATIONS: (number | null)[] = [1, 7, 30, null];

export default function CommunityDetailScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const queryClient = useQueryClient();
  const toast = useToast();
  const me = useMyUserId();
  const community = useQuery({ queryKey: communityKeys.detail(id), queryFn: () => api.community(id), ...REFETCH_ON_OPEN });
  const membership = useQuery({
    queryKey: ['communities', 'membership', id],
    queryFn: () => api.membershipStatus(id).catch(() => null),
    ...REFETCH_ON_OPEN,
  });
  const members = usePagedList(communityKeys.members(id), (p) => api.communityMembers(id, p, 20), (m: CommunityMember) => m.userId, {
    refetchOnOpen: true,
  });
  const [tab, setTab] = useState<Tab>('POSTS');
  const [busy, setBusy] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const [editing, setEditing] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [banTarget, setBanTarget] = useState<CommunityMember | null>(null);
  const [roleBusyId, setRoleBusyId] = useState<string | null>(null);

  const reload = () => {
    void queryClient.invalidateQueries({ queryKey: communityKeys.detail(id) });
    void queryClient.invalidateQueries({ queryKey: communityKeys.members(id) });
    void queryClient.invalidateQueries({ queryKey: ['communities', 'membership', id] });
  };

  if (!community.data) {
    const notFound = isApiError(community.error) && community.error.status === 404;
    return (
      <View style={{ flex: 1 }}>
        <Header title="" back />
        <Centered>
          {community.isPending ? null : (
            <>
              <T>{notFound ? 'Ta społeczność już nie istnieje.' : errorMessage(community.error, 'Nie udało się wczytać społeczności')}</T>
              {notFound ? null : <Button label="Spróbuj ponownie" onPress={() => community.refetch()} />}
            </>
          )}
        </Centered>
      </View>
    );
  }

  const c = community.data;
  const canModerate = isCommunityModerator(c);
  const banned = membership.data?.status === 'BANNED';
  const canWrite = isCommunityMember(c) && !banned;

  const toggleMembership = async () => {
    if (busy) return;
    const join = !isCommunityMember(c);
    setBusy(true);
    try {
      if (join) await api.joinCommunity(id);
      else await api.leaveCommunity(id);
      reload();
      void queryClient.invalidateQueries({ queryKey: ['communities', 'list'] });
      void queryClient.invalidateQueries({ queryKey: ['feed'] });
      toast(join ? 'Dołączono' : 'Opuszczono');
    } catch (e) {
      toast(errorMessage(e, join ? 'Nie udało się dołączyć' : 'Nie udało się opuścić'));
    } finally {
      setBusy(false);
    }
  };

  const toggleModerator = async (member: CommunityMember) => {
    if (roleBusyId) return;
    const role = member.role === 'MODERATOR' ? 'MEMBER' : 'MODERATOR';
    setRoleBusyId(member.userId);
    try {
      await api.setMemberRole(id, member.userId, role);
      void queryClient.invalidateQueries({ queryKey: communityKeys.members(id) });
      toast(role === 'MODERATOR' ? `${member.displayName} jest teraz moderatorem` : `${member.displayName} nie jest już moderatorem`);
    } catch (e) {
      toast(errorMessage(e, 'Nie udało się zmienić roli'));
    } finally {
      setRoleBusyId(null);
    }
  };

  const names = new Map(members.items.map((m) => [m.userId, m.displayName]));
  const displayNameOf = (userId?: string | null) => (userId && names.get(userId)) || 'użytkownik spoza listy członków';

  const header: ReactElement = (
    <View style={{ gap: spacing.md, marginBottom: spacing.md }}>
      <Card style={{ backgroundColor: tintFor(c.id), borderRadius: radius.lg, gap: spacing.md }}>
        <Row style={{ alignItems: 'flex-start' }}>
          <CommunityTile name={c.name} size={64} />
          <View style={{ flex: 1, gap: 2 }}>
            <T variant="headlineSmall">{c.name}</T>
            <T variant="bodySmall" color={colors.textSecondary}>
              {membersLabel(c.memberCount)}
              {c.ownerDisplayName ? ` · założyciel: ${c.ownerDisplayName}` : ''}
            </T>
          </View>
        </Row>
        {c.description ? <T>{c.description}</T> : null}
        {isCommunityOwner(c) ? (
          <T variant="bodySmall" color={colors.textSecondary}>
            Jesteś właścicielem tej społeczności.
          </T>
        ) : isCommunityMember(c) ? (
          <Button kind="secondary" tone={onTint} label={busy ? '…' : 'Opuść społeczność'} disabled={busy} onPress={toggleMembership} style={{ alignSelf: 'flex-start' }} />
        ) : !banned ? (
          <Button label={busy ? '…' : 'Dołącz'} disabled={busy} onPress={toggleMembership} style={{ alignSelf: 'flex-start' }} />
        ) : null}
      </Card>
      <Row gap={spacing.sm} style={{ flexWrap: 'wrap' }}>
        <Pill label="Posty" selected={tab === 'POSTS'} onPress={() => setTab('POSTS')} />
        <Pill label={`Członkowie (${c.memberCount})`} selected={tab === 'MEMBERS'} onPress={() => setTab('MEMBERS')} />
        {canModerate ? <Pill label="Moderacja" selected={tab === 'MODERATION'} onPress={() => setTab('MODERATION')} /> : null}
      </Row>
      {tab === 'POSTS' && banned && membership.data?.ban ? (
        <BanBanner communityId={id} ban={membership.data.ban} onChanged={() => membership.refetch()} />
      ) : null}
      {tab === 'POSTS' && canWrite ? (
        <Button
          kind="secondary"
          icon="edit"
          label="Napisz post w społeczności"
          onPress={() => router.push({ pathname: '/new-post', params: { communityId: id } })}
        />
      ) : null}
    </View>
  );

  let body: ReactElement;
  if (tab === 'POSTS') {
    body = (
      <PostList
        queryKey={postKeys.byCommunity(id)}
        fetchPage={(page) => api.communityPosts(id, page)}
        header={header}
        emptyText="W tej społeczności nie ma jeszcze postów."
        canModerate={canModerate}
        onRefresh={reload}
        refetchOnOpen
      />
    );
  } else if (tab === 'MEMBERS') {
    body = (
      <FlatList
        data={members.items}
        keyExtractor={(m) => m.userId}
        ListHeaderComponent={header}
        contentContainerStyle={{ padding: spacing.lg }}
        onEndReached={members.loadMore}
        onEndReachedThreshold={0.5}
        renderItem={({ item }) => {
          const owner = item.role === 'OWNER';
          const canBan = canModerate && !owner && item.userId !== me;
          const canManageRole = isCommunityOwner(c) && !owner;
          return (
            <PersonRow
              userId={item.userId}
              name={item.displayName}
              avatarUrl={item.avatarUrl}
              subtitle={[
                owner ? 'Właściciel' : item.role === 'MODERATOR' ? 'Moderator' : null,
                `w społeczności od ${formatDate(item.joinedAt)}`,
              ]
                .filter(Boolean)
                .join(' · ')}
              onPress={() => router.push({ pathname: '/user/[id]', params: { id: item.userId } })}
              menu={[
                ...(canManageRole
                  ? [
                      {
                        label: item.role === 'MODERATOR' ? 'Odbierz moderatora' : 'Nadaj moderatora',
                        icon: 'shield' as const,
                        onPress: () => toggleModerator(item),
                      },
                    ]
                  : []),
                ...(canBan ? [{ label: 'Zbanuj', icon: 'gavel' as const, danger: true, onPress: () => setBanTarget(item) }] : []),
              ]}
            >
              {roleBusyId === item.userId ? <T variant="bodySmall">…</T> : null}
            </PersonRow>
          );
        }}
        ListFooterComponent={<ListFooter loading={members.isLoadingMore} error={members.appendError} onRetry={members.retryMore} />}
      />
    );
  } else {
    body = <CommunityModeration communityId={id} header={header} displayNameOf={displayNameOf} />;
  }

  return (
    <KeyboardAware>
      <Header
        title=""
        back
        actions={
          isCommunityOwner(c) ? <IconButton name="more-vert" label="Zarządzaj społecznością" onPress={() => setMenuOpen(true)} /> : null
        }
      />
      {body}
      <ActionSheet
        visible={menuOpen}
        onDismiss={() => setMenuOpen(false)}
        items={[
          { label: 'Edytuj społeczność', icon: 'edit', onPress: () => { setMenuOpen(false); setEditing(true); } },
          { label: 'Usuń społeczność', icon: 'delete-outline', danger: true, onPress: () => { setMenuOpen(false); setDeleting(true); } },
        ]}
      />
      <EditCommunityDialog
        visible={editing}
        community={c}
        onDismiss={() => setEditing(false)}
        onSaved={(updated) => {
          setEditing(false);
          queryClient.setQueryData(communityKeys.detail(id), updated);
          void queryClient.invalidateQueries({ queryKey: ['communities', 'list'] });
          toast('Zapisano zmiany');
        }}
      />
      <DeleteCommunityDialog
        visible={deleting}
        communityId={id}
        onDismiss={() => setDeleting(false)}
        onDeleted={() => {
          setDeleting(false);
          void queryClient.invalidateQueries({ queryKey: communityKeys.all });
          void queryClient.invalidateQueries({ queryKey: ['feed'] });
          toast('Usunięto społeczność');
          router.back();
        }}
      />
      <BanMemberDialog
        communityId={id}
        member={banTarget}
        onDismiss={() => setBanTarget(null)}
        onBanned={(member) => {
          setBanTarget(null);
          reload();
          void queryClient.invalidateQueries({ queryKey: ['moderation', id] });
          toast(`Zbanowano: ${member.displayName}`);
        }}
      />
    </KeyboardAware>
  );
}

function BanBanner({ communityId, ban, onChanged }: { communityId: string; ban: BanDetails; onChanged: () => void }) {
  const [text, setText] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const canAppeal = text.trim().length > 0 && text.length <= 1000 && !busy;

  const act = async (call: () => Promise<unknown>) => {
    setBusy(true);
    setError(null);
    try {
      await call();
      setText('');
      onChanged();
    } catch (e) {
      setError(errorMessage(e, 'Nie udało się wysłać odwołania'));
    } finally {
      setBusy(false);
    }
  };

  const status = appealLabel(ban.appealStatus);
  return (
    <Card style={{ gap: spacing.sm, backgroundColor: colors.errorContainer }}>
      <T variant="titleSmall" color={colors.onErrorContainer}>
        {ban.expiresAt
          ? `Masz zakaz publikowania w tej społeczności do ${formatDateTime(ban.expiresAt)}.`
          : 'Masz bezterminowy zakaz publikowania w tej społeczności.'}
      </T>
      {ban.reason ? <T color={colors.onErrorContainer}>{`Powód: ${ban.reason}`}</T> : null}
      {ban.appealStatus == null ? (
        <>
          <TextField
            label="Odwołanie do moderacji"
            value={text}
            onChangeText={(v) => { setText(v); setError(null); }}
            multiline
            maxLength={1000}
            editable={!busy}
            helper={`${text.length}/1000 · można się odwołać tylko raz`}
          />
          <Button
            label={busy ? 'Wysyłanie…' : 'Odwołaj się'}
            disabled={!canAppeal}
            onPress={() => act(() => api.appealBan(communityId, text.trim()))}
            style={{ alignSelf: 'flex-end' }}
          />
        </>
      ) : (
        <>
          {status ? <T variant="labelLarge" color={colors.onErrorContainer}>{status}</T> : null}
          {ban.appealStatus === 'REJECTED' ? (
            <Button
              kind="secondary"
              label={busy ? 'Wysyłanie…' : 'Przekaż administracji'}
              disabled={busy}
              onPress={() => act(() => api.escalateBanAppeal(communityId))}
              style={{ alignSelf: 'flex-end' }}
            />
          ) : null}
        </>
      )}
      {error ? <ErrorText>{error}</ErrorText> : null}
    </Card>
  );
}

function BanMemberDialog({
  communityId,
  member,
  onDismiss,
  onBanned,
}: {
  communityId: string;
  member: CommunityMember | null;
  onDismiss: () => void;
  onBanned: (member: CommunityMember) => void;
}) {
  const [reason, setReason] = useState('');
  const [days, setDays] = useState<number | null>(7);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const close = () => {
    if (busy) return;
    setReason('');
    setDays(7);
    setError(null);
    onDismiss();
  };

  const ban = async () => {
    if (!member || busy || reason.length > 500) return;
    setBusy(true);
    setError(null);
    try {
      await api.banMember(communityId, member.userId, reason.trim() || null, days);
      setReason('');
      setDays(7);
      onBanned(member);
    } catch (e) {
      setError(errorMessage(e, 'Nie udało się zbanować'));
    } finally {
      setBusy(false);
    }
  };

  return (
    <Dialog
      visible={member != null}
      title={`Zbanować: ${member?.displayName ?? ''}?`}
      onDismiss={close}
      actions={
        <>
          <Button kind="text" label="Anuluj" disabled={busy} onPress={close} />
          <Button kind="dangerText" label={busy ? 'Banowanie…' : 'Zbanuj'} disabled={busy || reason.length > 500} onPress={ban} />
        </>
      }
    >
      <T variant="bodySmall">Ban odbiera członkostwo i możliwość pisania. Powód zobaczy zbanowana osoba.</T>
      <Row gap={spacing.xs} style={{ flexWrap: 'wrap' }}>
        {BAN_DURATIONS.map((d) => (
          <Pill key={String(d)} label={d == null ? 'Na zawsze' : `${d} d`} selected={days === d} onPress={() => setDays(d)} />
        ))}
      </Row>
      <TextField
        label="Powód (opcjonalnie)"
        value={reason}
        onChangeText={(v) => { setReason(v); setError(null); }}
        multiline
        maxLength={500}
        editable={!busy}
        error={error}
      />
    </Dialog>
  );
}

function EditCommunityDialog({
  visible,
  community,
  onDismiss,
  onSaved,
}: {
  visible: boolean;
  community: Community;
  onDismiss: () => void;
  onSaved: (community: Community) => void;
}) {
  const [name, setName] = useState(community.name);
  const [description, setDescription] = useState(community.description ?? '');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [lastVisible, setLastVisible] = useState(visible);
  if (visible !== lastVisible) {
    setLastVisible(visible);
    if (visible) {
      setName(community.name);
      setDescription(community.description ?? '');
      setError(null);
    }
  }
  const canSave = name.trim().length > 0 && name.length <= 100 && !busy;

  const save = async () => {
    if (!canSave) return;
    setBusy(true);
    setError(null);
    try {
      onSaved(await api.updateCommunity(community.id, name.trim(), description.trim() || null));
    } catch (e) {
      setError(errorMessage(e, 'Nie udało się zapisać zmian'));
    } finally {
      setBusy(false);
    }
  };

  return (
    <Dialog
      visible={visible}
      title="Edytuj społeczność"
      onDismiss={() => !busy && onDismiss()}
      actions={
        <>
          <Button kind="text" label="Anuluj" disabled={busy} onPress={onDismiss} />
          <Button kind="text" label={busy ? 'Zapisywanie…' : 'Zapisz'} disabled={!canSave} onPress={save} />
        </>
      }
    >
      <TextField label="Nazwa" value={name} onChangeText={(v) => { setName(v); setError(null); }} maxLength={100} editable={!busy} />
      <TextField
        label="Opis (opcjonalny)"
        value={description}
        onChangeText={(v) => { setDescription(v); setError(null); }}
        multiline
        maxLength={1000}
        editable={!busy}
      />
      {error ? <ErrorText>{error}</ErrorText> : null}
    </Dialog>
  );
}

function DeleteCommunityDialog({
  visible,
  communityId,
  onDismiss,
  onDeleted,
}: {
  visible: boolean;
  communityId: string;
  onDismiss: () => void;
  onDeleted: () => void;
}) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const remove = async () => {
    setBusy(true);
    setError(null);
    try {
      await api.deleteCommunity(communityId);
      onDeleted();
    } catch (e) {
      setError(errorMessage(e, 'Nie udało się usunąć społeczności'));
    } finally {
      setBusy(false);
    }
  };

  return (
    <Dialog
      visible={visible}
      title="Usunąć społeczność?"
      onDismiss={() => !busy && onDismiss()}
      actions={
        <>
          <Button kind="text" label="Anuluj" disabled={busy} onPress={onDismiss} />
          <Button kind="dangerText" label={busy ? 'Usuwanie…' : 'Usuń'} disabled={busy} onPress={remove} />
        </>
      }
    >
      <T>Ta operacja jest nieodwracalna — społeczność i członkostwa zostaną trwale usunięte.</T>
      {error ? <ErrorText>{error}</ErrorText> : null}
    </Dialog>
  );
}
