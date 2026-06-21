// ── Gesture Plugin — $P + Direction ────────────────────────

var tracking = false, points = [], gesture_map = {}, overlay_handle = 0;
var modifiers = { ctrl: false, shift: false, alt: false };

// Track modifier keys
function on_keyboard_down(e) {
    if (e.vk === 162 || e.vk === 163) modifiers.ctrl = true;
    if (e.vk === 160 || e.vk === 161) modifiers.shift = true;
    if (e.vk === 164 || e.vk === 165) modifiers.alt = true;
}
function on_keyboard_up(e) {
    if (e.vk === 162 || e.vk === 163) modifiers.ctrl = false;
    if (e.vk === 160 || e.vk === 161) modifiers.shift = false;
    if (e.vk === 164 || e.vk === 165) modifiers.alt = false;
}

ctx.log("info", "gesture plugin started");

(function() {
    var s = ctx.storage.get("gesture_map");
    if (s) { try { gesture_map = JSON.parse(s); } catch(e){} }
    gesture_map = {
        "→":"^t","←":"+{Tab}","↓":"{Enter}","↑":"{Escape}",
        "↓→":"^w","↓←":"%{Left}","↑→":"%{Right}","↑←":"+^t",
        "→↓":"{End}","→↑":"{Home}","←→":"^t","↑↓":"{F5}",
        "↓→↓":"%{F4}",
    };
    ctx.storage.set("gesture_map", JSON.stringify(gesture_map));
})();

function on_mouse_down(e) {
    if(e.button!=="Right")return;
    tracking=true;points=[{x:e.x,y:e.y}];
    // Create fullscreen transparent overlay for gesture trail
    var r = ctx.overlay.cmd(JSON.stringify({cmd:"create",x:0,y:0,w:1920,h:1080}));
    overlay_handle = parseInt(r) || 0;
    if(overlay_handle) ctx.log("debug","overlay created: "+overlay_handle);
}

function on_mouse_move(e) {
    if(!tracking)return;
    var l=points[points.length-1];
    if(Math.abs(e.x-l.x)<4&&Math.abs(e.y-l.y)<4)return;
    if(overlay_handle){
        ctx.overlay.cmd(JSON.stringify({cmd:"draw_line",h:overlay_handle,x1:l.x,y1:l.y,x2:e.x,y2:e.y,color:0xFF0000,thickness:3}));
    }
    points.push({x:e.x,y:e.y});
}

function on_mouse_up(e) {
    if(!tracking)return;tracking=false;
    if(overlay_handle){ctx.overlay.cmd(JSON.stringify({cmd:"destroy",h:overlay_handle}));overlay_handle=0;}
    if(points.length<5){ctx.log("debug","gesture: too few points ("+points.length+")");points=[];return;}
    var g=recognize(points);points=[];
    if(g){var keys=gesture_map[g];if(keys){ctx.log("info","gesture "+g+" -> "+keys);ctx.input.sendKeys(keys);}else ctx.log("info","gesture "+g+" (no action mapped)");}
    else ctx.log("debug","gesture: no match");
}

// ── $P Recognizer ──────────────────────────────────────────

var N=16,THRESHOLD=0.45;

var SHAPES = ["line","L-shape","L-shape-r","triple"];
var DIRS   = ["→","←","↓","↑","↓→","↓←","↑→","↑←","→↓","→↑","←→","↑↓","↓→↓"];

function recognize(raw) {
    if(raw.length<2)return null;
    var pts = normalize(raw);
    // Classify shape
    var shape = classify(pts);
    if(!shape){ctx.log("debug","shape unknown");return null;}
    // Determine direction from raw points
    return dir_name(raw, shape);
}

function normalize(raw) {
    var pts = resample(raw, N);
    var cx=0,cy=0; for(var i=0;i<N;i++){cx+=pts[i].x;cy+=pts[i].y;} cx/=N;cy/=N;
    var mr=0; for(var i=0;i<N;i++){pts[i]={x:pts[i].x-cx,y:pts[i].y-cy};var r=Math.sqrt(pts[i].x*pts[i].x+pts[i].y*pts[i].y);if(r>mr)mr=r;}
    if(mr<1)mr=1; for(var i=0;i<N;i++) pts[i]={x:pts[i].x*50/mr,y:pts[i].y*50/mr};
    return pts;
}

// Shape templates (computed at load, normalized)
var T_LINE   = normalize([{x:0,y:0},{x:100,y:0}]);
var T_LSHAPE = normalize([{x:0,y:0},{x:0,y:100},{x:100,y:100}]);
var T_LSHAPER= normalize([{x:0,y:0},{x:100,y:0},{x:100,y:100}]);
var T_TRIPLE = normalize([{x:0,y:0},{x:0,y:100},{x:100,y:100},{x:100,y:200}]);

function classify(pts) {
    var best_s=0, best_n=null;
    var s1=1-cloud_match(pts,T_LINE);    if(s1>best_s){best_s=s1;best_n="line";}
    var s2=1-cloud_match(pts,T_LSHAPE);  if(s2>best_s){best_s=s2;best_n="L-shape";}
    var s3=1-cloud_match(pts,T_LSHAPER); if(s3>best_s){best_s=s3;best_n="L-shape-r";}
    var s4=1-cloud_match(pts,T_TRIPLE);  if(s4>best_s){best_s=s4;best_n="triple";}
    ctx.log("debug","shape: "+best_n+" s="+best_s.toFixed(3));
    if(best_s<THRESHOLD)return null;
    return best_n;
}

function dir_name(raw, shape) {
    var dx=raw[raw.length-1].x-raw[0].x, dy=raw[raw.length-1].y-raw[0].y;
    var adx=Math.abs(dx), ady=Math.abs(dy);
    if(shape==="line"){
        if(adx>ady) return dx>0?"→":"←";
        return dy>0?"↓":"↑";
    }
    if(shape==="L-shape"){
        // Starts vertical, ends horizontal
        if(dy>0&&dx>0)return"↓→"; if(dy>0&&dx<0)return"↓←";
        if(dy<0&&dx>0)return"↑→"; if(dy<0&&dx<0)return"↑←";
        return ady>adx?(dy>0?"↓":"↑"):(dx>0?"→":"←");
    }
    if(shape==="L-shape-r"){
        // Starts horizontal, ends vertical
        if(dx>0&&dy>0)return"→↓"; if(dx<0&&dy>0)return"←↓";
        if(dx>0&&dy<0)return"→↑"; if(dx<0&&dy<0)return"←↑";
        return adx>ady?(dx>0?"→":"←"):(dy>0?"↓":"↑");
    }
    if(shape==="triple") return "↓→↓";
    return "→";
}

// ── $P core ─────────────────────────────────────────────────

function cloud_match(pts, tpl) {
    var step=8, best=1e9;
    for(var off=0;off<N;off+=step){
        var d=Math.min(greedy(pts,tpl,off),greedy(tpl,pts,off));
        if(d<best)best=d;
    }
    return best/(N*141.4);
}

function greedy(a,b,off){var n=N,m={},s=0;for(var i=0;i<n;i++){var ai=(i+off)%n,md=1e9,mj=-1;for(var j=0;j<n;j++){if(m[j])continue;var dx=a[ai].x-b[j].x,dy=a[ai].y-b[j].y,d=dx*dx+dy*dy;if(d<md){md=d;mj=j;}}m[mj]=1;s+=Math.sqrt(md);}return s;}

function resample(pts,n){if(pts.length<2)return pts;var t=0;for(var i=1;i<pts.length;i++){var dx=pts[i].x-pts[i-1].x,dy=pts[i].y-pts[i-1].y;t+=Math.sqrt(dx*dx+dy*dy);}if(t<1)return[pts[0],pts[pts.length-1]];var step=t/(n-1),r=[pts[0]],a=0;for(var i=1;i<pts.length&&r.length<n;i++){var dx=pts[i].x-pts[i-1].x,dy=pts[i].y-pts[i-1].y;var d=Math.sqrt(dx*dx+dy*dy);if(d<0.001)continue;if(a+d>=step){var f=(step-a)/d;r.push({x:pts[i-1].x+f*dx,y:pts[i-1].y+f*dy});pts.splice(i,0,r[r.length-1]);a=0;}else a+=d;}while(r.length<n)r.push(pts[pts.length-1]);return r;}

function on_plugin_action(e) { if(e.plugin!=="gesture")return;if(e.action==="gesture.save_map"){try{gesture_map=JSON.parse(e.payload);ctx.storage.set("gesture_map",JSON.stringify(gesture_map));}catch(err){}} }
