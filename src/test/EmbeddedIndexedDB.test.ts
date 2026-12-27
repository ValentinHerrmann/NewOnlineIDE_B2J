import { afterEach, expect, test, vi } from 'vitest';
import { EmbeddedIndexedDB } from '../client/embedded/EmbeddedIndexedDB';

afterEach(() => { vi.unstubAllGlobals(); });

const failingBrowsers: [string, any][] = [
    ["is missing", undefined],
    ["throws", { open: () => { throw new DOMException("blocked", "SecurityError"); } }],
    ["reports an error", {
        open: () => {
            const request: any = {};
            setTimeout(() => request.onerror(new Event("error")));
            return request;
        }
    }],
];

for (const [title, indexedDB] of failingBrowsers) {
    test(`IndexedDB ${title}: open() settles and nothing is persisted`, async () => {
        vi.stubGlobal("indexedDB", indexedDB);
        const db = new EmbeddedIndexedDB();
        await db.open();
        db.writeScript("id", "text");
        db.removeScript("id");
        const callback = vi.fn();
        db.getScript("id", callback);
        expect(callback).toHaveBeenCalledWith(null);
    });
}
