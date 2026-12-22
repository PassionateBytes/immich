<script lang="ts">
  import InfoRow from '#lib/components/InfoRow.svelte';
  import { locale } from '#lib/stores/preferences.store.ts';
  import { getAssetMediaUrl } from '#lib/utils.ts';
  import { getDateDifference, getDateParts, type DateReviewItem } from '#lib/utils/date-review-utils.ts';
  import { Icon } from '@immich/ui';
  import {
    mdiArrowLeftRight,
    mdiCalendar,
    mdiCalendarEdit,
    mdiCalendarSearch,
    mdiFileImageOutline,
    mdiMagnifyPlus,
    mdiPencilOutline,
    mdiRestore,
  } from '@mdi/js';
  import { t } from 'svelte-i18n';

  interface Props {
    item: DateReviewItem;
    newDateTime: string;
    isEdited: boolean;
    isSelected: boolean;
    onToggle: () => void;
    onView: () => void;
    onEdit: () => void;
    onReset: () => void;
  }

  let { item, newDateTime, isEdited, isSelected, onToggle, onView, onEdit, onReset }: Props = $props();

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
      icon: mdiCalendar,
      label: $t('current'),
      parts: getDateParts(item.localDateTime, newDateTime, $locale),
      mark: 'bg-danger/20',
    },
    {
      icon: isEdited ? mdiCalendarEdit : mdiCalendarSearch,
      label: isEdited ? $t('edited') : $t('parsed'),
      parts: getDateParts(newDateTime, item.localDateTime, $locale),
      mark: 'bg-success/25',
    },
  ]);
</script>

<div
  data-testid="date-review-card"
  class="w-72 overflow-hidden rounded-lg border-2 transition-colors {isSelected
    ? 'border-primary bg-primary/20'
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

  <div class="grid place-items-start divide-y text-sm">
    <InfoRow icon={mdiFileImageOutline} title={$t('file_name_text')} tooltip={name}>
      <bdi class="block truncate">
        {name.slice(0, item.matchStart)}<strong class="font-semibold">
          {name.slice(item.matchStart, item.matchEnd)}
        </strong>{name.slice(item.matchEnd)}
      </bdi>
    </InfoRow>
    {#each rows as { icon, label, parts, mark } (label)}
      <InfoRow {icon} title={label}>
        <span class="tabular-nums">
          {#each parts as { value, isDifferent }, index (index)}<span
              class={isDifferent ? `rounded-sm font-semibold ${mark}` : ''}
            >
              {value}
            </span>{/each}
        </span>
      </InfoRow>
    {/each}
    <InfoRow icon={mdiArrowLeftRight} title={$t('difference')}>
      {$t(differenceKeys[difference.unit], { values: { count: difference.count } })}
    </InfoRow>
    <div class="flex w-full items-center justify-center gap-1 text-xs font-medium text-primary">
      <button
        type="button"
        onclick={onEdit}
        class="flex items-center gap-1 rounded-sm px-2 py-1.5 hover:bg-primary/10"
        aria-label="{$t('edit_date_and_time')}: {name}"
      >
        <Icon icon={mdiPencilOutline} size="14" aria-hidden />
        {$t('edit')}
      </button>
      {#if isEdited}
        <button
          type="button"
          onclick={onReset}
          class="rounded-full p-1.5 hover:bg-primary/10"
          title={$t('back_to_filename_date')}
          aria-label="{$t('back_to_filename_date')}: {name}"
        >
          <Icon icon={mdiRestore} size="14" aria-hidden />
        </button>
      {/if}
    </div>
  </div>
</div>
