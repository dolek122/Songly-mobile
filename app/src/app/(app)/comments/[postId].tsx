import { useQuery, useQueryClient } from '@tanstack/react-query';
import { router, useLocalSearchParams } from 'expo-router';
import { useId, useState } from 'react';
import { FlatList, KeyboardAvoidingView, Platform, Pressable, TextInput, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { api } from '../../../api/client';
import { errorMessage } from '../../../api/errors';
import { isCommunityModerator, type Comment } from '../../../api/models';
import { relativeTime } from '../../../lib/relativeTime';
import { usePagedList, useMyUserId } from '../../../features/common';
import { postKeys, usePostActions } from '../../../features/posts';
import { ReportDialog, reportThanks, type ReportTarget } from '../../../features/ReportDialog';
import { Avatar, Button, Centered, Divider, ErrorText, Header, Icon, ListFooter, Loader, Row, T } from '../../../ui/components';
import { confirm } from '../../../ui/overlays';
import { colors, spacing } from '../../../ui/theme';

const MAX_COMMENT_LENGTH = 500;

export default function CommentsScreen() {
  const commentInputId = useId();
  const { postId } = useLocalSearchParams<{ postId: string }>();
  const insets = useSafeAreaInsets();
  const queryClient = useQueryClient();
  const me = useMyUserId();
  const { adjustCommentCount } = usePostActions();
  const commentsKey = ['comments', postId];
  const list = usePagedList(commentsKey, (page) => api.comments(postId, page), (c: Comment) => c.id, {
    errorAction: 'Nie udało się wczytać komentarzy',
    refetchOnOpen: true,
  });

  // Czy post jest w społeczności i czy moderuję ją (moderator może usuwać cudze komentarze).
  const context = useQuery({
    queryKey: ['comments-context', postId],
    queryFn: async () => {
      const post = await queryClient.fetchQuery({ queryKey: postKeys.detail(postId), queryFn: () => api.post(postId) });
      if (!post.communityId) return { inCommunity: false, canModerate: false };
      const community = await api.community(post.communityId);
      return { inCommunity: true, canModerate: isCommunityModerator(community) };
    },
  });
  const canModerate = context.data?.canModerate ?? false;

  const [draft, setDraft] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [reported, setReported] = useState<Set<string>>(new Set());
  const [reporting, setReporting] = useState<ReportTarget | null>(null);
  const [added, setAdded] = useState<Comment[]>([]);
  const [removed, setRemoved] = useState<Set<string>>(new Set());

  const comments = [...list.items, ...added.filter((a) => !list.items.some((c) => c.id === a.id))].filter((c) => !removed.has(c.id));
  const remaining = MAX_COMMENT_LENGTH - draft.length;
  const canSubmit = draft.trim() !== '' && remaining >= 0 && !submitting;

  const submit = async () => {
    if (!canSubmit) return;
    setSubmitting(true);
    setSubmitError(null);
    try {
      const comment = await api.addComment(postId, draft.trim());
      setAdded((a) => [...a, comment]);
      setDraft('');
      adjustCommentCount(postId, 1);
    } catch (e) {
      setSubmitError(errorMessage(e, 'Nie udało się dodać komentarza'));
    } finally {
      setSubmitting(false);
    }
  };

  const remove = (comment: Comment) => {
    const doDelete = async () => {
      setRemoved((r) => new Set(r).add(comment.id));
      setActionError(null);
      try {
        await api.deleteComment(postId, comment.id);
        adjustCommentCount(postId, -1);
      } catch (e) {
        setRemoved((r) => {
          const next = new Set(r);
          next.delete(comment.id);
          return next;
        });
        setActionError(errorMessage(e, 'Nie udało się usunąć komentarza'));
      }
    };
    if (canModerate && comment.authorId !== me) {
      confirm({
        title: 'Usunąć komentarz?',
        message: 'Autor dostanie powiadomienie, że moderacja usunęła jego komentarz. Tej operacji nie można cofnąć.',
        confirmLabel: 'Usuń',
        onConfirm: doDelete,
      });
    } else {
      void doDelete();
    }
  };

  const canReport = (c: Comment) =>
    me != null && context.data != null && !canModerate && c.authorId !== me && !reported.has(c.id);

  return (
    <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <Header title="Komentarze" back />
      {list.isLoading ? (
        <Centered />
      ) : list.error ? (
        <Centered>
          <T style={{ textAlign: 'center', padding: spacing.lg }}>{list.error}</T>
          <Button kind="text" label="Spróbuj ponownie" onPress={() => list.refresh()} />
        </Centered>
      ) : (
        <FlatList
          style={{ flex: 1 }}
          data={comments}
          keyExtractor={(c) => c.id}
          contentContainerStyle={{ padding: spacing.lg, gap: spacing.lg, flexGrow: 1 }}
          onEndReached={list.loadMore}
          ListHeaderComponent={
            <View style={{ gap: spacing.sm }}>
              {notice ? <T color={colors.green} accessibilityLiveRegion="polite">{notice}</T> : null}
              {actionError ? <ErrorText>{actionError}</ErrorText> : null}
            </View>
          }
          ListEmptyComponent={
            <T color={colors.textSecondary} style={{ textAlign: 'center', marginTop: spacing.xxl }}>
              Brak komentarzy. Bądź pierwszy!
            </T>
          }
          renderItem={({ item }) => (
            <CommentRow
              comment={item}
              canDelete={item.authorId === me || canModerate}
              onDelete={() => remove(item)}
              onReport={
                canReport(item)
                  ? () => setReporting({ postId, commentId: item.id, inCommunity: context.data?.inCommunity ?? false })
                  : undefined
              }
            />
          )}
          ListFooterComponent={<ListFooter loading={list.isLoadingMore} error={list.appendError} onRetry={list.retryMore} />}
        />
      )}
      <View style={{ paddingBottom: insets.bottom }}>
        <Divider />
        {submitError ? (
          <T variant="bodySmall" color={colors.error} style={{ paddingHorizontal: spacing.lg }}>
            {submitError}
          </T>
        ) : null}
        <Row gap={spacing.sm} style={{ paddingHorizontal: spacing.md, paddingVertical: spacing.sm }}>
          <TextInput
            value={draft}
            onChangeText={(v) => {
              setDraft(v);
              setSubmitError(null);
            }}
            placeholder="Dodaj komentarz…"
            placeholderTextColor={colors.outline}
            editable={!submitting}
            multiline
            accessibilityLabel="Treść komentarza"
            testID="Treść komentarza"
            nativeID={commentInputId}
            style={{
              flex: 1,
              maxHeight: 120,
              minHeight: 48,
              borderRadius: 24,
              borderWidth: 1,
              borderColor: remaining < 0 ? colors.error : colors.outline,
              paddingHorizontal: spacing.lg,
              paddingVertical: spacing.md,
              color: colors.text,
              fontSize: 16,
            }}
          />
          <Pressable
            onPress={submit}
            disabled={!canSubmit}
            accessibilityRole="button"
            accessibilityLabel="Wyślij komentarz"
            testID="Wyślij komentarz"
            style={{
              width: 48,
              height: 48,
              borderRadius: 24,
              backgroundColor: canSubmit ? colors.green : colors.surfaceHigh,
              alignItems: 'center',
              justifyContent: 'center',
            }}
          >
            {submitting ? <Loader size="small" /> : <Icon name="send" color={canSubmit ? colors.onGreen : colors.textSecondary} />}
          </Pressable>
        </Row>
      </View>
      <ReportDialog
        target={reporting}
        onDismiss={() => setReporting(null)}
        onReported={(t) => {
          setReporting(null);
          if (t.commentId) setReported((r) => new Set(r).add(t.commentId!));
          setNotice(reportThanks(t.inCommunity));
        }}
      />
    </KeyboardAvoidingView>
  );
}

function CommentRow({
  comment,
  canDelete,
  onDelete,
  onReport,
}: {
  comment: Comment;
  canDelete: boolean;
  onDelete: () => void;
  onReport?: () => void;
}) {
  const openProfile = () => router.push({ pathname: '/user/[id]', params: { id: comment.authorId } });
  return (
    <Row gap={10} style={{ alignItems: 'flex-start' }}>
      <Pressable onPress={openProfile} accessible={false}>
        <Avatar name={comment.authorDisplayName} url={comment.authorAvatarUrl} size={36} />
      </Pressable>
      <View style={{ flex: 1 }}>
        <Row gap={spacing.sm}>
          <Pressable onPress={openProfile} accessibilityRole="button" accessibilityHint="Otwórz profil">
            <T variant="titleSmall">{comment.authorDisplayName}</T>
          </Pressable>
          <T variant="labelSmall" color={colors.textSecondary} style={{ flex: 1 }}>
            {relativeTime(comment.createdAt)}
          </T>
          {onReport ? (
            <Pressable onPress={onReport} accessibilityRole="button" accessibilityLabel="Zgłoś komentarz" hitSlop={8}>
              <T variant="labelLarge" color={colors.textSecondary}>
                Zgłoś
              </T>
            </Pressable>
          ) : null}
          {canDelete ? (
            <Pressable onPress={onDelete} accessibilityRole="button" accessibilityLabel="Usuń komentarz" hitSlop={8}>
              <T variant="labelLarge" color={colors.error}>
                Usuń
              </T>
            </Pressable>
          ) : null}
        </Row>
        <T style={{ marginTop: 2 }} selectable>
          {comment.content}
        </T>
      </View>
    </Row>
  );
}
