import { CommandMenuItemDraggable } from '@/command-menu-item/server-items/edit/components/CommandMenuItemDraggable';
import { CommandMenuItemEditRecordSelectionDropdown } from '@/command-menu-item/server-items/edit/components/CommandMenuItemEditRecordSelectionDropdown';
import { CommandMenuItemOptionsDropdown } from '@/command-menu-item/server-items/edit/components/CommandMenuItemOptionsDropdown';
import { useCommandMenuItemEditPageData } from '@/command-menu-item/server-items/edit/hooks/useCommandMenuItemEditPageData';
import { COMMAND_MENU_CLICK_OUTSIDE_ID } from '@/command-menu/constants/CommandMenuClickOutsideId';
import { SidePanelGroup } from '@/side-panel/components/SidePanelGroup';
import { SidePanelList } from '@/side-panel/components/SidePanelList';
import { DraggableItem } from '@/ui/layout/draggable-list/components/DraggableItem';
import { DraggableList } from '@/ui/layout/draggable-list/components/DraggableList';
import { SelectableListItem } from '@/ui/layout/selectable-list/components/SelectableListItem';
import { SidePanelFooter } from '@/ui/layout/side-panel/components/SidePanelFooter';
import { styled } from '@linaria/react';
import { useLingui } from '@lingui/react/macro';
import { isDefined } from 'twenty-shared/utils';
import {
  IconDotsVertical,
  IconPin,
  IconPinnedOff,
  IconRefresh,
  useIcons,
} from 'twenty-ui/display';
import { Button } from 'twenty-ui/input';
import { themeCssVariables } from 'twenty-ui/theme-constants';
import { type CommandMenuItemFieldsFragment } from '~/generated-metadata/graphql';

const StyledContainer = styled.div`
  display: flex;
  flex-direction: column;
  height: 100%;
`;

const StyledViewbar = styled.div`
  align-items: center;
  backdrop-filter: blur(5px);
  border-bottom: 1px solid ${themeCssVariables.border.color.light};
  display: flex;
  flex-shrink: 0;
  height: 40px;
  padding: ${themeCssVariables.spacing[1]} ${themeCssVariables.spacing[2]};
`;

const StyledContent = styled.div`
  flex: 1;
  overflow: auto;
`;

export const SidePanelCommandMenuItemEditPage = () => {
  const { t } = useLingui();
  const { getIcon } = useIcons();

  const {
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
  } = useCommandMenuItemEditPageData();

  const makeOptionsDropdownWrapper =
    (item: Pick<CommandMenuItemFieldsFragment, 'id' | 'shortLabel'>) =>
    ({ iconButton }: { iconButton: React.ReactElement }) => {
      const defaultValues = commandMenuItemDefaultValuesById.get(item.id);
      const hasDefaultValues = isDefined(defaultValues);

      return (
        <CommandMenuItemOptionsDropdown
          itemId={item.id}
          shortLabel={item.shortLabel}
          defaultShortLabel={
            hasDefaultValues ? (defaultValues.shortLabel ?? null) : null
          }
          hasDefaultValues={hasDefaultValues}
          isLoadingCommandMenuItemDefaultValues={
            isLoadingCommandMenuItemDefaultValues
          }
          iconButton={iconButton}
        />
      );
    };

  return (
    <StyledContainer data-click-outside-id={COMMAND_MENU_CLICK_OUTSIDE_ID}>
      {isIndexPage && (
        <StyledViewbar>
          <CommandMenuItemEditRecordSelectionDropdown />
        </StyledViewbar>
      )}
      <StyledContent>
        <SidePanelList commandGroups={[]} selectableItemIds={selectableItemIds}>
          <SidePanelGroup heading={t`Pinned`}>
            <DraggableList
              onDragEnd={handlePinnedDragEnd}
              draggableItems={displayedPinnedItems.map((item, index) => {
                const ItemIcon = isDefined(item.icon)
                  ? getIcon(item.icon)
                  : undefined;

                return (
                  <DraggableItem
                    key={item.id}
                    draggableId={item.id}
                    index={index}
                    itemComponent={
                      <SelectableListItem
                        itemId={item.id}
                        onEnter={() => handleTogglePin(item.id, true)}
                      >
                        <CommandMenuItemDraggable
                          label={getInterpolatedLabel(item)}
                          Icon={ItemIcon}
                          gripMode="onHover"
                          isIconDisplayedOnHoverOnly={false}
                          iconButtons={[
                            {
                              Icon: IconPinnedOff,
                              onClick: (event) => {
                                event.stopPropagation();
                                handleTogglePin(item.id, true);
                              },
                            },
                            {
                              Icon: IconDotsVertical,
                              Wrapper: makeOptionsDropdownWrapper(item),
                              onClick: () => {},
                            },
                          ]}
                        />
                      </SelectableListItem>
                    }
                  />
                );
              })}
            />
          </SidePanelGroup>

          <SidePanelGroup heading={t`Other`}>
            {displayedOtherItems.map((item) => {
              const ItemIcon = isDefined(item.icon)
                ? getIcon(item.icon)
                : undefined;

              return (
                <SelectableListItem
                  key={item.id}
                  itemId={item.id}
                  onEnter={() => handleTogglePin(item.id, false)}
                >
                  <CommandMenuItemDraggable
                    label={getInterpolatedLabel(item)}
                    Icon={ItemIcon}
                    isIconDisplayedOnHoverOnly={false}
                    iconButtons={[
                      {
                        Icon: IconPin,
                        onClick: (event) => {
                          event.stopPropagation();
                          handleTogglePin(item.id, false);
                        },
                      },
                    ]}
                  />
                </SelectableListItem>
              );
            })}
          </SidePanelGroup>
        </SidePanelList>
      </StyledContent>
      <SidePanelFooter
        actions={[
          <Button
            key="reset"
            Icon={IconRefresh}
            title={t`Reset to default`}
            variant="secondary"
            accent="default"
            size="small"
            onClick={resetCommandMenuItemsDraft}
            disabled={
              isLoadingCommandMenuItemDefaultValues ||
              commandMenuItemDefaultValuesById.size === 0
            }
          />,
        ]}
      />
    </StyledContainer>
  );
};
