import { useQueryClient, type InfiniteData } from '@tanstack/react-query';
import { router } from 'expo-router';
import { useState } from 'react';
import { FlatList, Pressable, RefreshControl, View } from 'react-native';

import { api } from '../../../api/client';
import { errorMessage } from '../../../api/errors';
import { isCommunityMember, isCommunityOwner, type Community, type Page } from '../../../api/models';
import { usePagedList } from '../../../features/common';
import { CommunityTile, communityKeys, membersLabel } from '../../../features/communities';
import {
  Button,
  Card,
  EmptyState,
  ErrorText,
  Fab,
  Header,
  ListFooter,
  Loader,
  onTint,
  Pill,
  Row,
  T,
  TextField,
} from '../../../ui/components';
import { Dialog, useToast } from '../../../ui/overlays';
import { colors, radius, spacing, tintFor } from '../../../ui/theme';

type Tab = 'ALL' | 'MINE';

export default function CommunitiesScreen() {
  const queryClient = useQueryClient();
  const toast = useToast();
  const [tab, setTab] = useState<Tab>('ALL');
  const key = communityKeys.list(tab);
  const list = usePagedList(
    key,
    (page) => (tab === 'MINE' ? api.myCommunities(page, 20) : api.communities(page, 20)),
    (c: Community) => c.id,
    { errorAction: 'Nie udało się wczytać społeczności' },
  );
  const [creating, setCreating] = useState(false);

  const toggleMembership = async (community: Community) => {
    const join = !isCommunityMember(community);
    const snapshot = queryClient.getQueryData<InfiniteData<Page<Community>>>(key);
    queryClient.setQueryData<InfiniteData<Page<Community>>>(key, (data) =>
      data
        ? {
            ...data,
            pages: data.pages.map((p) => ({
              ...p,
              content:
                tab === 'MINE' && !join
                  ? p.content.filter((c) => c.id !== community.id)
                  : p.content.map((c) =>
                      c.id !== community.id
                        ? c
                        : { ...c, myRole: join ? 'MEMBER' : null, memberCount: Math.max(0, c.memberCount + (join ? 1 : -1)) },
                    ),
            })),
          }
        : data,
    );
    try {
      if (join) await api.joinCommunity(community.id);
      else await api.leaveCommunity(community.id);
      void queryClient.invalidateQueries({ queryKey: communityKeys.list(tab === 'ALL' ? 'MINE' : 'ALL') });
      void queryClient.invalidateQueries({ queryKey: communityKeys.detail(community.id) });
      void queryClient.invalidateQueries({ queryKey: ['feed'] });
    } catch (e) {
      queryClient.setQueryData(key, snapshot);
      toast(errorMessage(e, join ? 'Nie udało się dołączyć do społeczności' : 'Nie udało się opuścić społeczności'));
    }
  };

  let body;
  if (list.isLoading) body = <Loader />;
  else if (list.error)
    body = <EmptyState icon="cloud-off" message={list.error} action={<Button label="Spróbuj ponownie" onPress={() => list.refresh()} />} />;
  else if (list.items.length === 0)
    body = (
      <EmptyState
        icon="groups"
        message={tab === 'MINE' ? 'Nie należysz jeszcze do żadnej społeczności.' : 'Brak społeczności. Załóż pierwszą!'}
      />
    );
  else
    body = (
      <FlatList
        data={list.items}
        keyExtractor={(c) => c.id}
        contentContainerStyle={{ padding: spacing.lg, gap: spacing.md, paddingBottom: 96 }}
        onEndReached={list.loadMore}
        onEndReachedThreshold={0.5}
        refreshControl={
          <RefreshControl refreshing={list.isRefreshing} onRefresh={() => void list.refresh()} tintColor={colors.accent} colors={[colors.accent]} />
        }
        renderItem={({ item }) => <CommunityCard community={item} onToggleMembership={() => toggleMembership(item)} />}
        ListFooterComponent={<ListFooter loading={list.isLoadingMore} error={list.appendError} onRetry={list.retryMore} />}
      />
    );

  return (
    <View style={{ flex: 1 }}>
      <Header title="Społeczności" large />
      <Row gap={spacing.sm} style={{ paddingHorizontal: spacing.lg, paddingBottom: spacing.sm }}>
        <Pill label="Wszystkie" selected={tab === 'ALL'} onPress={() => setTab('ALL')} />
        <Pill label="Moje" selected={tab === 'MINE'} onPress={() => setTab('MINE')} />
      </Row>
      {body}
      <Fab icon="add" label="Nowa społeczność" onPress={() => setCreating(true)} />
      <CreateCommunityDialog
        visible={creating}
        onDismiss={() => setCreating(false)}
        onCreated={(created) => {
          setCreating(false);
          toast('Utworzono społeczność');
          void queryClient.invalidateQueries({ queryKey: communityKeys.all });
          router.push({ pathname: '/community/[id]', params: { id: created.id } });
        }}
      />
    </View>
  );
}

function CommunityCard({ community, onToggleMembership }: { community: Community; onToggleMembership: () => void }) {
  return (
    // Przycisk członkostwa leży obok klikalnej części karty, nie w niej: zagnieżdżone przyciski czytnik ekranu
    // łączy w jeden element, a w przeglądarce to niepoprawny HTML (<button> w <button>).
    <Card style={{ backgroundColor: tintFor(community.id), borderRadius: radius.lg }}>
      <Row style={{ alignItems: 'flex-start' }}>
        <Pressable
          onPress={() => router.push({ pathname: '/community/[id]', params: { id: community.id } })}
          accessibilityRole="button"
          accessibilityLabel={community.name}
          style={({ pressed }) => [{ flex: 1, flexDirection: 'row', alignItems: 'flex-start', gap: spacing.md }, pressed && { opacity: 0.85 }]}
        >
          <CommunityTile name={community.name} />
          <View style={{ flex: 1, gap: 2 }}>
            <T variant="titleMedium" numberOfLines={1}>
              {community.name}
            </T>
            {community.description ? (
              <T color={colors.textSecondary} numberOfLines={2}>
                {community.description}
              </T>
            ) : null}
            <T variant="bodySmall" color={colors.textSecondary}>
              {membersLabel(community.memberCount)}
            </T>
            {community.ownerDisplayName ? (
              <T variant="bodySmall" color={colors.textSecondary} numberOfLines={1}>
                {`Założyciel: ${community.ownerDisplayName}`}
              </T>
            ) : null}
          </View>
        </Pressable>
        {isCommunityOwner(community) ? (
          <T variant="labelLarge" color={colors.accent}>
            Właściciel
          </T>
        ) : isCommunityMember(community) ? (
          <Button kind="secondary" tone={onTint} label="Opuść" onPress={onToggleMembership} />
        ) : (
          <Button label="Dołącz" onPress={onToggleMembership} />
        )}
      </Row>
    </Card>
  );
}

function CreateCommunityDialog({
  visible,
  onDismiss,
  onCreated,
}: {
  visible: boolean;
  onDismiss: () => void;
  onCreated: (community: Community) => void;
}) {
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const canCreate = name.trim().length > 0 && name.length <= 100 && !busy;

  const close = () => {
    if (busy) return;
    setName('');
    setDescription('');
    setError(null);
    onDismiss();
  };

  const create = async () => {
    if (!canCreate) return;
    setBusy(true);
    setError(null);
    try {
      const created = await api.createCommunity(name.trim(), description.trim() || null);
      setName('');
      setDescription('');
      onCreated(created);
    } catch (e) {
      setError(errorMessage(e, 'Nie udało się utworzyć społeczności'));
    } finally {
      setBusy(false);
    }
  };

  return (
    <Dialog
      visible={visible}
      title="Nowa społeczność"
      onDismiss={close}
      actions={
        <>
          <Button kind="text" label="Anuluj" disabled={busy} onPress={close} />
          <Button kind="text" label={busy ? 'Tworzenie…' : 'Utwórz'} disabled={!canCreate} onPress={create} />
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
