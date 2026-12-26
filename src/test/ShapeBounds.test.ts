/**
 * getTopLeftX/Y of shapes. Shapes are set up without a world (which needs the GUI): only the fields their
 * geometry depends on.
 */
import { Interpreter } from "../compiler/common/interpreter/Interpreter";   // has to be imported before JavaCompiler (import cycle)
import { JavaCompiler } from "../compiler/java/JavaCompiler";
import * as PIXI from "pixi.js";
import { describe, expect, test } from "vitest";
import { CircleClass } from "../compiler/java/runtime/graphics/CircleClass";
import { RectangleClass } from "../compiler/java/runtime/graphics/RectangleClass";
import { PolygonClass } from "../compiler/java/runtime/graphics/PolygonClass";
import { GroupClass } from "../compiler/java/runtime/graphics/GroupClass";
import { TurtleClass } from "../compiler/java/runtime/graphics/TurtleClass";
import type { ShapeClass } from "../compiler/java/runtime/graphics/ShapeClass";

new Interpreter;
new JavaCompiler();

const stage = new PIXI.Container();
const world: any = { app: { stage: stage }, shapesWhichBelongToNoGroup: [] };

function setup<S extends ShapeClass>(shape: S): S {
    shape.world = world;
    shape.container = new PIXI.Graphics();
    stage.addChild(shape.container);
    return shape;
}

function circle(mx: number, my: number, radius: number): CircleClass {
    const c = setup(new CircleClass());
    c.centerXInitial = c.mx = mx;
    c.centerYInitial = c.my = my;
    c.radius = radius;
    c.render();
    return c;
}

function expectTopLeft(shape: ShapeClass, x: number, y: number) {
    expect(shape._getTopLeftX()).toBeCloseTo(x, 6);
    expect(shape._getTopLeftY()).toBeCloseTo(y, 6);
}

describe("getTopLeftX/Y", () => {

    test("follows size changes", () => {
        const c = circle(100, 100, 50);
        expectTopLeft(c, 50, 50);
        c.radius = 10;      // as setRadius does
        c.render();
        expectTopLeft(c, 90, 90);
    });

    test("move, scale and rotate", () => {
        const c = circle(100, 100, 10);
        expectTopLeft(c, 90, 90);
        c._move(5, 7);
        expectTopLeft(c, 95, 97);
        c._scale(2);
        expectTopLeft(c, 85, 87);
        c._rotate(180);     // the rotated top left corner is bottom right
        expectTopLeft(c, 125, 127);
    });

    test("rectangle keeps its size", () => {
        const r = setup(new RectangleClass());
        r.left = 10; r.top = 20; r.initialWidth = 30; r.initialHeight = 40;
        r.centerXInitial = 25; r.centerYInitial = 40;
        r.hitPolygonInitial = [{ x: 10, y: 20 }, { x: 10, y: 60 }, { x: 40, y: 60 }, { x: 40, y: 20 }];
        expectTopLeft(r, 10, 20);
        expect(r.initialWidth).toBe(30);
    });

    test("polygon whose center isn't the center of its bounding box", () => {
        const p = setup(new PolygonClass());
        p.hitPolygonInitial = [{ x: 0, y: 0 }, { x: 9, y: 0 }, { x: 9, y: 9 }, { x: 9, y: 9 }];
        p.centerXInitial = 6.75; p.centerYInitial = 4.5;
        expectTopLeft(p, 0, 0);
    });

    test("turtle: bounding box of its path", () => {
        const t = setup(new TurtleClass());
        t.lineElements = [{ x: 100, y: 200, color: 0, alpha: 1, lineWidth: 1 }];
        t.centerXInitial = 100; t.centerYInitial = 200;
        expectTopLeft(t, 100, 200);
        t.lineElements.push({ x: 60, y: 230, color: 0, alpha: 1, lineWidth: 1 });
        t.lineElements.push({ x: 130, y: 170, color: 0, alpha: 1, lineWidth: 1 });
        expectTopLeft(t, 60, 170);
        t._move(1, 2);
        expectTopLeft(t, 61, 172);
    });

    test("group: bounding box of its elements", () => {
        const g = setup(new GroupClass());
        expectTopLeft(g, 0, 0);       // empty
        g.add(circle(100, 100, 10));
        g.add(circle(50, 200, 20));
        expectTopLeft(g, 30, 90);
        g._move(5, 5);
        expectTopLeft(g, 35, 95);
        const outer = setup(new GroupClass());
        outer.add(g);
        outer.add(circle(10, 300, 5));
        expectTopLeft(outer, 5, 95);
    });
});
