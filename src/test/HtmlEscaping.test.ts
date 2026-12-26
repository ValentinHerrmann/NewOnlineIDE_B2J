import { expect, test } from 'vitest';
import { ValueRenderer } from '../compiler/common/debugger/ValueRenderer';
import { ExceptionPrinter } from '../compiler/common/interpreter/ExceptionPrinter';
import { DebuggerSymbolEntry } from '../compiler/common/debugger/DebuggerSymbolEntry';
import { PrintManager } from '../client/main/gui/PrintManager';
import jQuery from 'jquery';
import { TestTreeviewEntry } from '../compiler/common/testrunner/TestTreeviewEntry';
import { Treeview } from '../tools/components/treeview/Treeview';
import { CompilerFile } from '../compiler/common/module/CompilerFile';

const markup = '<img src=x onerror=alert(1)>';

test('Debugger: values of arrays are escaped if rendered as html', () => {
    for (const [array, oldArray] of [[[markup], undefined], [[[markup]], undefined], [[markup], ["old"]]]) {
        const div = document.createElement('div');
        div.innerHTML = ValueRenderer.quickArrayOutput(array, 100, oldArray, "pulse", true);
        expect(div.querySelector('img')).toBeNull();
        expect(div.textContent).toContain(markup);
    }
    expect(ValueRenderer.quickArrayOutput([markup], 100)).toBe(`["${markup}"]`);
});

test('Stacktrace: names of files are escaped', () => {
    const file = new CompilerFile(markup + ".java");
    const range = { startLineNumber: 1, startColumn: 2, endLineNumber: 1, endColumn: 3 };
    const div = ExceptionPrinter.getHTMLWithLinksForMessage("message", range, file, undefined);
    expect(div.querySelector('img')).toBeNull();
    expect(div.querySelector('.jo_stacktraceLink').textContent).toBe(`File ${markup}.java 1:2`);
});

test('Debugger: types and values are shown as they are', () => {
    const treeViewNode = { caption: "" };
    const entry = Object.assign(Object.create(DebuggerSymbolEntry.prototype), { identifier: "x", isLocalVariable: true, treeViewNode });
    for (const value of [markup, '"&lt;&amp;"']) {
        entry.setCaption(": Box<String>", value, "css");
        const div = document.createElement('div');
        div.innerHTML = treeViewNode.caption;
        expect(div.textContent).toBe("x: Box<String>" + value);
    }
});

test('Output: html and entities are shown as they are', () => {
    const $outputDiv = jQuery('<div></div>');
    const printManager = Object.assign(Object.create(PrintManager.prototype), {
        $outputDiv, $lines: [], maxLines: 2000, newLines: 0, main: { getInterpreter: () => ({ inputManager: {} }) }
    });
    printManager.clear();
    printManager.printIntern(markup + " &lt;&amp;", true, undefined);
    printManager.flush();
    expect($outputDiv.find('img').length).toBe(0);
    expect($outputDiv.text().replaceAll("\u200b", "")).toBe(markup + " &lt;&amp;");
});

test('Testrunner: names of files and tests are escaped', () => {
    Element.prototype.scrollIntoView = () => { };
    const container = document.createElement('div');
    const printed: string[] = [];
    const testrunner: any = {
        testTreeview: new Treeview(container, { captionLine: { enabled: false }, withSelection: true, orderBy: "comparator" }),
        printExecutingTestCaption: (html: string) => printed.push(html),
    };
    const test = { kind: "test", identifier: markup + "test" };
    const group = { kind: "group", identifier: markup + ".py", children: [test] };
    new TestTreeviewEntry(testrunner, undefined, <any>group);

    expect(container.querySelector('img[src="x"]')).toBeNull();
    expect(container.textContent).toContain(markup + ".py");
    expect(container.textContent).toContain(markup + "test");
});
