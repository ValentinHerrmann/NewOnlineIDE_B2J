import { expect, test } from 'vitest';
import { ValueRenderer } from '../compiler/common/debugger/ValueRenderer';
import { ExceptionPrinter } from '../compiler/common/interpreter/ExceptionPrinter';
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
