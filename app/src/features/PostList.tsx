import type { QueryKey } from '@tanstack/react-query';
import { useState, type ReactElement } from 'react';
import { FlatList, RefreshControl, View } from 'react-native';

import type { Page, Post } from '../api/models';
import { Button, EmptyState, ListFooter, Loader, T } from '../ui/components';
import { useToast } from '../ui/overlays';
import { colors, spacing } from '../ui/theme';
import { useMyUserId, usePagedList } from './common';
import { PostItem } from './PostItem';
import { ReportDialog, reportThanks, type ReportTarget } from './ReportDialog';

/**
 * Lista postów z nagłówkiem (PostListSection): profil użytkownika, społeczność.
 * Doładowuje kolejne strony, obsługuje zgłoszenia i odświeżanie gestem.
 */
export function PostList({
  queryKey,
  fetchPage,
  header,
  emptyText,
  enabled = true,
  canModerate = false,
  onRefresh,
  refetchOnOpen = false,
}: {
  queryKey: QueryKey;
  fetchPage: (page: number) => Promise<Page<Post>>;
  header: ReactElement;
  emptyText: string;
  enabled?: boolean;
  canModerate?: boolean;
  onRefresh?: () => void;
  refetchOnOpen?: boolean;
}) {
  const me = useMyUserId();
  const toast = useToast();
  const list = usePagedList(queryKey, fetchPage, (p: Post) => p.id, {
    enabled,
    errorAction: 'Nie udało się wczytać postów',
    refetchOnOpen,
  });
  const [reporting, setReporting] = useState<ReportTarget | null>(null);

  let empty: ReactElement | undefined;
  if (list.isLoading) empty = <View style={{ padding: spacing.xl }}><Loader /></View>;
  else if (list.error)
    empty = (
      <EmptyState
        icon="cloud-off"
        message={list.error}
        action={<Button kind="text" label="Spróbuj ponownie" onPress={() => list.refresh()} />}
      />
    );
  else
    empty = (
      <T color={colors.textSecondary} style={{ padding: spacing.lg }}>
        {emptyText}
      </T>
    );

  return (
    <>
      <FlatList
        data={list.items}
        keyExtractor={(p) => p.id}
        ListHeaderComponent={header}
        ListEmptyComponent={empty}
        renderItem={({ item }) => (
          <PostItem post={item} currentUserId={me} canModerate={canModerate} onReport={setReporting} />
        )}
        ItemSeparatorComponent={() => <View style={{ height: spacing.md }} />}
        contentContainerStyle={{ padding: spacing.lg, paddingBottom: 96 }}
        onEndReached={list.loadMore}
        onEndReachedThreshold={0.5}
        refreshControl={
          <RefreshControl
            refreshing={list.isRefreshing}
            onRefresh={() => {
              onRefresh?.();
              void list.refresh();
            }}
            tintColor={colors.accent}
            colors={[colors.accent]}
          />
        }
        ListFooterComponent={
          list.items.length > 0 ? (
            <ListFooter loading={list.isLoadingMore} error={list.appendError} onRetry={list.retryMore} />
          ) : undefined
        }
      />
      <ReportDialog
        target={reporting}
        onDismiss={() => setReporting(null)}
        onReported={(t) => {
          setReporting(null);
          toast(reportThanks(t.inCommunity));
        }}
      />
    </>
  );
}
