import { ClassDiagram } from "../main/gui/diagrams/classdiagram/ClassDiagram";

export class EmbeddedIndexedDB {

    /** undefined if the browser doesn't provide IndexedDB: then scripts aren't persisted */
    private db: IDBDatabase;

    /** Always resolves, also if IndexedDB can't be used. */
    public async open(): Promise<void> {

        return new Promise<void>((resolve) => {
            let unavailable = (reason: any) => {
                console.log("IndexedDB not available: " + reason);
                resolve();
            };

            try {
                if (!window.indexedDB) {
                    unavailable("window.indexedDB is missing");
                    return;
                }

                let request: IDBOpenDBRequest = window.indexedDB.open("LearnJ", 1);

                let that = this;

                request.onerror = function (this: IDBRequest<IDBDatabase>, ev: Event) {
                    unavailable(request.error?.message ?? ev.type);
                };

                request.onsuccess = function (this: IDBRequest<IDBDatabase>, ev: Event) {
                    that.db = request.result;
                    that.db.onerror = function(event) {
                        // Allgemeine Fehlerbehandlung, die für alle Anfragen an die Datenbank gilt.
                        // @ts-ignore
                        console.log("Datenbankfehler: " + event.target.error.message);
                    };
                    resolve();
                };

                request.onupgradeneeded = function (ev: Event) {
                    // @ts-ignore
                    let db: IDBDatabase = ev.target.result;
                    db.createObjectStore("scripts", { keyPath: "scriptId", autoIncrement: false });
                };
            } catch (e) {
                // e.g. SecurityError if the browser blocks storage
                unavailable(e);
            }

        });

    }

    /** @returns undefined if the database can't be used */
    private getObjectStore(): IDBObjectStore | undefined {
        try {
            return this.db?.transaction("scripts", "readwrite").objectStore("scripts");
        } catch (e) {
            console.log("IndexedDB not usable: " + e);
            this.db = undefined;
            return undefined;
        }
    }

    public writeScript(scriptId: string, script: string){

        this.getObjectStore()?.put({
            scriptId: scriptId,
            script: script
        });

    }

    public removeScript(scriptId: string){

        this.getObjectStore()?.delete(scriptId);

    }


    public getScript(scriptId: string, callback: (script: string) => void){

        let scriptObjectStore = this.getObjectStore();
        if (!scriptObjectStore) {
            callback(null);
            return;
        }

        let request = scriptObjectStore.get(scriptId);

        request.onerror = (event) => {
            callback(null);
        }

        request.onsuccess = (event) => {
            if(request.result == null){
                callback(null);
            } else {
                callback(request.result.script);
            }
        }

    }


}
