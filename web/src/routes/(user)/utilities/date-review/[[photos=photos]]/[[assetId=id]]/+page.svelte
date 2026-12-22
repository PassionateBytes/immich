<script lang="ts">
  import LinkToDocs from '#lib/components/LinkToDocs.svelte';
  import OnEvents from '#lib/components/OnEvents.svelte';
  import UserPageLayout from '#lib/components/layouts/UserPageLayout.svelte';
  import Portal from '#lib/elements/Portal.svelte';
  import { assetViewerManager } from '#lib/managers/asset-viewer-manager.svelte.ts';
  import { authManager } from '#lib/managers/auth-manager.svelte.ts';
  import { languageManager } from '#lib/managers/language-manager.svelte.ts';
  import { userPreferencesManager } from '#lib/managers/user-preferences-manager.svelte.ts';
  import AssetChangeDateModal from '#lib/modals/AssetChangeDateModal.svelte';
  import ShortcutsModal from '#lib/modals/ShortcutsModal.svelte';
  import { getAssetInfoQuery } from '#lib/queries/asset.query.ts';
  import {
    createPreloadedQuery,
    createQuery,
    executeMutation,
    queryClient,
    type ConfirmOptions,
  } from '#lib/queries/client.ts';
  import {
    getDateMismatchesQuery,
    removeDateMismatches,
    resolveDateMismatchesMutation,
    undoDateMismatchesMutation,
  } from '#lib/queries/date-review.query.ts';
  import { QueryKeys } from '#lib/queries/query-keys.ts';
  import { Route } from '#lib/route.ts';
  import { locale } from '#lib/stores/preferences.store.ts';
  import { handlePromiseError } from '#lib/utils.ts';
  import {
    dateReviewBatchSizes,
    getDateReviewGroupTitle,
    groupDateReviewItems,
    matchesDateReviewRule,
    toLocalDateTime,
    withTimeZone,
    type DateReviewBatchSize,
    type DateReviewItem,
    type DateReviewRule,
  } from '#lib/utils/date-review-utils.ts';
  import { navigate } from '#lib/utils/navigation.ts';
  import { Button, HStack, IconButton, Text, modalManager, shortcuts, toastManager } from '@immich/ui';
  import { mdiCalendarEdit, mdiChevronLeft, mdiChevronRight, mdiKeyboard, mdiPageFirst, mdiPageLast } from '@mdi/js';
  import { DateTime } from 'luxon';
  import { onDestroy } from 'svelte';
  import { t } from 'svelte-i18n';
  import { SvelteMap } from 'svelte/reactivity';
  import { goto } from '$app/navigation';
  import { page } from '$app/state';
  import type { PageData } from './$types';
  import DateReviewBatch from './DateReviewBatch.svelte';

  interface Props {
    data: PageData;
  }

  let { data }: Props = $props();

  const query = createPreloadedQuery(getDateMismatchesQuery);
  const items = $derived(query.data);

  const choices = new SvelteMap<string, boolean>();
  const edits = new SvelteMap<string, string>();

  const batchSize = $derived(
    dateReviewBatchSizes.find((size) => size === userPreferencesManager.dateReview.batchSize) ?? 'week',
  );
  const rule = $derived(userPreferencesManager.dateReview.rule);
  const batches = $derived(groupDateReviewItems(items, batchSize));

  const index = $derived.by(() => {
    const value = Math.trunc(Number(page.url.searchParams.get('index') ?? '0'));
    return Number.isNaN(value) ? 0 : Math.max(0, Math.min(value, batches.length));
  });
  const batch = $derived(batches[index]);
  const lastIndex = $derived(batches.length - 1);

  const shortcutInfo = {
    general: [
      { key: ['←', '→'], action: `${$t('previous')} / ${$t('next')}` },
      { key: ['s'], action: $t('view_first_item') },
    ],
    actions: [
      { key: ['a'], action: $t('select_change_all') },
      { key: ['d'], action: $t('date_review_select_keep_all') },
      { key: ['⇧', 'c'], action: $t('apply_batch') },
    ],
  };

  const getNewDateTime = (item: DateReviewItem) => {
    const edit = edits.get(item.id);
    return edit ? toLocalDateTime(edit) : item.suggestedDateTime;
  };

  const isSelected = (item: DateReviewItem) =>
    choices.get(item.id) ?? matchesDateReviewRule(rule, item.localDateTime, getNewDateTime(item));

  const select = (items: DateReviewItem[], isSelected: boolean) => {
    for (const { id } of items) {
      choices.set(id, isSelected);
    }
  };

  const reset = (items: DateReviewItem[]) => {
    for (const { id } of items) {
      choices.delete(id);
      edits.delete(id);
    }
  };

  const goToIndex = (index: number) => goto(Route.dateReviewUtility({ index }));

  const handleBatchSize = async (batchSize: DateReviewBatchSize) => {
    const id = batch?.items[0].id;
    userPreferencesManager.dateReview = { ...userPreferencesManager.dateReview, batchSize };
    const newIndex = groupDateReviewItems(items, batchSize).findIndex(({ items }) =>
      items.some((item) => item.id === id),
    );
    await goToIndex(Math.max(0, newIndex));
  };

  const handleRule = (rule: DateReviewRule) => {
    userPreferencesManager.dateReview = { ...userPreferencesManager.dateReview, rule };
  };

  const handleUndo = async (items: DateReviewItem[], index: number) => {
    const assets = items.map(({ id, localDateTime, timeZone }) => ({
      id,
      dateTimeOriginal: withTimeZone(localDateTime, timeZone ?? 'UTC').toISO()!,
    }));
    await executeMutation(() => undoDateMismatchesMutation(items), [{ dateReviewResolveDto: { assets } }], {
      onSuccess: () => void goToIndex(index),
    });
  };

  const changeDates = async (changed: DateReviewItem[], nextIndex: number, confirm?: ConfirmOptions) => {
    const previousIndex = index;
    const assets = changed.map((item) => ({
      id: item.id,
      dateTimeOriginal: edits.get(item.id) ?? withTimeZone(item.suggestedDateTime, item.timeZone).toISO()!,
    }));

    await executeMutation(resolveDateMismatchesMutation, [{ dateReviewResolveDto: { assets } }], {
      confirm,
      onSuccess: (results) => {
        const ids = new Set(results.filter(({ success }) => success).map(({ id }) => id));
        const updated = changed.filter(({ id }) => ids.has(id));

        if (updated.length > 0) {
          toastManager.primary(
            {
              description: $t('dates_changed_count', { values: { count: updated.length } }),
              button: {
                label: $t('undo'),
                color: 'secondary',
                onclick: () => handlePromiseError(handleUndo(updated, previousIndex)),
              },
            },
            { timeout: 5000 },
          );
        }

        if (updated.length < changed.length) {
          toastManager.danger($t('errors.unable_to_change_date'));
          return;
        }

        void goToIndex(nextIndex);
      },
    });
  };

  const handleApply = async () => {
    if (!batch) {
      return;
    }

    const changed = batch.items.filter((item) => isSelected(item));
    const nextIndex = changed.length < batch.items.length ? index + 1 : index;
    if (changed.length === 0) {
      await goToIndex(nextIndex);
      return;
    }

    await changeDates(changed, nextIndex);
  };

  const handleChangeAll = () =>
    changeDates(items, 0, {
      prompt: $t('change_all_dates_confirmation', { values: { count: items.length } }),
      confirmText: $t('change_count', { values: { count: items.length } }),
      confirmColor: 'primary',
    });

  const handleEdit = async (item: DateReviewItem) => {
    const edit = edits.get(item.id);
    await modalManager.show(AssetChangeDateModal, {
      asset: item,
      initialDate: edit
        ? DateTime.fromISO(edit, { setZone: true })
        : withTimeZone(item.suggestedDateTime, item.timeZone),
      initialTimeZone: edit ? undefined : (item.timeZone ?? undefined),
      onSelect: (dateTimeOriginal) => {
        edits.set(item.id, dateTimeOriginal);
        choices.set(item.id, true);
      },
    });
  };

  const handleView = async ({ id }: { id: string }) => {
    const asset = await queryClient.query(getAssetInfoQuery({ ...authManager.params, id }));
    assetViewerManager.setAsset(asset);
    await navigate({ targetRoute: 'current', assetId: id });
  };

  const handleRandom = async () => {
    if (!batch) {
      return;
    }
    const { id } = batch.items[Math.floor(Math.random() * batch.items.length)];
    await handleView({ id });
    return { id };
  };

  const viewedIndex = $derived(batch?.items.findIndex(({ id }) => id === assetViewerManager.asset?.id) ?? -1);
  const nextId = $derived(viewedIndex === -1 ? undefined : batch?.items[viewedIndex + 1]?.id);
  const previousId = $derived(batch?.items[viewedIndex - 1]?.id);
  const nextQuery = createQuery(() => ({
    ...getAssetInfoQuery({ ...authManager.params, id: nextId ?? '' }),
    enabled: assetViewerManager.isViewing && !!nextId,
  }));
  const previousQuery = createQuery(() => ({
    ...getAssetInfoQuery({ ...authManager.params, id: previousId ?? '' }),
    enabled: assetViewerManager.isViewing && !!previousId,
  }));
  const assetCursor = $derived({
    current: assetViewerManager.asset!,
    nextAsset: nextId ? nextQuery.data : undefined,
    previousAsset: previousId ? previousQuery.data : undefined,
  });

  const onAssetUpdate = async ({ id }: { id: string }) => {
    if (id === assetViewerManager.asset?.id) {
      await queryClient.invalidateQueries({ queryKey: QueryKeys.dateReview() });
    }
  };

  const whenActive = (callback: () => unknown) => () => {
    if (!modalManager.isOpen()) {
      callback();
    }
  };

  onDestroy(() => {
    assetViewerManager.showAssetViewer(false);
  });
</script>

<OnEvents {onAssetUpdate} onAssetsDelete={removeDateMismatches} />

<svelte:window
  {@attach shortcuts(
    assetViewerManager.isViewing || !batch
      ? []
      : [
          { shortcut: { key: 'ArrowLeft' }, onShortcut: whenActive(() => goToIndex(Math.max(index - 1, 0))) },
          { shortcut: { key: 'ArrowRight' }, onShortcut: whenActive(() => goToIndex(Math.min(index + 1, lastIndex))) },
          { shortcut: { key: 'a' }, onShortcut: whenActive(() => select(batch.items, true)) },
          { shortcut: { key: 'd' }, onShortcut: whenActive(() => select(batch.items, false)) },
          { shortcut: { key: 's' }, onShortcut: whenActive(() => handleView(batch.items[0])) },
          { shortcut: { key: 'c', shift: true }, onShortcut: whenActive(handleApply) },
        ],
  )}
/>

{#snippet batchSizeSelector()}
  <div
    role="group"
    aria-label={$t('batch_size')}
    class="flex w-fit overflow-hidden rounded-full bg-gray-200 p-1 text-sm font-medium dark:bg-gray-700"
  >
    {#each dateReviewBatchSizes as size (size)}
      <Button
        size="small"
        shape="round"
        variant={size === batchSize ? 'filled' : 'ghost'}
        color={size === batchSize ? 'primary' : 'secondary'}
        aria-pressed={size === batchSize}
        onclick={() => handleBatchSize(size)}
      >
        {$t(size)}
      </Button>
    {/each}
  </div>
{/snippet}

<UserPageLayout title="{data.meta.title} ({items.length.toLocaleString($locale)})" scrollbar={true}>
  {#snippet buttons()}
    <HStack gap={1}>
      <div class="hidden md:block">{@render batchSizeSelector()}</div>
      <Button
        leadingIcon={mdiCalendarEdit}
        onclick={handleChangeAll}
        disabled={items.length === 0}
        size="small"
        variant="ghost"
        color="secondary"
      >
        <Text class="hidden lg:block">{$t('change_all')}</Text>
      </Button>
      <IconButton
        shape="round"
        variant="ghost"
        color="secondary"
        icon={mdiKeyboard}
        title={$t('show_keyboard_shortcuts')}
        onclick={() => modalManager.show(ShortcutsModal, { shortcuts: shortcutInfo })}
        aria-label={$t('show_keyboard_shortcuts')}
      />
    </HStack>
  {/snippet}

  <div class="mx-auto max-w-7xl">
    {#if items.length > 0}
      <div class="mb-4 md:hidden">{@render batchSizeSelector()}</div>
      <Text size="small" color="muted" class="mb-4">
        {$t('date_review_description')}
        <LinkToDocs href="https://docs.immich.app/features/date-review-utility" />
      </Text>
    {/if}

    {#if batch}
      {#key batch.key}
        <DateReviewBatch
          title={getDateReviewGroupTitle(batch.key, batchSize)}
          items={batch.items}
          {rule}
          showDays={batchSize !== 'day'}
          hasOverrides={batch.items.some(({ id }) => choices.has(id) || edits.has(id))}
          {isSelected}
          isEdited={({ id }) => edits.has(id)}
          {getNewDateTime}
          onSelect={select}
          onReset={reset}
          onRuleChange={handleRule}
          onApply={handleApply}
          onView={handleView}
          onEdit={handleEdit}
        />
      {/key}

      <div class="mx-auto mb-16 flex w-full max-w-5xl items-center justify-between sm:px-6">
        <div class="flex text-xs">
          <Button
            size="small"
            leadingIcon={languageManager.rtl ? mdiPageLast : mdiPageFirst}
            class="rounded-s-full px-2 sm:px-4"
            href={Route.dateReviewUtility({ index: 0 })}
            disabled={index === 0}
          >
            {$t('first')}
          </Button>
          <Button
            size="small"
            leadingIcon={languageManager.rtl ? mdiChevronRight : mdiChevronLeft}
            class="rounded-e-full px-2 sm:px-4"
            href={Route.dateReviewUtility({ index: Math.max(index - 1, 0) })}
            disabled={index === 0}
          >
            {$t('previous')}
          </Button>
        </div>
        <p class="rounded-lg border px-3 py-1 text-xs md:px-6 md:text-sm dark:bg-subtle">
          {index + 1} / {batches.length.toLocaleString($locale)}
        </p>
        <div class="flex text-xs">
          <Button
            size="small"
            trailingIcon={languageManager.rtl ? mdiChevronLeft : mdiChevronRight}
            class="rounded-s-full px-2 sm:px-4"
            href={Route.dateReviewUtility({ index: Math.min(index + 1, lastIndex) })}
            disabled={index === lastIndex}
          >
            {$t('next')}
          </Button>
          <Button
            size="small"
            trailingIcon={languageManager.rtl ? mdiPageFirst : mdiPageLast}
            class="rounded-e-full px-2 sm:px-4"
            href={Route.dateReviewUtility({ index: lastIndex })}
            disabled={index === lastIndex}
          >
            {$t('last')}
          </Button>
        </div>
      </div>
    {:else if items.length > 0}
      <div class="flex flex-col items-center gap-3 rounded-3xl border border-gray-300 py-16 dark:border-gray-700">
        <h2 class="text-lg font-semibold">{$t('date_review_end')}</h2>
        <Text color="muted">{$t('date_review_end_description', { values: { count: items.length } })}</Text>
        <Button size="small" shape="round" href={Route.dateReviewUtility({ index: 0 })}>
          {$t('back_to_first_batch')}
        </Button>
      </div>
    {:else}
      <p class="text-center text-lg dark:text-white">{$t('date_review_empty')}</p>
    {/if}
  </div>
</UserPageLayout>

{#if assetViewerManager.isViewing}
  {#await import('#lib/components/asset-viewer/AssetViewer.svelte') then { default: AssetViewer }}
    <Portal target="body">
      <AssetViewer
        cursor={assetCursor}
        showNavigation={(batch?.items.length ?? 0) > 1}
        onRandom={handleRandom}
        onClose={() => {
          assetViewerManager.showAssetViewer(false);
          handlePromiseError(navigate({ targetRoute: 'current', assetId: null }));
        }}
      />
    </Portal>
  {/await}
{/if}
