/** `tid('SCR-006.done', task.id)` -> `SCR-006.done:task-1`: the testID of an element (design 7.12). */
import type { ElementId } from '@generated/ids';
import { tidOf } from './fill';

export const tid = (id: ElementId, entityId?: string | number | null): string => tidOf(id as string, entityId);
