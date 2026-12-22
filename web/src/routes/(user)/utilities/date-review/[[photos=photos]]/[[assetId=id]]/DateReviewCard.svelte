<script lang="ts">
  import { locale } from '#lib/stores/preferences.store.ts';
  import { getAssetMediaUrl } from '#lib/utils.ts';
  import { getDateDifference, getDateParts, type DateReviewItem } from '#lib/utils/date-review-utils.ts';
  import { Icon } from '@immich/ui';
  import { mdiMagnifyPlus } from '@mdi/js';
  import { t } from 'svelte-i18n';

  interface Props {
    item: DateReviewItem;
    newDateTime: string;
    isEdited: boolean;
    isSelected: boolean;
    onToggle: () => void;
    onView: () => void;
    onEdit: () => void;
  }

  let { item, newDateTime, isEdited, isSelected, onToggle, onView, onEdit }: Props = $props();

  const differenceKeys = {
    minute: 'date_difference_minutes',
    hour: 'date_difference_hours',
    day: 'date_difference_days',
    week: 'date_difference_weeks',
    month: 'date_difference_months',
    year: 'date_difference_years',
  } as const;

  const name = $derived(item.originalFileName);
  const difference = $derived(getDateDifference(item.localDateTime, newDateTime));
  const rows = $derived([
    {
      label: $t('current'),
      parts: getDateParts(item.localDateTime, newDateTime, $locale),
      mark: 'bg-danger/20',
    },
    {
      label: isEdited ? $t('edited') : $t('from_filename'),
      parts: getDateParts(newDateTime, item.localDateTime, $locale),
      mark: 'bg-success/25',
    },
  ]);
</script>

<div
  data-testid="date-review-card"
  class="w-68 overflow-hidden rounded-lg border-2 transition-colors {isSelected
    ? 'border-primary bg-primary/5'
    : 'border-gray-300 dark:border-gray-700'}"
>
  <div class="relative w-full">
    <button
      type="button"
      onclick={onToggle}
      class="relative block w-full"
      aria-pressed={isSelected}
      aria-label="{$t('change')}: {name}"
    >
      <img
        src={getAssetMediaUrl({ id: item.id, cacheKey: item.thumbhash })}
        alt=""
        class="h-44 w-full object-cover"
        draggable="false"
        loading="lazy"
      />
      <div class="absolute inset-e-2 top-2 rounded-xl bg-light px-3 py-1 text-xs font-medium text-dark">
        {$t(differenceKeys[difference.unit], { values: { count: difference.count } })}
      </div>
      <div
        class="absolute inset-e-2 bottom-2 rounded-xl px-4 py-1 text-xs font-medium transition-colors {isSelected
          ? 'bg-primary text-light'
          : 'bg-light text-dark'}"
      >
        {isSelected ? $t('change') : $t('keep')}
      </div>
    </button>
    <button
      type="button"
      onclick={onView}
      class="absolute inset-s-1 top-1 rounded-full bg-black/35 p-2 text-gray-200 hover:bg-black/50 hover:text-white"
      title={$t('view')}
      aria-label="{$t('view')}: {name}"
    >
      <Icon icon={mdiMagnifyPlus} flipped size="18" aria-hidden />
    </button>
  </div>

  <div class="flex flex-col gap-1 p-3 text-sm">
    <p class="truncate" title={name}>
      <bdi>
        {name.slice(0, item.matchStart)}<mark class="rounded-sm bg-warning/30 font-semibold text-dark">
          {name.slice(item.matchStart, item.matchEnd)}
        </mark>{name.slice(item.matchEnd)}
      </bdi>
    </p>
    {#each rows as { label, parts, mark } (label)}
      <div class="flex items-baseline justify-between gap-2">
        <span class="text-xs text-gray-600 dark:text-gray-400">{label}</span>
        <span class="tabular-nums">
          {#each parts as { value, isDifferent }, index (index)}<span
              class={isDifferent ? `rounded-sm font-semibold ${mark}` : ''}
            >
              {value}
            </span>{/each}
        </span>
      </div>
    {/each}
    <button
      type="button"
      onclick={onEdit}
      class="self-end text-xs text-primary hover:underline"
      aria-label="{$t('edit_date_and_time')}: {name}"
    >
      {$t('edit')}
    </button>
  </div>
</div>
