import type { DateReviewBatchSize, DateReviewRule } from '#lib/utils/date-review-utils.ts';
import { PersistedLocalStorage } from '#lib/utils/persisted.ts';
import { isEqual } from 'lodash-es';

export type MemoriesPreferences = {
  showUpcoming: boolean;
  onlyFavorites: boolean;
};

export type DateReviewPreferences = {
  batchSize: DateReviewBatchSize;
  rule: DateReviewRule;
};

class UserPreferencesManager {
  #dateReview = new PersistedLocalStorage<DateReviewPreferences>(
    'date-review-settings',
    { batchSize: 'week', rule: 'week_or_more' },
    { upgrade: 'merge' },
  );
  #showDetailPanel = new PersistedLocalStorage<boolean>('asset-viewer-state', false);
  #showAssetPath = new PersistedLocalStorage<boolean>('asset-viewer-show-path', false);
  #showAssetOwners = new PersistedLocalStorage<boolean>('album-show-asset-owners', false);
  #defaultMemories: MemoriesPreferences = { showUpcoming: false, onlyFavorites: false };
  #memories = new PersistedLocalStorage<MemoriesPreferences>(
    'memories-settings',
    { ...this.#defaultMemories },
    {
      upgrade: 'merge',
    },
  );

  get dateReview() {
    return this.#dateReview.current;
  }

  set dateReview(value: DateReviewPreferences) {
    this.#dateReview.current = value;
  }

  get showDetailPanel() {
    return this.#showDetailPanel.current;
  }

  set showDetailPanel(value: boolean) {
    this.#showDetailPanel.current = value;
  }

  get showAssetPath() {
    return this.#showAssetPath.current;
  }

  set showAssetPath(value: boolean) {
    this.#showAssetPath.current = value;
  }

  get showAssetOwners() {
    return this.#showAssetOwners.current;
  }

  set showAssetOwners(value: boolean) {
    this.#showAssetOwners.current = value;
  }

  get memories() {
    return this.#memories.current;
  }

  set memories(value: MemoriesPreferences) {
    this.#memories.current = value;
  }

  hasMemoryPreferences() {
    return !isEqual(this.memories, this.#defaultMemories);
  }
}

export const userPreferencesManager = new UserPreferencesManager();
