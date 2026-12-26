/**
 * Names, comments and messages of users and the server are shown as text, not as html.
 */
import { expect, test } from 'vitest';
import jQuery from 'jquery';
import '../compiler/java/JavaCompiler';   // has to be imported before the client (import cycle)
import { HomeworkManager } from '../client/main/gui/HomeworkManager';
import { HistoryElement } from '../client/repository/synchronize/HistoryElement';
import { SynchronizationListElement } from '../client/repository/synchronize/SynchronizationListElement';
import { openContextMenu, setSelectItems } from '../tools/HtmlTools';

const markup = '<img src=x onerror=alert(1)> "&amp;"';

function expectAsText(element: JQuery<HTMLElement>) {
    expect(element.find('img[src="x"]').length).toBe(0);
    expect(element.text()).toContain(markup);
}

test('Homework of a student: names of workspace and file', () => {
    const $homeworkTabRight = jQuery('<div></div>');
    const manager = Object.assign(Object.create(HomeworkManager.prototype), { $homeworkTabRight });
    manager.select({ modules: [{ workspace: { name: "w" + markup }, file: { name: "f" + markup, submitted_date: "d" + markup } }] });
    expect($homeworkTabRight.find('img[src="x"]').length).toBe(0);
    expect($homeworkTabRight.find('.jo_homework-workspace').text()).toBe("w" + markup);
    expect($homeworkTabRight.find('.jo_homework-file').text()).toBe("f" + markup);
    expect($homeworkTabRight.find('.jo_homework-date').text()).toBe("d" + markup);
});

test('History of a repository: name and comment', () => {
    const $historyScrollDiv = jQuery('<div></div>');
    new HistoryElement(<any>{ $historyScrollDiv }, <any>{}, <any>{ version: 1, name: "n" + markup, timestamp: "t", comment: "c" + markup }, 0);
    expect($historyScrollDiv.find('img[src="x"]').length).toBe(0);
    expect($historyScrollDiv.find('.jo_synchro_he_name').text()).toBe("n" + markup);
    expect($historyScrollDiv.find('.jo_synchro_he_comment').text()).toBe("c" + markup);
});

test('Synchronization of a repository: names of files', () => {
    for (const side of ["left", "right"]) {
        const element = Object.assign(Object.create(SynchronizationListElement.prototype), {
            $leftFileDiv: jQuery('<div></div>'), $rightFileDiv: jQuery('<div></div>'),
            $buttonLeftDiv: jQuery('<div></div>'), $buttonRightDiv: jQuery('<div></div>'),
            leftSynchroWorkspace: { isWritable: () => false }, rightSynchroWorkspace: { isWritable: () => false },
            manager: { updateCenterButtons: () => { } },
            [side + "SynchroFile"]: { name: markup, path: [], text: "", repository_file_version: 3 }
        });
        element.compareFilesAndAdaptGUI();
        const $fileDiv: JQuery<HTMLElement> = element[`$${side}FileDiv`];
        expectAsText($fileDiv);
        expect($fileDiv.find('.jo_synchro_fileVersion').text()).toContain("(V 3");
    }
});

test('Context menu: captions', () => {
    const $menu = openContextMenu([
        { caption: markup, callback: () => { } },
        { caption: markup, callback: () => { }, subMenu: [] },
        { caption: markup, callback: () => { }, link: "https://example.org/?a=1&b=2" }
    ], 0, 0);
    expectAsText($menu);
    expect($menu.children().eq(0).text()).toBe(markup);
    expect($menu.find('a').text()).toBe(markup);
    expect($menu.find('a').attr('href')).toBe("https://example.org/?a=1&b=2");
    $menu.remove();
});

test('Select boxes: captions and values', () => {
    const $select = jQuery<HTMLSelectElement>('<select></select>');
    setSelectItems($select, [{ value: 1, object: 1, caption: "a" }, { value: '"' + markup, object: 2, caption: markup }], '"' + markup);
    expectAsText($select);
    expect($select.val()).toBe('"' + markup);
});
