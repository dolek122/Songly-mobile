import { useQuery } from '@tanstack/react-query';
import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { ScrollView } from 'react-native';

import { api } from '../../../api/client';
import { errorMessage, isApiError } from '../../../api/errors';
import { REFETCH_ON_OPEN, useMyUserId } from '../../../features/common';
import { postKeys } from '../../../features/posts';
import { PostItem } from '../../../features/PostItem';
import { ReportDialog, reportThanks, type ReportTarget } from '../../../features/ReportDialog';
import { Button, Centered, EmptyState, Header, T } from '../../../ui/components';
import { colors, spacing } from '../../../ui/theme';

export default function PostDetailScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const me = useMyUserId();
  const post = useQuery({ queryKey: postKeys.detail(id), queryFn: () => api.post(id), ...REFETCH_ON_OPEN });
  const [reporting, setReporting] = useState<ReportTarget | null>(null);
  const [reportedNotice, setReportedNotice] = useState<string | null>(null);

  let body;
  if (post.isPending) {
    body = <Centered />;
  } else if (post.isError) {
    const message =
      isApiError(post.error) && post.error.status === 404
        ? 'Ten post nie jest już dostępny.'
        : errorMessage(post.error, 'Nie udało się wczytać posta');
    body = <EmptyState icon="cloud-off" message={message} action={<Button label="Spróbuj ponownie" onPress={() => post.refetch()} />} />;
  } else {
    const p = post.data;
    body = (
      <ScrollView contentContainerStyle={{ padding: spacing.lg, gap: spacing.md }}>
        <PostItem post={p} currentUserId={me} onReport={setReporting} onDeleted={() => router.back()} />
        {reportedNotice ? <T color={colors.accent}>{reportedNotice}</T> : null}
        <Button
          kind="secondary"
          label={`Pokaż komentarze (${p.commentCount})`}
          onPress={() => router.push({ pathname: '/comments/[postId]', params: { postId: p.id } })}
        />
      </ScrollView>
    );
  }

  return (
    <>
      <Header title="Post" back />
      {body}
      <ReportDialog
        target={reporting}
        onDismiss={() => setReporting(null)}
        onReported={(t) => {
          setReporting(null);
          setReportedNotice(reportThanks(t.inCommunity));
        }}
      />
    </>
  );
}
