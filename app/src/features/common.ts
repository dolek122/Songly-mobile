import { useInfiniteQuery, useQuery, type InfiniteData, type QueryKey } from '@tanstack/react-query';
import { useMemo } from 'react';

import { api } from '../api/client';
import { errorMessage } from '../api/errors';
import { isLastPage, type Page } from '../api/models';
import { plusDistinct } from '../lib/lists';

/**
 * Dla ekranów szczegółów (społeczność, profil, post, komentarze): przy każdym otwarciu pobieramy dane
 * od nowa, jak ekrany aplikacji Kotlin. Wcześniejsza kopia z cache jest widoczna od razu, a globalne
 * staleTime (30 s) chroni tylko zakładki przed zapytaniami przy każdym przełączeniu.
 */
export const REFETCH_ON_OPEN = { refetchOnMount: 'always' } as const;

/** Profil zalogowanego użytkownika (userId do rozpoznawania własnych treści). */
export function useMe() {
  return useQuery({ queryKey: ['me'], queryFn: () => api.myProfile(), staleTime: 5 * 60_000 });
}

export function useGenres() {
  return useQuery({
    queryKey: ['genres'],
    queryFn: async () => (await api.genres(0, 100)).content,
    staleTime: 60 * 60_000,
  });
}

export const MY_GENRES = ['my-genres'];

export function useMyGenres() {
  return useQuery({ queryKey: MY_GENRES, queryFn: () => api.myFavoriteGenres(), staleTime: 5 * 60_000 });
}

export function useMyUserId(): string | undefined {
  return useMe().data?.userId;
}

/**
 * Lista stronicowana (PagedSection): elementy bez duplikatów, doładowanie kolejnej strony
 * i osobny błąd doładowania z „Ponów”.
 */
export function usePagedList<T>(
  queryKey: QueryKey,
  fetchPage: (page: number) => Promise<Page<T>>,
  keyOf: (item: T) => string,
  options: { enabled?: boolean; errorAction?: string; refetchOnOpen?: boolean } = {},
) {
  const query = useInfiniteQuery({
    queryKey,
    queryFn: ({ pageParam }) => fetchPage(pageParam),
    initialPageParam: 0,
    getNextPageParam: (last) => (isLastPage(last) ? undefined : last.page.number + 1),
    enabled: options.enabled,
    refetchOnMount: options.refetchOnOpen ? 'always' : true,
  });
  const items = useMemo(
    () => (query.data?.pages ?? []).reduce<T[]>((acc, page) => plusDistinct(acc, page.content, keyOf), []),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [query.data],
  );
  const action = options.errorAction ?? 'Nie udało się wczytać danych';
  const firstError = query.isError && !query.data ? errorMessage(query.error, action) : null;
  const appendError = query.isFetchNextPageError ? errorMessage(query.error, action) : null;
  return {
    query,
    items,
    isLoading: query.isPending && options.enabled !== false,
    error: firstError,
    appendError,
    isLoadingMore: query.isFetchingNextPage,
    hasMore: query.hasNextPage,
    loadMore: () => {
      if (query.hasNextPage && !query.isFetchingNextPage && !query.isFetchNextPageError) void query.fetchNextPage();
    },
    retryMore: () => void query.fetchNextPage(),
    refresh: () => query.refetch(),
    isRefreshing: query.isRefetching && !query.isFetchingNextPage,
  };
}

/** Zamienia element na wszystkich stronach infinite query. */
export function mapPages<T>(data: InfiniteData<Page<T>> | undefined, fn: (item: T) => T | null) {
  if (!data) return data;
  return {
    ...data,
    pages: data.pages.map((page) => ({
      ...page,
      content: page.content.map(fn).filter((x): x is T => x !== null),
    })),
  };
}
