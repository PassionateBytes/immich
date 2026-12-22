import { queryClient } from '#lib/queries/client.ts';
import { getDateMismatchesQuery } from '#lib/queries/date-review.query.ts';
import { authenticate } from '#lib/utils/auth.ts';
import { getFormatter } from '#lib/utils/i18n.ts';
import type { PageLoad } from './$types';

export const load = (async ({ url }) => {
  await authenticate(url);
  await queryClient.query({ ...getDateMismatchesQuery(), staleTime: 0 });
  const $t = await getFormatter();

  return {
    meta: {
      title: $t('review_dates'),
    },
  };
}) satisfies PageLoad;
