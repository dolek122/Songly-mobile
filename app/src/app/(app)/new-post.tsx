import { useQueryClient } from '@tanstack/react-query';
import { Image } from 'expo-image';
import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { KeyboardAvoidingView, Platform, ScrollView, View } from 'react-native';

import { api } from '../../api/client';
import { errorMessage, hasErrorCode } from '../../api/errors';
import type { PostImage } from '../../api/models';
import { pickImage } from '../../features/images';
import { postKeys } from '../../features/posts';
import { Button, ErrorText, Header, Loader, Row, T, TextField } from '../../ui/components';
import { colors, radius, spacing } from '../../ui/theme';

const MAX_POST_LENGTH = 1000;

/** Nowy post w feedzie albo (z parametrem communityId) w społeczności. */
export default function CreatePostScreen() {
  const { communityId } = useLocalSearchParams<{ communityId?: string }>();
  const queryClient = useQueryClient();
  const [content, setContent] = useState('');
  const [image, setImage] = useState<PostImage | null>(null);
  const [uploading, setUploading] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const remaining = MAX_POST_LENGTH - content.length;
  const canSubmit = content.trim() !== '' && remaining >= 0 && !submitting && !uploading;

  const attachImage = async () => {
    if (uploading) return;
    setError(null);
    let file;
    try {
      file = await pickImage();
    } catch {
      setError('Nie udało się odczytać wybranego zdjęcia.');
      return;
    }
    if (!file) return;
    setUploading(true);
    try {
      setImage(await api.uploadPostImage(file));
    } catch (e) {
      setError(errorMessage(e, 'Nie udało się wgrać zdjęcia'));
    } finally {
      setUploading(false);
    }
  };

  const submit = async () => {
    if (!canSubmit) return;
    setSubmitting(true);
    setError(null);
    try {
      if (communityId) {
        await api.createCommunityPost(communityId, content.trim(), image?.key);
        await queryClient.invalidateQueries({ queryKey: postKeys.byCommunity(communityId) });
      } else {
        await api.createPost(content.trim(), image?.key);
      }
      await queryClient.invalidateQueries({ queryKey: postKeys.feed });
      router.back();
    } catch (e) {
      if (hasErrorCode(e, 'UNKNOWN_POST_IMAGE')) {
        setImage(null);
        setError('Zdjęcie wygasło. Dodaj je jeszcze raz.');
      } else {
        if (communityId && hasErrorCode(e, 'BANNED_FROM_COMMUNITY')) {
          void queryClient.invalidateQueries({ queryKey: ['communities', 'membership', communityId] });
        }
        setError(errorMessage(e, 'Nie udało się dodać posta'));
      }
      setSubmitting(false);
    }
  };

  return (
    <KeyboardAvoidingView style={{ flex: 1, backgroundColor: colors.background }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <Header
        title={communityId ? 'Nowy post w społeczności' : 'Nowy post'}
        actions={
          <Button
            label={submitting ? 'Publikowanie…' : 'Opublikuj'}
            onPress={submit}
            disabled={!canSubmit}
            busy={submitting}
            style={{ marginRight: spacing.sm, minHeight: 40 }}
          />
        }
        back
      />
      <ScrollView contentContainerStyle={{ padding: spacing.lg, gap: spacing.md }} keyboardShouldPersistTaps="handled">
        <TextField
          label="Co teraz słuchasz?"
          value={content}
          onChangeText={(v) => {
            setContent(v);
            setError(null);
          }}
          editable={!submitting}
          multiline
          autoFocus
          error={remaining < 0 ? 'Post jest za długi' : null}
        />
        <T variant="labelLarge" color={remaining < 0 ? colors.error : colors.textSecondary} style={{ textAlign: 'right' }}>
          {String(remaining)}
        </T>
        {uploading ? (
          <Row gap={spacing.sm}>
            <Loader size="small" />
            <T variant="bodySmall">Wgrywanie zdjęcia…</T>
          </Row>
        ) : image ? (
          <View style={{ gap: spacing.xs }}>
            <Image
              source={{ uri: image.url }}
              style={{ width: '100%', aspectRatio: 4 / 3, borderRadius: radius.sm }}
              contentFit="cover"
              accessibilityLabel="Podgląd zdjęcia"
            />
            <Button kind="text" label="Usuń zdjęcie" onPress={() => setImage(null)} disabled={submitting} style={{ alignSelf: 'flex-start' }} />
          </View>
        ) : (
          <Button kind="secondary" icon="add-photo-alternate" label="Dodaj zdjęcie" onPress={attachImage} disabled={submitting} style={{ alignSelf: 'flex-start' }} />
        )}
        <ErrorText>{error}</ErrorText>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}
