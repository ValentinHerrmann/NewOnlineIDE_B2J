import { expect, test } from 'vitest';
import jQuery from 'jquery';
import '../compiler/java/JavaCompiler';
import { ErrorManager } from '../client/main/gui/ErrorManager';

function show(setting: string | undefined) {
    const file = { name: "Main.java" };
    const errors = ["warning", "info", "info"].map(level =>
        ({ level, message: level, range: { startLineNumber: 1, startColumn: 1 } }));
    const main = {
        getSettings: () => ({ getValue: () => setting }),
        getCompiler: () => ({ getSortedAndFilteredErrors: () => errors })
    };
    const workspace: any = { getFiles: () => [file], getCurrentlyEditedFile: () => file, errorDisplayLevelByFile: new Map() };
    const tabDiv = document.createElement('div');
    const manager = new ErrorManager(<any>main, <any>{ addTab: () => { } });
    manager.$errorDiv = jQuery(tabDiv);
    manager.showErrors(workspace);
    const shown = () => Array.from(tabDiv.querySelectorAll('.jo_error-text')).map(e => e.textContent);
    const counts = () => Array.from(tabDiv.querySelectorAll('.jo_error-fileCount')).map(e => e.textContent);
    const click = (level: string) => tabDiv.querySelector<HTMLElement>('.jo_error-filter-' + level)!.click();
    return { shown, counts, click };
}

test('Error panel: setting compiler.errorOutputLevel is the default filter of each file', () => {
    expect(show("error").shown()).toEqual([]);
    expect(show("warning").shown()).toEqual(["warning"]);
    expect(show("info").shown()).toEqual(["warning", "info", "info"]);
});

test('Error panel: buttons count all messages and override the setting', () => {
    const panel = show("warning");
    expect(panel.counts()).toEqual(["0", "1", "2"]);
    panel.click("info");
    expect(panel.shown()).toEqual(["warning", "info", "info"]);
    panel.click("error");
    expect(panel.shown()).toEqual([]);
    expect(panel.counts()).toEqual(["0", "1", "2"]);
});
