// ── Gesture Plugin — $P Shape + Direction ──────────────────
var tracking=false,points=[],gesture_map={},overlay_handle=0;
var modifiers={ctrl:false,shift:false,alt:false};

function on_keyboard_down(e){if(e.vk===162||e.vk===163)modifiers.ctrl=true;if(e.vk===160||e.vk===161)modifiers.shift=true;if(e.vk===164||e.vk===165)modifiers.alt=true;}
function on_keyboard_up(e){if(e.vk===162||e.vk===163)modifiers.ctrl=false;if(e.vk===160||e.vk===161)modifiers.shift=false;if(e.vk===164||e.vk===165)modifiers.alt=false;}

ctx.log("info","gesture plugin started");

(function(){var s=ctx.storage.get("gesture_map");if(s){try{gesture_map=JSON.parse(s);}catch(e){}}
gesture_map={"R":"^t","L":"^z","D":"{Enter}","U":"{Escape}","DR":"^w","DL":"%{Left}","UR":"%{Right}","UL":"+^t","RD":"{End}","RU":"{Home}","LR":"^t","UD":"{F5}","DRD":"%{F4}"};
ctx.storage.set("gesture_map",JSON.stringify(gesture_map));})();

function on_mouse_down(e){if(e.button!=="Right")return;tracking=true;points=[{x:e.x,y:e.y}];}

function on_mouse_move(e){if(!tracking)return;var l=points[points.length-1];if(Math.abs(e.x-l.x)<4&&Math.abs(e.y-l.y)<4)return;
if(!overlay_handle){var r=ctx.overlay.cmd(JSON.stringify({cmd:"create",x:0,y:0,w:0,h:0}));overlay_handle=parseInt(r)||0;}
if(overlay_handle){ctx.overlay.cmd(JSON.stringify({cmd:"draw_line",h:overlay_handle,x1:l.x,y1:l.y,x2:e.x,y2:e.y,color:0xFF0000,thickness:3}));}
points.push({x:e.x,y:e.y});}

function on_mouse_up(e){if(!tracking)return;tracking=false;
if(overlay_handle){ctx.overlay.cmd(JSON.stringify({cmd:"destroy",h:overlay_handle}));overlay_handle=0;}
if(points.length<5){points=[];return;}var g=recognize(points);points=[];
if(g){var keys=gesture_map[g];if(keys){ctx.log("info","gesture "+g+" -> "+keys);ctx.input.sendKeys(keys);}}}

// ── $P Recognizer ──────────────────────────────────────────
var N=8,THRESHOLD=0.30;
var T_LINE=normalize([{x:0,y:0},{x:100,y:0}]);
var T_L_DN=normalize([{x:0,y:0},{x:0,y:100},{x:100,y:100}]); // ↓→
var T_L_UP=normalize([{x:0,y:0},{x:0,y:-100},{x:100,y:-100}]); // ↑→
var T_LR_DN=normalize([{x:0,y:0},{x:100,y:0},{x:100,y:100}]); // →↓
var T_LR_UP=normalize([{x:0,y:0},{x:100,y:0},{x:100,y:-100}]); // →↑
var T_TRIPLE=normalize([{x:0,y:0},{x:0,y:100},{x:100,y:100},{x:100,y:200}]);

function recognize(raw){if(raw.length<2)return null;var pts=normalize(raw);
var scores=[1-cloud(pts,T_LINE),1-cloud(pts,T_L_DN),1-cloud(pts,T_L_UP),1-cloud(pts,T_LR_DN),1-cloud(pts,T_LR_UP),1-cloud(pts,T_TRIPLE)];
var best_s=Math.max.apply(null,scores),idx=scores.indexOf(best_s);
var name=["line","L-shape-dn","L-shape-up","L-shape-r-dn","L-shape-r-up","triple"][idx];
ctx.log("debug","shape: "+name+" s="+best_s.toFixed(3));
if(best_s<THRESHOLD)return null;
var dx=raw[raw.length-1].x-raw[0].x,dy=raw[raw.length-1].y-raw[0].y,adx=Math.abs(dx),ady=Math.abs(dy);
if(idx===0)return adx>ady?(dx>0?"R":"L"):(dy>0?"D":"U");
if(idx===1)return dx>0?"DR":"DL"; // ↓→ or ↓←
if(idx===2)return dx>0?"UR":"UL"; // ↑→ or ↑←
if(idx===3)return dy>0?"RD":"RU"; // →↓ or →↑
if(idx===4)return dy>0?"RD":"RU"; // →↓ or →↑ (same dir mapping)
return"DRD";}

function normalize(raw){var pts=resample(raw,N);var cx=0,cy=0;for(var i=0;i<N;i++){cx+=pts[i].x;cy+=pts[i].y;}cx/=N;cy/=N;
var mr=0;for(var i=0;i<N;i++){pts[i]={x:pts[i].x-cx,y:pts[i].y-cy};var r=Math.sqrt(pts[i].x*pts[i].x+pts[i].y*pts[i].y);if(r>mr)mr=r;}
if(mr<1)mr=1;for(var i=0;i<N;i++)pts[i]={x:pts[i].x*50/mr,y:pts[i].y*50/mr};return pts;}

function cloud(pts,tpl){var step=4,best=1e9;for(var off=0;off<N;off+=step){var d=Math.min(greedy(pts,tpl,off),greedy(tpl,pts,off));if(d<best)best=d;}
return best/(N*100);}

function greedy(a,b,off){var n=N,m={},s2=0;for(var i=0;i<n;i++){var ai=(i+off)%n,md2=1e9;
for(var j=0;j<n;j++){if(m[j])continue;var dx=a[ai].x-b[j].x,dy=a[ai].y-b[j].y,d2=dx*dx+dy*dy;if(d2<md2)md2=d2;}
m[Object.keys(m).length]=1;s2+=md2;}return Math.sqrt(s2);}

function resample(pts,n){if(pts.length<2)return pts;var t=0;for(var i=1;i<pts.length;i++){var dx=pts[i].x-pts[i-1].x,dy=pts[i].y-pts[i-1].y;t+=Math.sqrt(dx*dx+dy*dy);}
if(t<1)return[pts[0],pts[pts.length-1]];var step=t/(n-1),r=[pts[0]],a=0;
for(var i=1;i<pts.length&&r.length<n;i++){var dx=pts[i].x-pts[i-1].x,dy=pts[i].y-pts[i-1].y;var d=Math.sqrt(dx*dx+dy*dy);if(d<0.001)continue;
if(a+d>=step){var f=(step-a)/d;r.push({x:pts[i-1].x+f*dx,y:pts[i-1].y+f*dy});pts.splice(i,0,r[r.length-1]);a=0;}else a+=d;}
while(r.length<n)r.push(pts[pts.length-1]);return r;}

function on_plugin_action(e){if(e.plugin!=="gesture")return;if(e.action==="gesture.save_map"){try{gesture_map=JSON.parse(e.payload);ctx.storage.set("gesture_map",JSON.stringify(gesture_map));}catch(err){}}}
