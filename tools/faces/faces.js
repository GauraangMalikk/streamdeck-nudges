// The reminder pictures, drawn pixel by pixel on a canvas. Part of streamdeck-nudges (MIT license).
// 0-12 reminders, 13-16 special pictures (Music, Done!, 10 min, Next), 17-21 more reminders.
const names=['Water','Stand up','Stretch','Walk','Breakfast','Lunch','Snack','Dinner','Wrap up','Relax','Brush','Screens off','Sleep','Music','Done!','10 min','Next','Look far','Daylight','Breathe','Text someone','Call soon'];
const special=id=>id>=13&&id<=16;
const ready=Promise.resolve();
// opt: word (label instead of the name), blank (no label: it is written on later, like the Walk's weather),
//    deco: sparkle | rug | bottle | snow | hat (2026-12-18: a few looks per reminder, so the key doesn't fade into the background)
function paint(c,i,t,stage=0,hold=0,source=8,opt={}){
const g=c.getContext('2d'), happy=i===14, snooze=i===15, id=happy?source:snooze?8:i;
if(special(id))stage=0;
let fx=36,fy=30;
const W='#fff6d8',L='#ffffff',K='#1f142b',P='#ff7d91',R='#ff425a',D='#ac203e',Y='#ffd451',O='#ff973a',B='#5bdcff',M='#6affc8',G='#28ab83',V='#bba1ff',U='#6d51c4',N='#080b15';
const tint=[B,M,V,Y,Y,'#ffbc64','#ff869a','#ffad5d','#ff98a2',M,B,V,V,M,M,V,M,B,Y,B,M,O][i];
const z=t%5,quiet=z<1.2?Math.sin(Math.PI*z/1.2)**2:0,blink=z>2.5&&z<2.74,move=Math.round(quiet*2),angry=stage===3&&!happy&&!snooze;
const round=Math.round;
g.setTransform(2,0,0,2,0,0);
function r(x,y,w,h,color){g.fillStyle=color;g.fillRect(round(x),round(y),round(w),round(h))}
function line(x,y,u,v,w,col){let n=Math.max(Math.abs(x-u),Math.abs(y-v),1);for(let j=0;j<=n;j++)r(x+(u-x)*j/n,y+(v-y)*j/n,w,w,col)}
function o(x,y,w,h,col){for(let j=-h;j<=h;j++){let a=round(w*Math.sqrt(1-j*j/((h+.22)**2)));r(x-a,y+j,2*a+1,1,col)}}
function box(x,y,w,h,col){r(x+2,y,w-4,h,col);r(x,y+2,w,h-4,col);r(x+1,y+1,w-2,h-2,col)}
function star(x,y,col){r(x-2,y,5,1,col);r(x,y-2,1,5,col);r(x,y,1,1,L)}
function heart(x,y){r(x-3,y,3,2,R);r(x+1,y,3,2,R);r(x-4,y+1,9,3,R);r(x-3,y+4,7,1,R);r(x-2,y+5,5,1,R);r(x-1,y+6,3,1,R);r(x,y+7,1,1,R);r(x-2,y+1,1,1,L)}
function steam(x,y){for(let j=0;j<7;j++)r(x+round(Math.sin(j*.84+t*1.4)),y-j-move,2,1,'#c1c8f4')}
function face(x,y,s=7){
 fx=x;fy=y;
 const closed=snooze||blink||(id===12&&stage===0&&!happy);
 for(let a of [-1,1]){
 let p=x+s*a;
 r(p+(a===1?0:-4),y+4,5,2,angry?'#ff465b':P);
 if(happy){line(p-3,y+2,p-1,y,2,K);line(p,y,p+2,y+2,2,K)}
 else if(closed) {r(p-2,y+2,5,2,K)}
 else if(stage===2){r(p-3,y,7,2,K);r(p-1,y+2,3,2,K)}
 else {box(p-2,y-2,5,6,K);r(p-1,y-1,2,2,L);if(stage===1)line(p-3,y-4+a,p+1,y-4-a,1,K);if(angry)line(p-4,y-4+2*a,p+2,y-4-2*a,2,K)}
 }
 if(happy){box(x-3,y+3,7,5,K);r(x-2,y+6,5,2,P)}
 else if(snooze){o(x,y+5,2,2,K)}
 else if(stage===0){r(x-2,y+4,5,2,K);r(x-3,y+3,2,2,K);r(x+2,y+3,2,2,K)}
 else if(stage===1){o(x,y+4,1,2,K)}
 else if(stage===2)r(x-2,y+4,5,2,K)
 else {r(x-2,y+3,5,2,K);r(x-3,y+5,2,1,K);r(x+2,y+5,2,1,K)}
}
r(0,0,72,72,N);
o(36,52,18,2,opt.deco==='rug'?tint:'#191c2c');
const bob=happy?round(2*Math.sin(Math.min(t,1)*Math.PI)):0;
g.save();g.translate(0,-bob);
switch(id){
case 0:
 if(opt.deco==='bottle'){box(24,8,24,7,'#2b6f9e');box(25,7,22,6,B);box(20,15,32,36,'#3f9fd6');box(21,14,30,35,'#8fe3ff');r(21,30,30,19,'#3fb6ee');r(24,17,2,26,L);r(21,27,30,2,W);face(36,36);break}
 for(let j=0;j<40;j++){let x=14+round(j*.13);r(x,10+j,73-2*x,1,'#c3edff');r(x+2,10+j,69-2*x,1,j<9?'#295279':'#188ed3');if(j>=9)r(x+4,10+j,64-2*x,1,j<32?'#50cef2':'#39b8ef')}
 o(36,49,17,3,'#acdcff');o(36,47,15,2,'#219bde');o(36,11,22,5,'#e9fbff');o(36,11,19,3,'#35678a');o(36,20,19,3,'#87f6ff');
 line(19,16,21,33,2,L);r(22,36,2,3,L);
 for(let n=0;n<3;n++){let b=(t*.32+n*.35)%1;let xx=[26,45,36][n];if(b<.72)r(xx,45-b*6,2,2,'#b3f7ff')}
 face(36,31);break;
case 1:
 for(let x of [13,40]){r(x,36,5,16,'#b56029');r(x,38,2,13,Y)}
 box(10,9,35,25,'#bd552b');box(11,8,33,23,'#ffb953');r(14,10,26,2,'#ffdb82');r(15,31,5,5,O);r(35,31,5,5,O);
 box(9,34,40,8,'#00846d');box(9,33,40,6,M);r(12,34,32,1,W);face(27,20,6);
 r(56,22-move,4,21,M);for(let j=0;j<8;j++)r(57-j,16+j-move,2+2*j,2,M);break;
case 2:
 for(let s of [-1,1]){let x=36+s*(22+move);r(x-5,28,11,5,'#e4d8fc');box(x-4,18,9,25,U);box(x-3,17,7,23,V);r(x-2,19,2,15,W);box(x+5*s-2,22,5,16,U)}
 box(20,20,33,22,U);box(20,18,33,21,V);r(23,20,26,2,'#ecdcff');face(36,28);
 for(let s of [-1,1]){line(34+6*s,10,34+11*s,10,2,Y);line(34+12*s,7,34+15*s,10,2,Y);line(34+12*s,13,34+15*s,10,2,Y)}break;
case 3:
 g.translate(0,-move);box(8,30,56,18,'#178e82');box(9,13,34,28,M);box(12,11,15,7,G);r(12,11,14,4,N);line(38,17,55,31,7,M);box(38,30,25,12,M);box(8,40,57,10,'#adc3db');box(8,39,57,8,W);r(12,46,45,2,'#738aa0');
 for(let n=0;n<3;n++)line(38+4*n,23+3*n,42+4*n,19+3*n,2,W);
 r(11,34,4,4,'#008c83');r(16,34,4,4,'#008c83');face(27,25,6);break;
case 4:
 line(46,34,61,47,6,'#7786a8');line(49,36,62,48,3,'#afbdd6');o(31,29,23,22,'#62728f');o(31,28,21,20,'#25344c');
 o(30,28,18,16,W);o(37,24,12,11,W);o(30,29,13,12,O);o(30,27,13,11,Y);r(24,19,6,2,'#fff49f');face(30,27,6);steam(54,23);break;
case 5:
 box(12,39,49,10,'#ba5628');box(12,38,49,8,'#ffbe5d');box(11,34,51,6,R);
 for(let j=0;j<6;j++)o(16+j*8,35,5,3,'#88dc48');
 box(13,29,47,6,Y);line(43,33,47,37,3,Y);line(47,37,51,33,3,Y);
 o(36,24,24,14,'#ee802a');box(11,22,51,10,'#e8812d');o(36,23,23,14,'#ffc358');r(13,22,47,7,'#ffc358');
 for(let x of [25,36,44])r(x,12+Math.abs(x-36)/4,3,1,W);face(36,21);break;
case 6:
 line(35,20,32,7,3,'#ad6e35');o(43,10-move,7,4,'#5ddf7d');r(41,9-move,6,1,'#b7f987');
 for(let x of [28,44]){o(x,34,13,17,D);o(x,31,13,16,R)}r(26,21,21,26,R);r(19,24,3,7,'#ffb390');r(22,21,5,3,'#ffd5aa');face(36,31);break;
case 7:
 steam(27,16);steam(38,13);steam(48,17);
 line(48,23,59,12,3,'#eead5e');line(52,23,63,14,2,Y);
 o(36,25,25,8,W);o(36,25,22,6,O);for(let j=0;j<4;j++){r(18+10*j,24+j%2,6,3,Y);r(23+9*j,22+j%3,3,2,G)}
 box(25,46,23,6,'#bb473b');for(let j=0;j<20;j++){let d=round(24*Math.sqrt(1-(j/22)**2));r(36-d,29+j,d*2,1,j>15?'#e04939':'#ff8160')}
 r(11,27,50,3,W);face(36,36);break;
case 8:
 for(let s of [-1,1]){line(35+10*s,43,35+15*s,50,4,'#90a5c6');let x=36+15*s,y=15-(angry?move:0);line(x,y,34+10*s,20,3,W);o(x,y,8,7,D);o(x,y-1,8,6,R);r(x-4,y-5,6,2,'#ff9b81')}
 r(34,6,5,7,'#a6b1ce');r(31,4,11,4,W);
 o(36,31,21,21,D);o(36,30,21,20,R);o(36,30,17,17,K);o(36,30,16,16,angry?'#ffd6a7':W);
 for(let n=0;n<12;n++){let d=n*Math.PI/6;r(35+14*Math.cos(d),29+14*Math.sin(d),2,2,'#bd855c')}
 line(35,24,31,20,2,K);line(35,24,40+move,18+move,2,'#e14b3f');r(34,23,4,3,O);face(36,32);
 break;
case 9:
 steam(29,14);steam(39,15);
 o(52,30,11,11,'#54c3aa');o(52,30,7,7,N);o(32,49,26,3,'#89ded0');box(12,18,40,29,G);box(12,18,39,26,M);o(31,19,20,4,W);o(31,19,17,3,'#8f532d');r(15,24,2,12,L);face(32,31);break;
case 10:
 box(14,17,28,27,'#438ac6');box(14,15,28,27,B);box(16,9,24,9,W);
 for(let j=0;j<5;j++)r(17+5*j,10,2,5,'#a6ddfc');
 box(21,40,14,13,'#218ed2');r(24,43,8,9,M);face(28,28,6);
 for(let j=0;j<3;j++){let x=48+j*5,y=34-8*j-move;o(x,y,4,4,B);o(x,y,3,3,N);r(x-2,y-2,2,2,W)}break;
case 11:
 box(11,9,51,34,'#7184a7');box(12,9,49,31,V);box(15,12,43,25,'#4a4a9c');box(17,14,39,21,'#a796ff');r(32,43,9,6,'#9baad0');r(23,48,27,3,'#cfdfff');face(36,23);r(53,38,4,2,M);break;
case 12:
 o(34,29,22,22,'#ffae31');o(34,27,22,21,'#ffdd73');o(49,16,14,14,N);face(29,33,6);star(48,15-move,W);star(58,28,Y);break;
case 17: // binoculars: look at something far away
 for(let x of [21,51]){box(x-11,17,22,30,'#2a5f8f');box(x-10,16,20,28,B);o(x,16,9,4,'#1d4466');o(x,15,7,3,'#c9f6ff');r(x-6,21,2,15,L)}
 box(28,22,16,14,'#2a5f8f');box(28,21,16,12,B);face(36,33);
 for(let j=0;j<3;j++)r(61+2*j+move,5+3*j,4,1,W);break;
case 18: // the sun
 for(let n=0;n<8;n++){let d=n*Math.PI/4;line(36+17*Math.cos(d),28+17*Math.sin(d),36+(22+move)*Math.cos(d),28+(22+move)*Math.sin(d),3,O)}
 o(36,28,15,15,'#ff9f2e');o(36,27,14,14,Y);r(28,18,6,2,'#fff2a6');face(36,30);break;
case 19: // a cloud breathing out
 for(const [x,y,w,h] of [[24,35,11,9],[37,27,13,12],[50,34,11,9]])o(x,y,w,h,'#8db8e3');r(15,35,44,11,'#8db8e3');
 for(const [x,y,w,h] of [[24,34,10,8],[37,26,12,11],[50,33,10,8]])o(x,y,w,h,L);r(16,34,42,10,L);
 face(37,35);for(let j=0;j<3;j++)line(55+move,10+5*j,64+move,10+5*j,1,B);break;
case 20: // a phone with a message
 box(13,9,30,44,'#2d3550');box(14,9,28,42,'#4d5a86');box(16,13,24,32,M);r(24,10,8,2,'#2d3550');face(28,29,6);
 box(41,7,26,15,W);r(45,22,4,3,W);r(44,25,2,1,W);for(let j=0;j<3;j++)r(46+7*j,13-(j===move?1:0),3,3,'#4d5a86');break;
case 21: // the calendar: a call soon
 for(let x of [22,48])box(x-2,5,5,9,'#7a849f');
 box(11,12,48,38,'#b9c3dd');box(11,11,48,36,W);box(11,11,48,10,R);r(11,19,48,2,D);face(35,33);
 o(62,40-move,6,6,O);o(62,39-move,5,5,Y);r(56,44-move,13,3,Y);r(61,48-move,3,2,O);break;
default:
 o(36,29,22,22,U);o(36,29,17,17,N);box(16,21,41,27,V);for(let x of [10,53]){box(x,22,10,21,U);box(x,24,8,17,'#edb5ff')}
 face(36,33);for(let j=0;j<5;j++)r(26+j*5,21-Math.round(Math.sin(t*3+j)*2),3,5,M)
}

if(opt.deco==='sparkle'){star(9,42-move,Y);star(63,48,M);star(66,24+move,W)}
if(opt.deco==='snow'){for(const [x,y] of [[8,22],[19,5],[52,6],[66,20],[12,36],[63,40],[44,3]]){r(x-1,y+move,3,1,'#e8f4ff');r(x,y-1+move,1,3,'#e8f4ff')}if(id===3){o(26,13,16,2,'#f4fbff');o(55,30,7,1,'#f4fbff')}}
if(opt.deco==='hat'){const x=fx,y=fy-7;for(let j=0;j<11;j++){r(x-9+j,y-j,19-2*j+Math.round(j/3),1,j<2?W:R)}line(x+1,y-10,x+8,y-15,3,R);o(x+9,y-16,2,2,W);r(x-10,y-1,21,3,W)}
g.restore();
if(happy){heart(6,8-bob);star(61,33,M)}
else if(snooze){for(let [x,y] of [[6,27],[3,16]]){r(x,y,6,1,V);line(x+5,y,x,y+5,1,V);r(x,y+5,6,1,V)}}
else if(angry&&!special(id)){let x=2,y=7-move;for(let a of [-1,1])for(let b of [-1,1]){r(x+3+3*a,y+4+2*b,3,2,R);r(x+4+2*a,y+3+4*b,2,3,R)}}
else if(stage===2&&!special(id)){for(let j=0;j<3;j++)r(3+3*j,8,2,2,V)}
for(let j=0;j<6;j++)r(60,3+j,5-Math.abs(2.5-j)*1.55,1,'#e8eaf7');r(66,3,2,6,'#e8eaf7');
g.setTransform(1,0,0,1,0,0);g.fillStyle=tint;g.textAlign='center';g.font='bold 23px Arial,sans-serif';if(!opt.blank)g.fillText(opt.word||names[i],72,131,126);
if(hold>0){r(12,136,120,4,'#323144');r(12,136,120*hold,4,M)}
}
