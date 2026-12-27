/**
 * java's MqttClient against a mocked mqtt.js client, and the matching of subscribed topic filters.
 */
import { Interpreter } from "../compiler/common/interpreter/Interpreter";   // has to be imported before JavaCompiler (import cycle)
import { EventEmitter } from "events";
import mqtt from "mqtt";
import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";
import { SchedulerState } from "../compiler/common/interpreter/SchedulerState";
import { CompilerFile } from "../compiler/common/module/CompilerFile";
import { JavaCompiler } from "../compiler/java/JavaCompiler";
import { topicMatches } from "../compiler/java/runtime/network/mqtt/MqttTopics";
import { StoreOutputPrintManager } from "./StoreOutputPrintManager";

/** behaves like mqtt.js: end() emits "close" and no further "connect" */
class FakeClient extends EventEmitter {
    subscriptions: string[] = [];
    published: string[] = [];
    ended = 0;
    subscribe(topic: string) { this.subscriptions.push(topic); }
    publish(topic: string, message: string) { this.published.push(topic + " " + message); }
    end() {
        if (this.ended++ == 0) this.emit("close");
        return this;
    }
    message(topic: string, message: string) { this.emit("message", topic, Buffer.from(message)); }
}

let clients: FakeClient[] = [];
beforeEach(() => {
    clients = [];
    vi.spyOn(mqtt, "connect").mockImplementation((() => {
        const client = new FakeClient();
        clients.push(client);
        return client;
    }) as any);
});
afterEach(() => { vi.restoreAllMocks(); });

const wait = () => new Promise(resolve => setTimeout(resolve, 2));

class Program {
    printManager = new StoreOutputPrintManager();
    interpreter = new Interpreter({ printManager: this.printManager });

    static async start(source: string) {
        const p = new Program();
        const file = new CompilerFile("Main.java");
        file.setText(source);
        const compiler = new JavaCompiler();
        compiler.setFiles([file]);
        const executable = (await compiler.compileIfDirty())!;
        expect(executable.getAllErrors().filter(e => e.level == "error").map(e => e.message)).toEqual([]);
        p.interpreter.setExecutable(executable);
        p.interpreter.start();
        return p;
    }

    get output() { return this.printManager.output; }
    get running() { return this.interpreter.state == SchedulerState.running; }

    async runUntil(condition: () => boolean) {
        for (let i = 0; i < 500; i++) {
            if (condition()) return;
            this.interpreter.runLoop.tick(33);
            await wait();
        }
        throw new Error("timeout, output so far: " + this.output);
    }

    end() { return this.runUntil(() => !this.running); }
}

/** connects, then waits until n messages have arrived */
const receiver = (n: number, subscriptions: string, afterwards: string = "") => `
    H h = new H();
    MqttClient c = new MqttClient("ws://broker");
    ${subscriptions}
    println("ready");
    while (h.n < ${n}) { Thread.sleep(2); }
    ${afterwards}
    println("end");
    class H implements MqttHandler {
        int n;
        public void onMessage(String topic, String message) { println(topic + " " + message); n++; }
    }`;

describe("topic filters", () => {
    test.each([
        ["a/b", "a/b", true], ["a/b", "a", false], ["a", "a/b", false],
        ["+", "a", true], ["+", "a/b", false], ["a/+", "a/b", true], ["a/+", "a", false], ["a/+/c", "a/b/c", true],
        ["+/+", "/a", true], ["a/+", "a/", true],
        ["#", "a", true], ["#", "a/b/c", true], ["a/#", "a/b/c", true], ["a/#", "a", true], ["a/#", "b/a", false],
        ["+/b/#", "a/b", true],
        ["#", "$SYS/x", false], ["+/x", "$SYS/x", false], ["$SYS/#", "$SYS/x", true], ["$SYS/+", "$SYS/x", true],
    ])("%s matches %s: %s", (filter, topic, expected) => {
        expect(topicMatches(filter, topic)).toBe(expected);
    });
});

describe("MqttClient", () => {

    const connectAndCatch = `
        try {
            MqttClient c = new MqttClient("ws://unreachable");
            println("connected");
        } catch (MqttException e) {
            println("caught");
        }`;

    test.each([["error", "close"], ["close"]])("unreachable broker throws MqttException once (%s)", async (...events) => {
        const p = await Program.start(connectAndCatch);
        await p.runUntil(() => clients.length == 1);
        for (const event of events) clients[0].emit(event, new Error("ECONNREFUSED"));
        await p.end();
        expect(p.output).toBe("caught\n");
        expect(clients[0].ended).toBeGreaterThan(0);      // no further attempts
        clients[0].emit("error", new Error("late"));      // must not be an unhandled "error" event
    });

    test("stop while connecting", async () => {
        const p = await Program.start(connectAndCatch);
        await p.runUntil(() => clients.length == 1);
        p.interpreter.stop(false);
        expect(clients[0].ended).toBe(1);
        clients[0].emit("connect");
        clients[0].emit("error", new Error("late"));
        expect(p.output).toBe("");
    });

    test("close(), then end of the program; the next program can be started and stopped", async () => {
        const p = await Program.start(`
            MqttClient c = new MqttClient("ws://broker");
            c.close();
            println("end");`);
        await p.runUntil(() => clients.length == 1);
        clients[0].emit("connect");
        await p.end();
        expect(p.output).toBe("end\n");
        expect(clients[0].ended).toBe(1);      // no "stop" callback left over

        p.interpreter.start();
        await p.runUntil(() => clients.length == 2);
        clients[1].emit("connect");
        await p.end();
        expect(p.output).toBe("end\n");
    });

    test("broker closes the connection first", async () => {
        const p = await Program.start(receiver(1, `c.subscribe("a", h);`, `c.publish("x", "y");`));
        await p.runUntil(() => clients.length == 1);
        clients[0].emit("connect");
        await p.runUntil(() => p.output.includes("ready"));
        clients[0].emit("close");
        clients[0].message("a", "1");
        await p.end();
        expect(p.output).toBe("ready\na 1\nend\n");
        expect(clients[0].published).toEqual(["x y"]);
        expect(clients[0].ended).toBe(1);      // no further attempts to reconnect
    });

    test("keeps working after a reconnect", async () => {
        const p = await Program.start(receiver(2, `c.subscribe("a", h);`));
        await p.runUntil(() => clients.length == 1);
        clients[0].emit("connect");
        await p.runUntil(() => p.output.includes("ready"));
        clients[0].emit("close");
        clients[0].emit("error", new Error("lost"));
        clients[0].emit("connect");
        clients[0].message("a", "1");
        clients[0].message("a", "2");
        await p.end();
        expect(p.output).toBe("ready\na 1\na 2\nend\n");
        expect(clients[0].listenerCount("message")).toBe(1);
    });

    test("handlers of filters with wildcards are called", async () => {
        const p = await Program.start(receiver(3, `c.subscribe("+", h); c.subscribe("#", h);`));
        await p.runUntil(() => clients.length == 1);
        clients[0].emit("connect");
        await p.runUntil(() => p.output.includes("ready"));
        clients[0].message("t", "1");
        await p.runUntil(() => p.output.split("t 1").length == 3);
        clients[0].message("u/v", "2");
        await p.end();
        expect(p.output).toBe("ready\nt 1\nt 1\nu/v 2\nend\n");
    });
});
