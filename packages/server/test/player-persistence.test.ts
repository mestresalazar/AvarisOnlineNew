import assert from 'node:assert/strict';
import test from 'node:test';

import SaveQueue from '@kaetram/common/database/mongodb/save-queue';

test('waits for the pending save before loading a reconnecting player', async () => {
    let queue = new SaveQueue(),
        saved = false,
        loginFinished = false,
        finishSave!: () => void,
        finishQueuedSave!: () => void;

    let save = queue.enqueue(
        'player',
        () =>
            new Promise<void>((resolve) => {
                finishSave = () => {
                    saved = true;
                    resolve();
                };
            })
    );
    let login = queue.waitFor('player').then(() => {
        assert.equal(saved, true);
        loginFinished = true;
    });

    let queuedSave = queue.enqueue(
        'player',
        () =>
            new Promise<void>((resolve) => {
                finishQueuedSave = resolve;
            })
    );

    await new Promise<void>((resolve) => setImmediate(resolve));
    assert.equal(saved, false);

    finishSave();
    await new Promise<void>((resolve) => setImmediate(resolve));
    assert.equal(loginFinished, false);

    finishQueuedSave();
    await Promise.all([save, queuedSave, login]);
    assert.equal(loginFinished, true);
});
