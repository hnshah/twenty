import { useCommandMenuPreviewContextApi } from '@/command-menu-item/server-items/common/hooks/useCommandMenuPreviewContextApi';
import { useCommandMenuItemsFromBackend } from '@/command-menu-item/server-items/common/hooks/useCommandMenuItemsFromBackend';
import { useCommandMenuItemsDraftState } from '@/command-menu-item/server-items/common/hooks/useCommandMenuItemsDraftState';
import { useReorderCommandMenuItemsInDraft } from '@/command-menu-item/server-items/edit/hooks/useReorderCommandMenuItemsInDraft';
import { useResetCommandMenuItemsDraft } from '@/command-menu-item/server-items/edit/hooks/useResetCommandMenuItemsDraft';
import { useUpdateCommandMenuItemInDraft } from '@/command-menu-item/server-items/edit/hooks/useUpdateCommandMenuItemInDraft';
import { sidePanelSearchState } from '@/side-panel/states/sidePanelSearchState';
import { useAtomStateValue } from '@/ui/utilities/state/jotai/hooks/useAtomStateValue';
import { type DropResult } from '@hello-pangea/dnd';
import { CommandMenuContextApiPageType } from 'twenty-shared/types';
import {
  interpolateCommandMenuItemLabel,
  isDefined,
} from 'twenty-shared/utils';
import { normalizeSearchText } from '~/utils/normalizeSearchText';
import { type CommandMenuItemFieldsFragment } from '~/generated-metadata/graphql';

const partitionByPinned = (items: CommandMenuItemFieldsFragment[]) => {
  const pinned = items
    .filter((item) => item.isPinned)
    .sort((a, b) => a.position - b.position);
  const other = items
    .filter((item) => !item.isPinned)
    .sort((a, b) => a.position - b.position);

  return { pinned, other };
};

export const useCommandMenuItemEditPageData = () => {
  const commandMenuContextApi = useCommandMenuPreviewContextApi();
  const commandMenuItemsInCurrentContext = useCommandMenuItemsFromBackend(
    commandMenuContextApi,
  );

  const sidePanelSearch = useAtomStateValue(sidePanelSearchState);
  const { commandMenuItems } = useCommandMenuItemsDraftState();
  const { updateCommandMenuItemInDraft } = useUpdateCommandMenuItemInDraft();
  const { reorderCommandMenuItemInDraft } = useReorderCommandMenuItemsInDraft();

  const getInterpolatedLabel = (item: CommandMenuItemFieldsFragment) =>
    interpolateCommandMenuItemLabel({
      label: item.label,
      context: commandMenuContextApi,
    }) ?? item.label;

  const contextualCommandMenuItemIds = new Set(
    commandMenuItemsInCurrentContext
      .map((item) => item.sourceCommandMenuItemId)
      .filter(isDefined),
  );
  const contextualCommandMenuItemIdsList = Array.from(
    contextualCommandMenuItemIds,
  );

  const {
    commandMenuItemDefaultValuesById,
    isLoadingCommandMenuItemDefaultValues,
    resetCommandMenuItemsDraft,
  } = useResetCommandMenuItemsDraft({
    commandMenuItemIds: contextualCommandMenuItemIdsList,
  });

  const contextualCommandMenuItems = commandMenuItems.filter((item) =>
    contextualCommandMenuItemIds.has(item.id),
  );

  const {
    pinned: allPinnedContextualCommandMenuItems,
    other: allOtherContextualCommandMenuItems,
  } = partitionByPinned(contextualCommandMenuItems);

  const normalizedSearch =
    sidePanelSearch.length > 0
      ? normalizeSearchText(sidePanelSearch)
      : undefined;

  const matchesSearch = (item: CommandMenuItemFieldsFragment) =>
    normalizedSearch === undefined ||
    normalizeSearchText(getInterpolatedLabel(item)).includes(normalizedSearch);

  const displayedPinnedItems =
    allPinnedContextualCommandMenuItems.filter(matchesSearch);
  const displayedOtherItems =
    allOtherContextualCommandMenuItems.filter(matchesSearch);

  const selectableItemIds = [
    ...displayedPinnedItems.map((item) => item.id),
    ...displayedOtherItems.map((item) => item.id),
  ];

  const handleTogglePin = (itemId: string, currentlyPinned: boolean) => {
    if (currentlyPinned) {
      const nextOtherPosition =
        allOtherContextualCommandMenuItems.length === 0
          ? 0
          : allOtherContextualCommandMenuItems[
              allOtherContextualCommandMenuItems.length - 1
            ].position + 1;

      updateCommandMenuItemInDraft(itemId, {
        isPinned: false,
        position: nextOtherPosition,
      });

      return;
    }

    const nextPinnedPosition =
      allPinnedContextualCommandMenuItems.length === 0
        ? 0
        : allPinnedContextualCommandMenuItems[
            allPinnedContextualCommandMenuItems.length - 1
          ].position + 1;

    updateCommandMenuItemInDraft(itemId, {
      isPinned: true,
      position: nextPinnedPosition,
    });
  };

  const handlePinnedDragEnd = (result: DropResult) => {
    const { source, destination, draggableId } = result;

    if (!isDefined(destination)) {
      return;
    }

    if (source.index === destination.index) {
      return;
    }

    const displayedPinnedItemIdsWithoutSource = displayedPinnedItems
      .map((item) => item.id)
      .filter((itemId) => itemId !== draggableId);

    const allPinnedItemsWithoutSource =
      allPinnedContextualCommandMenuItems.filter(
        (item) => item.id !== draggableId,
      );

    const nextDisplayedPinnedItemId =
      displayedPinnedItemIdsWithoutSource[destination.index];
    const previousDisplayedPinnedItemId =
      displayedPinnedItemIdsWithoutSource[destination.index - 1];

    let destinationIndexInAllPinnedItemsWithoutSource: number;

    if (isDefined(nextDisplayedPinnedItemId)) {
      destinationIndexInAllPinnedItemsWithoutSource =
        allPinnedItemsWithoutSource.findIndex(
          (item) => item.id === nextDisplayedPinnedItemId,
        );
    } else if (isDefined(previousDisplayedPinnedItemId)) {
      const previousIndex = allPinnedItemsWithoutSource.findIndex(
        (item) => item.id === previousDisplayedPinnedItemId,
      );

      if (previousIndex === -1) {
        return;
      }

      destinationIndexInAllPinnedItemsWithoutSource = previousIndex + 1;
    } else {
      return;
    }

    if (destinationIndexInAllPinnedItemsWithoutSource === -1) {
      return;
    }

    reorderCommandMenuItemInDraft(
      draggableId,
      destinationIndexInAllPinnedItemsWithoutSource,
      'pinned',
      contextualCommandMenuItemIds,
    );
  };

  const isIndexPage =
    commandMenuContextApi.pageType === CommandMenuContextApiPageType.INDEX_PAGE;

  return {
    displayedPinnedItems,
    displayedOtherItems,
    selectableItemIds,
    commandMenuItemDefaultValuesById,
    isLoadingCommandMenuItemDefaultValues,
    resetCommandMenuItemsDraft,
    getInterpolatedLabel,
    handleTogglePin,
    handlePinnedDragEnd,
    isIndexPage,
  };
};
