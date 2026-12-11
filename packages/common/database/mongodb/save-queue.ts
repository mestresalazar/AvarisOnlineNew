export default class SaveQueue {
    private pending = new Map<string, Promise<void>>();

    public enqueue(username: string, save: () => Promise<void>): Promise<void> {
        let previous = this.pending.get(username) ?? Promise.resolve(),
            current = previous.catch(() => undefined).then(save);

        this.pending.set(username, current);
        void current.then(
            () => this.clear(username, current),
            () => this.clear(username, current)
        );

        return current;
    }

    public async waitFor(username: string): Promise<void> {
        while (true) {
            let current = this.pending.get(username);

            if (!current) return;

            await current;
        }
    }

    private clear(username: string, completed: Promise<void>): void {
        if (this.pending.get(username) === completed) this.pending.delete(username);
    }
}
