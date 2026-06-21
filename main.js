// ── Gesture Plugin — $P Shape + Direction ──────────────────
var tracking=false,points=[],gesture_map={},overlay_handle=0;
var modifiers={ctrl:false,shift:false,alt:false};

function on_keyboard_down(e){if(e.vk===162||e.vk===163)modifiers.ctrl=true;if(e.vk===160||e.vk===161)modifiers.shift=true;if(e.vk===164||e.vk===165)modifiers.alt=true;}
function on_keyboard_up(e){if(e.vk===162||e.vk===163)modifiers.ctrl=false;if(e.vk===160||e.vk===161)modifiers.shift=false;if(e.vk===164||e.vk===165)modifiers.alt=false;}

ctx.log("info","gesture plugin started");

(function(){var s=ctx.storage.get("gesture_map");if(s){try{gesture_map=JSON.parse(s);}catch(e){}}
gesture_map={"R":"^{Tab}","L":"+^{Tab}","D":"{Enter}","U":"{Escape}","DR":"^w","DL":"%{Left}","UR":"%{Right}","UL":"+^t","RD":"{End}","RU":"{Home}","LR":"^t","UD":"{F5}","DRD":"%{F4}"};
ctx.storage.set("gesture_map",JSON.stringify(gesture_map));})();

function on_mouse_down(e){if(e.button!=="Right")return;tracking=true;points=[{x:e.x,y:e.y}];}

function on_mouse_move(e){if(!tracking)return;var l=points[points.length-1];if(Math.abs(e.x-l.x)<4&&Math.abs(e.y-l.y)<4)return;
if(!overlay_handle){var r=ctx.overlay.cmd(JSON.stringify({cmd:"create",x:0,y:0,w:0,h:0}));overlay_handle=parseInt(r)||0;
if(overlay_handle)ctx.overlay.cmd(JSON.stringify({cmd:"dim",h:overlay_handle}));}
if(overlay_handle){ctx.overlay.cmd(JSON.stringify({cmd:"draw_line",h:overlay_handle,x1:l.x,y1:l.y,x2:e.x,y2:e.y,color:0xFF0000,thickness:3}));}
points.push({x:e.x,y:e.y});}

function on_mouse_up(e){if(!tracking)return;tracking=false;
if(overlay_handle){ctx.overlay.cmd(JSON.stringify({cmd:"destroy",h:overlay_handle}));overlay_handle=0;}
if(points.length<5){ctx.log("debug","gesture: too few points ("+points.length+")");points=[];return;}
var g=recognize(points);points=[];
if(g){var keys=gesture_map[g];if(keys){ctx.log("info","gesture "+g+" -> "+keys);ctx.input.sendKeys(keys);}}
else {ctx.log("debug","gesture: no match");}}

// ── $P Recognizer ──────────────────────────────────────────
var N=8,THRESHOLD=0.25;
var T_LINE=normalize([{x:0,y:0},{x:100,y:0}]);
// Short diagonal templates for better cardinal direction discrimination
var T_D=normalize([{x:0,y:0},{x:0,y:100}]); // pure down
var T_U=normalize([{x:0,y:0},{x:0,y:-100}]); // pure up
var T_L_DN_R=normalize([{x:0,y:0},{x:0,y:100},{x:100,y:100}]);
var T_L_DN_L=normalize([{x:0,y:0},{x:0,y:100},{x:-100,y:100}]);
var T_L_UP_R=normalize([{x:0,y:0},{x:0,y:-100},{x:100,y:-100}]);
var T_L_UP_L=normalize([{x:0,y:0},{x:0,y:-100},{x:-100,y:-100}]);
var T_LR_DN_R=normalize([{x:0,y:0},{x:100,y:0},{x:100,y:100}]);
var T_LR_DN_L=normalize([{x:0,y:0},{x:-100,y:0},{x:-100,y:100}]);
var T_LR_UP_R=normalize([{x:0,y:0},{x:100,y:0},{x:100,y:-100}]);
var T_LR_UP_L=normalize([{x:0,y:0},{x:-100,y:0},{x:-100,y:-100}]);
var T_TRIPLE=normalize([{x:0,y:0},{x:0,y:100},{x:100,y:100},{x:100,y:200}]);
var H_NAMES=["line","down","up","L-dn-r","L-dn-l","L-up-r","L-up-l","Lr-dn-r","Lr-dn-l","Lr-up-r","Lr-up-l","triple"];

function recognize(raw){if(raw.length<2)return null;var pts=normalize(raw);
var scores=[1-cloud(pts,T_LINE),1-cloud(pts,T_D),1-cloud(pts,T_U),1-cloud(pts,T_L_DN_R),1-cloud(pts,T_L_DN_L),1-cloud(pts,T_L_UP_R),1-cloud(pts,T_L_UP_L),1-cloud(pts,T_LR_DN_R),1-cloud(pts,T_LR_DN_L),1-cloud(pts,T_LR_UP_R),1-cloud(pts,T_LR_UP_L),1-cloud(pts,T_TRIPLE)];
var best_s=Math.max.apply(null,scores),idx=scores.indexOf(best_s);
ctx.log("debug","shape: "+H_NAMES[idx]+" s="+best_s.toFixed(3)+" line="+scores[0].toFixed(3));
if(best_s<THRESHOLD)return null;
var line_s=scores[0],dn_s=scores[1],up_s=scores[2];
// Bias towards cardinal directions: line/down/up must be clearly beaten by L-shapes
if(idx>=3&&best_s-line_s<0.08)idx=0; // L-shape barely beats line → treat as line
if(idx>=3&&best_s-dn_s<0.08&&dn_s>0.3)idx=1; // L-shape barely beats pure down → treat as down
if(idx>=3&&best_s-up_s<0.08&&up_s>0.3)idx=2; // L-shape barely beats pure up → treat as up
var dx=raw[raw.length-1].x-raw[0].x,dy=raw[raw.length-1].y-raw[0].y,adx=Math.abs(dx),ady=Math.abs(dy);
if(idx===0){var minX=raw[0].x;for(var i=1;i<raw.length;i++)if(raw[i].x<minX)minX=raw[i].x;
if(minX<raw[0].x-20&&minX<raw[raw.length-1].x-20)return"LR";return adx>ady?(dx>0?"R":"L"):(dy>0?"D":"U");}
if(idx===1)return"D";if(idx===2)return"U";if(idx===3)return dx>0?"DR":"DL";if(idx===4)return dx>0?"DR":"DL";
if(idx===5)return dx>0?"UR":"UL";if(idx===6)return dx>0?"UR":"UL";
if(idx===7)return dy>0?"RD":"RU";if(idx===8)return dy>0?"LD":"LU";if(idx===9)return dy>0?"RD":"RU";if(idx===10)return dy>0?"LD":"LU";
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
