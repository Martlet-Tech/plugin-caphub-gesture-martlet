// ── Gesture Plugin ──────────────────────────────────────────
// Hold right button, draw a shape, release to trigger action.

var tracking = false;
var points = [];
var gesture_map = {};

ctx.log("info", "gesture plugin started");

var stored = ctx.storage.get("gesture_map");
if (stored) {
    try { gesture_map = JSON.parse(stored); } catch (e) { init_defaults(); }
} else {
    init_defaults();
}

function init_defaults() {
    gesture_map = { "R": "^c", "L": "^z", "D": "{Enter}", "U": "{Escape}", "UR": "^v", "Circle": "^a" };
    save_map();
}

function save_map() { ctx.storage.set("gesture_map", JSON.stringify(gesture_map)); }

function on_mouse_down(e) {
    if (e.button !== "Right") return;
    tracking = true;
    points = [{ x: e.x, y: e.y }];
}

function on_mouse_move(e) {
    if (!tracking) return;
    var last = points[points.length - 1];
    if (Math.abs(e.x - last.x) < 4 && Math.abs(e.y - last.y) < 4) return;
    points.push({ x: e.x, y: e.y });
}

function on_mouse_up(e) {
    if (!tracking) return;
    tracking = false;
    if (points.length < 3) { ctx.log("debug", "gesture: too few points"); points = []; return; }
    var dx = points[points.length-1].x - points[0].x;
    var dy = points[points.length-1].y - points[0].y;
    if (Math.abs(dx) < 20 && Math.abs(dy) < 20) { ctx.log("debug", "gesture: too short"); points = []; return; }
    var gesture = recognize(points);
    points = [];
    if (!gesture) { ctx.log("debug", "gesture: no match"); return; }
    var keys = gesture_map[gesture];
    if (keys) { ctx.log("info", "gesture " + gesture + " -> " + keys); ctx.input.sendKeys(keys); }
}

function recognize(pts) {
    var dx = pts[pts.length-1].x - pts[0].x;
    var dy = pts[pts.length-1].y - pts[0].y;
    var adx = Math.abs(dx), ady = Math.abs(dy);

    var turns = 0, pq = quad(pts[1].x-pts[0].x, pts[1].y-pts[0].y);
    for (var i = 2; i < pts.length; i++) {
        var q = quad(pts[i].x-pts[i-1].x, pts[i].y-pts[i-1].y);
        if (q !== pq) { turns++; pq = q; }
    }
    if (turns >= 3) return "Circle";
    if (adx > 20 && ady > 20) return dx > 0 ? (dy < 0 ? "UR" : "DR") : (dy < 0 ? "UL" : "DL");
    return adx > ady ? (dx > 0 ? "R" : "L") : (dy > 0 ? "D" : "U");
}

function quad(dx, dy) { return dx >= 0 ? (dy <= 0 ? 1 : 4) : (dy <= 0 ? 2 : 3); }

function on_plugin_action(e) {
    if (e.plugin !== "gesture") return;
    if (e.action === "gesture.save_map") {
        try { gesture_map = JSON.parse(e.payload); save_map(); } catch (err) {}
    }
}
