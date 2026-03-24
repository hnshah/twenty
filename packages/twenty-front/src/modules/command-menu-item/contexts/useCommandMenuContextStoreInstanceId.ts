import { ContextStoreComponentInstanceContext } from '@/context-store/states/contexts/ContextStoreComponentInstanceContext';
import { useAvailableComponentInstanceId } from '@/ui/utilities/state/component-state/hooks/useAvailableComponentInstanceId';

export const useCommandMenuContextStoreInstanceId = () =>
  useAvailableComponentInstanceId(ContextStoreComponentInstanceContext);
