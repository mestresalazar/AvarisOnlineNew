import assert from 'node:assert/strict';
import test from 'node:test';

import { Modules, Opcodes, Packets } from '@kaetram/common/network';

import type ContainerPacket from '@kaetram/common/network/impl/container';
import type { ContainerPacketData } from '@kaetram/common/network/impl/container';
import type { SlotData } from '@kaetram/common/types/slot';

import Slot from '../src/game/entity/character/player/containers/slot';
import {
    canProcessPacket,
    canSavePlayer,
    chainLoadCallback,
    createInventoryBatch,
    loadInventoryData,
    preserveUnresolvedItem
} from '../src/game/entity/character/player/inventory-loading';

function createInventoryLoad(loadMongo: (callback: (slots: SlotData[]) => void) => void) {
    let slots: SlotData[] = [],
        loaded = false,
        saves = 0,
        batch: ContainerPacket | undefined;

    let sendBatch = () => {
        batch = createInventoryBatch({ slots: [...slots] });
    };

    let onLoaded = chainLoadCallback(undefined, sendBatch);

    onLoaded = chainLoadCallback(onLoaded, () => {
        if (slots.some((slot) => slot.key === 'coppersword' || slot.key === 'bronzeaxe')) return;

        slots = [
            ...slots,
            { index: slots.length, key: 'coppersword', count: 1, enchantments: {} },
            { index: slots.length + 1, key: 'bronzeaxe', count: 1, enchantments: {} }
        ];
    });

    loadInventoryData(
        loadMongo,
        (loadedSlots) => {
            slots = [...loadedSlots];
            onLoaded();
        },
        () => {
            loaded = true;
        }
    );

    return {
        save(ready: boolean) {
            if (canSavePlayer(false, false, ready, loaded, true)) saves++;
        },
        canReceive(packet: Packets) {
            return canProcessPacket(packet, loaded, [
                Packets.Handshake,
                Packets.Login,
                Packets.Ready,
                Packets.Network
            ]);
        },
        get loaded() {
            return loaded;
        },
        get saves() {
            return saves;
        },
        get batch(): ContainerPacket | undefined {
            return batch;
        }
    };
}

async function waitForMongoResponse(): Promise<void> {
    await new Promise<void>((resolve) => setTimeout(resolve, 20));
}

test('does not save or process actions during a delayed Mongo load, then batches persisted slots', async () => {
    let finishLoad!: (slots: SlotData[]) => void,
        inventory = createInventoryLoad((callback) => {
            finishLoad = callback;
        });

    inventory.save(true);

    assert.equal(inventory.loaded, false);
    assert.equal(inventory.saves, 0);
    assert.equal(inventory.canReceive(Packets.Movement), false);
    assert.equal(Boolean(inventory.batch), false);

    await waitForMongoResponse();
    finishLoad([{ index: 0, key: 'coppersword', count: 1, enchantments: {} }]);

    let batch = inventory.batch,
        batchData = batch?.data as ContainerPacketData | undefined;

    assert.equal(inventory.loaded, true);
    assert.equal(inventory.canReceive(Packets.Movement), true);
    assert.equal(batch?.opcode, Opcodes.Container.Batch);
    assert.equal(batchData?.type, Modules.ContainerType.Inventory);
    assert.equal(batchData?.data?.slots[0].key, 'coppersword');

    inventory.save(true);
    assert.equal(inventory.saves, 1);
});

test('completes an empty Mongo result and batches the initial items for a new player', async () => {
    let inventory = createInventoryLoad((callback) => {
        setTimeout(() => callback([]), 20);
    });

    assert.equal(inventory.loaded, false);
    await waitForMongoResponse();

    let batchData = inventory.batch?.data as ContainerPacketData | undefined,
        keys = batchData?.data?.slots.map((slot) => slot.key) ?? [];

    assert.equal(inventory.loaded, true);
    assert.equal(inventory.batch?.opcode, Opcodes.Container.Batch);
    assert.equal(batchData?.type, Modules.ContainerType.Inventory);
    assert.ok(keys.includes('coppersword'));
    assert.ok(keys.includes('bronzeaxe'));
    assert.equal(inventory.saves, 0);
});

test('does not save or process actions until delayed skill data has loaded', () => {
    let inventoryLoaded = true,
        skillsLoaded = false,
        allowedPackets = [Packets.Handshake, Packets.Login, Packets.Ready, Packets.Network];

    assert.equal(
        canSavePlayer(false, false, true, inventoryLoaded, skillsLoaded),
        false
    );
    assert.equal(
        canProcessPacket(Packets.Movement, inventoryLoaded && skillsLoaded, allowedPackets),
        false
    );

    skillsLoaded = true;

    assert.equal(canSavePlayer(false, false, true, inventoryLoaded, skillsLoaded), true);
    assert.equal(
        canProcessPacket(Packets.Movement, inventoryLoaded && skillsLoaded, allowedPackets),
        true
    );
});

test('preserves unresolved legacy inventory items in the client batch', () => {
    let slot = new Slot(0);

    preserveUnresolvedItem(slot, {
        index: 0,
        key: 'ratpet',
        count: 1,
        enchantments: {}
    });

    let batchData = createInventoryBatch({ slots: [slot.serialize(true)] }).data as
        | ContainerPacketData
        | undefined;

    assert.equal(batchData?.type, Modules.ContainerType.Inventory);
    assert.equal(batchData?.data?.slots[0].key, 'ratpet');
    assert.equal(batchData?.data?.slots[0].count, 1);
});
