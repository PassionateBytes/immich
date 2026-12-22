import { asMutation, queryClient } from '#lib/queries/client.ts';
import { QueryKeys } from '#lib/queries/query-keys.ts';
import { locale } from '#lib/stores/preferences.store.ts';
import { getDateMismatches, resolveDateMismatches, type DateReviewResponseDto } from '@immich/sdk';
import { queryOptions } from '@tanstack/svelte-query';
import { sortBy } from 'lodash-es';
import { DateTime } from 'luxon';
import { get } from 'svelte/store';

export const getDateMismatchesQuery = () => {
  const params = { timeZone: DateTime.local().zoneName, locale: get(locale) };
  return queryOptions({
    queryKey: QueryKeys.dateReview(params),
    queryFn: ({ signal }) => getDateMismatches(params, { signal }),
  });
};

export const removeDateMismatches = (ids: string[]) => {
  const removed = new Set(ids);
  queryClient.setQueryData(getDateMismatchesQuery().queryKey, (items) => items?.filter(({ id }) => !removed.has(id)));
};

const restoreDateMismatches = (restored: DateReviewResponseDto[]) => {
  const ids = new Set(restored.map(({ id }) => id));
  queryClient.setQueryData(getDateMismatchesQuery().queryKey, (items) =>
    sortBy([...(items ?? []).filter(({ id }) => !ids.has(id)), ...restored], 'suggestedDateTime'),
  );
};

const meta = { error: { toast: 'errors.unable_to_change_date' } } as const;

export const resolveDateMismatchesMutation = () =>
  asMutation(resolveDateMismatches, {
    onSuccess: (results) => removeDateMismatches(results.filter(({ success }) => success).map(({ id }) => id)),
    meta,
  });

export const undoDateMismatchesMutation = (items: DateReviewResponseDto[]) =>
  asMutation(resolveDateMismatches, {
    onSuccess: (results) => {
      const ids = new Set(results.filter(({ success }) => success).map(({ id }) => id));
      restoreDateMismatches(items.filter(({ id }) => ids.has(id)));
    },
    meta,
  });
