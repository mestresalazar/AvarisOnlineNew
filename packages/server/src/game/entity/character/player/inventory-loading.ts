import ContainerPacket from '@kaetram/common/network/impl/container';
import { Modules, Opcodes } from '@kaetram/common/network';

import type { SerializedContainer } from '@kaetram/common/types/slot';
import type { ContainerItem } from '@kaetram/common/types/item';
import type Slot from './containers/slot';

export function preserveUnresolvedItem(slot: Slot, item: ContainerItem): void {
    slot.clear();
    slot.key = item.key;
    slot.count = item.count;
    slot.enchantments = item.enchantments || {};
}

export function chainLoadCallback(
    previousCallback: (() => void) | undefined,
    callback: () => void
): () => void {
    return () => {
        // Run the newest callback first so inventory setup precedes client notifications.
        callback();
        previousCallback?.();
    };
}

export function loadInventoryData<T>(
    loader: (callback: (slots: T[]) => void) => void,
    load: (slots: T[]) => void,
    onLoaded: () => void
): void {
    loader((slots) => {
        load(slots);
        onLoaded();
    });
}

export function canSavePlayer(
    skipDatabase: boolean,
    isGuest: boolean,
    ready: boolean,
    inventoryLoaded: boolean,
    skillsLoaded: boolean
): boolean {
    return !skipDatabase && !isGuest && ready && inventoryLoaded && skillsLoaded;
}

export function createInventoryBatch(data: SerializedContainer): ContainerPacket {
    return new ContainerPacket(Opcodes.Container.Batch, {
        type: Modules.ContainerType.Inventory,
        data
    });
}

export function canProcessPacket(
    packet: number,
    playerDataLoaded: boolean,
    allowedPackets: readonly number[]
): boolean {
    return playerDataLoaded || allowedPackets.includes(packet);
}
