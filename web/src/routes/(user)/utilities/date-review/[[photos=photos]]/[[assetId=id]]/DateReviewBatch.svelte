<script lang="ts">
  import Dropdown from '#lib/elements/Dropdown.svelte';
  import { locale } from '#lib/stores/preferences.store.ts';
  import {
    dateReviewRules,
    groupDateReviewItems,
    type DateReviewItem,
    type DateReviewRule,
  } from '#lib/utils/date-review-utils.ts';
  import { fromISODateTimeUTC, getDateLocaleString } from '#lib/utils/timeline-util.ts';
  import { Button, IconButton, Text } from '@immich/ui';
  import { mdiCalendarEdit, mdiCheck, mdiOrderBoolAscendingVariant, mdiRestore } from '@mdi/js';
  import { t } from 'svelte-i18n';
  import DateReviewCard from './DateReviewCard.svelte';

  interface Props {
    title: string;
    items: DateReviewItem[];
    rule: DateReviewRule;
    showDays: boolean;
    hasOverrides: boolean;
    isSelected: (item: DateReviewItem) => boolean;
    isEdited: (item: DateReviewItem) => boolean;
    getNewDateTime: (item: DateReviewItem) => string;
    onSelect: (items: DateReviewItem[], isSelected: boolean) => void;
    onReset: (items: DateReviewItem[]) => void;
    onRuleChange: (rule: DateReviewRule) => void;
    onApply: () => void;
    onView: (item: DateReviewItem) => void;
    onEdit: (item: DateReviewItem) => void;
  }

  let {
    title,
    items,
    rule,
    showDays,
    hasOverrides,
    isSelected,
    isEdited,
    getNewDateTime,
    onSelect,
    onReset,
    onRuleChange,
    onApply,
    onView,
    onEdit,
  }: Props = $props();

  const DaysPerStep = 20;

  let visibleDays = $state(DaysPerStep);
  let sentinel: HTMLElement | undefined = $state();

  const days = $derived(groupDateReviewItems(items, 'day'));
  const changeCount = $derived(items.filter((item) => isSelected(item)).length);

  $effect(() => {
    if (!sentinel) {
      return;
    }

    const observer = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting) {
          visibleDays += DaysPerStep;
        }
      },
      { rootMargin: '600px' },
    );
    observer.observe(sentinel);
    return () => observer.disconnect();
  });
</script>

<section class="mb-4 rounded-3xl border border-gray-300 pb-6 dark:border-2 dark:border-gray-700">
  <div class="top-0 z-2 rounded-t-3xl bg-light px-6 pt-5 pb-4 md:sticky">
    <div class="mb-3 flex flex-wrap items-baseline gap-x-4">
      <h2 class="text-lg font-semibold">{title}</h2>
      <Text size="small" color="muted">
        {$t('date_review_summary', {
          values: { count: items.length, change: changeCount, keep: items.length - changeCount },
        })}
      </Text>
    </div>
    <div class="flex flex-wrap items-center justify-between gap-3">
      <div class="flex flex-wrap items-center gap-2">
        <div class="flex text-xs">
          <Button
            class="rounded-s-full"
            size="small"
            color="primary"
            leadingIcon={mdiCalendarEdit}
            onclick={() => onSelect(items, true)}
          >
            {$t('select_change_all')}
          </Button>
          <Button
            class="rounded-e-full"
            size="small"
            color="secondary"
            leadingIcon={mdiCheck}
            onclick={() => onSelect(items, false)}
          >
            {$t('select_keep_all')}
          </Button>
        </div>
        <Dropdown
          title={$t('select_changes_by_difference')}
          hideTextOnSmallScreen={false}
          options={[...dateReviewRules]}
          selectedOption={rule}
          onSelect={onRuleChange}
          render={(option: DateReviewRule) => ({
            title: $t(`date_review_rule_${option}`),
            icon: mdiOrderBoolAscendingVariant,
          })}
        />
        {#if hasOverrides}
          <IconButton
            size="small"
            shape="round"
            variant="ghost"
            color="secondary"
            icon={mdiRestore}
            title={$t('back_to_preselection')}
            aria-label={$t('back_to_preselection')}
            onclick={() => onReset(items)}
          />
        {/if}
      </div>
      <Button
        size="small"
        shape="round"
        class="min-w-32 border border-primary"
        color="primary"
        variant={changeCount > 0 ? 'filled' : 'outline'}
        leadingIcon={changeCount > 0 ? mdiCalendarEdit : mdiCheck}
        onclick={onApply}
      >
        {changeCount > 0 ? $t('change_count', { values: { count: changeCount } }) : $t('keep_all')}
      </Button>
    </div>
  </div>

  <div class="flex flex-wrap gap-x-4 gap-y-6 px-6">
    {#each days.slice(0, visibleDays) as day (day.key)}
      {const isDaySelected = $derived(day.items.every((item) => isSelected(item)))}
      <div class="max-w-full">
        {#if showDays}
          <div class="mb-2 flex items-baseline gap-3">
            <h3 class="text-sm font-medium">
              {getDateLocaleString(fromISODateTimeUTC(day.key), { locale: $locale })}
            </h3>
            {#if day.items.length > 1}
              <button
                type="button"
                class="text-xs text-primary hover:underline"
                onclick={() => onSelect(day.items, !isDaySelected)}
              >
                {isDaySelected ? $t('keep_day') : $t('change_day')}
              </button>
            {/if}
          </div>
        {/if}
        <div class="flex flex-wrap gap-4">
          {#each day.items as item (item.id)}
            <DateReviewCard
              {item}
              newDateTime={getNewDateTime(item)}
              isEdited={isEdited(item)}
              isSelected={isSelected(item)}
              onToggle={() => onSelect([item], !isSelected(item))}
              onView={() => onView(item)}
              onEdit={() => onEdit(item)}
              onReset={() => onReset([item])}
            />
          {/each}
        </div>
      </div>
    {/each}
  </div>
  {#if visibleDays < days.length}
    {#key visibleDays}
      <div bind:this={sentinel} class="h-px"></div>
    {/key}
  {/if}
</section>
