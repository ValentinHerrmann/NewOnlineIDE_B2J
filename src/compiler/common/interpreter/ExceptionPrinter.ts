import { DOM } from "../../../tools/DOM";
import { JavaCompilerStringConstants } from "../../java/JavaCompilerStringConstants";
import { IMain } from "../IMain";
import { InterpreterMessages } from "../language/InterpreterMessages";
import { CompilerFile } from "../module/CompilerFile";
import { IRange } from "../range/Range";
import { IPrintManager } from "./IPrintManager";
import { Exception, Stacktrace } from "./ThrowableType";
import '/assets/css/exception.css';


export class ExceptionPrinter {

    /*
     * Exception in thread "main" java.lang.RuntimeException: Something has gone wrong, aborting!
        at com.myproject.module.MyProject.badMethod(MyProject.java:22)
        at com.myproject.module.MyProject.oneMoreMethod(MyProject.java:18)
        at com.myproject.module.MyProject.anotherMethod(MyProject.java:14)
        at com.myproject.module.MyProject.someMethod(MyProject.java:10)
        at com.myproject.module.MyProject.main(MyProject.java:6)
     */

    /**
     *
     * @param exception
     * @param stacktrace
     * @param printManager
     * @returns
     */

    static printWithLinks(exception: Exception, stacktrace: Stacktrace, printManager?: IPrintManager, main?: IMain) {

        if (!printManager || !main) return;

        let outerDiv = this.getHtmlWithLinks(exception, stacktrace, main);

        outerDiv.style.marginTop = '10px';

        printManager.printHtmlElement(outerDiv);

    }

    static getHtmlWithLinks(exception: Exception, stacktrace: Stacktrace, main: IMain | undefined): HTMLDivElement {

        let outerDiv = DOM.makeDiv(undefined, 'jo_exceptionPrinter_outer');

        let headingDiv = DOM.makeDiv(outerDiv, 'jo_exceptionPrinter_heading');

        if(!exception["getThread"]){
            console.error(exception);
            return;
            //
        }

        let inThread = exception.getThread() ? " in thread " + exception.getThread()!.name : "";
        headingDiv.textContent = `${exception.getIdentifier()}${inThread}: ${exception.getMessage()}`;

        for (let ste of stacktrace) {
            if (ste.omittedCallsBefore) {
                DOM.makeDiv(outerDiv, 'jo_exceptionPrinter_stacktrace').textContent = InterpreterMessages.OmittedCalls(ste.omittedCallsBefore);
            }
            if (!ste.range) continue;
            let stacktraceDiv = DOM.makeDiv(outerDiv, 'jo_exceptionPrinter_stacktrace');
            let method: string;
            if(ste.methodIdentifierWithClass.endsWith("."+JavaCompilerStringConstants.mainMethodIdentifier)){
                method = "in main program";
            }else if(ste.methodIdentifierWithClass.startsWith("$MainClass")){
                method = `in ${ste.methodIdentifierWithClass.split(".")[1]}`;
            }else{
                method = `at ${ste.methodIdentifierWithClass}`;
            }

            let linkSpan = this.makeLinkSpan(ste.file, ste.range);
            stacktraceDiv.append(method + " (", linkSpan, ")");
            linkSpan.addEventListener("click", () => {
                main?.showProgramPosition(ste.file, ste.range);
            })

        }

        return outerDiv;
    }

    /** Builds the link with textContent, as the name of a file may contain html (e.g. if it comes from an imported workspace) */
    private static makeLinkSpan(file: CompilerFile, range: IRange): HTMLSpanElement {
        let linkSpan = document.createElement('span');
        linkSpan.className = "jo_stacktraceLink";
        linkSpan.textContent = `File ${file.name} ${range.startLineNumber}:${range.startColumn}`;
        return linkSpan;
    }

    static getHTMLWithLinksForMessage(message: string, range: IRange|undefined, file: CompilerFile, main: IMain): HTMLDivElement {
        let outerDiv = DOM.makeDiv(undefined, 'jo_exceptionPrinter_outer');

        let headingDiv = DOM.makeDiv(outerDiv, 'jo_exceptionPrinter_heading');
        headingDiv.textContent = message;

        if(range){
            let stacktraceDiv = DOM.makeDiv(outerDiv, 'jo_exceptionPrinter_stacktrace');
            let linkSpan = this.makeLinkSpan(file, range);
            stacktraceDiv.append("at ", linkSpan);
            linkSpan.addEventListener("click", () => {
                main.showProgramPosition(file, range);
            })
        }

        return outerDiv;
    }
}