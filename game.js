"use strict";
// Impossible Bosses v2 — 四大女王. 開啟 index.html 即可遊玩（無模組、無 fetch）。
const cv=document.getElementById('c'),ctx=cv.getContext('2d');
let W=0,H=0;function resize(){W=cv.width=innerWidth;H=cv.height=innerHeight;}addEventListener('resize',resize);resize();
const rnd=(a,b)=>a+Math.random()*(b-a),clamp=(v,a,b)=>v<a?a:v>b?b:v,dist=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y),pick=a=>a[Math.floor(Math.random()*a.length)];
const $=id=>document.getElementById(id);
let rangeEnabled=true;try{rangeEnabled=localStorage.getItem('ib2_ranges')!=='off';}catch(_){}
function syncRangeToggle(){
 for(const [id,label] of [['rangeToggleLobby','攻擊/施法範圍'],['rangeToggleBattle','範圍圈']]){
  const button=$(id);if(button)button.textContent=`🎯 ${label}：${rangeEnabled?'開':'關'}`;
 }
 if(window.IBBattle3D&&window.IBBattle3D.setRangesEnabled)window.IBBattle3D.setRangesEnabled(rangeEnabled);
}
for(const id of ['rangeToggleLobby','rangeToggleBattle']){
 const button=$(id);if(button)button.addEventListener('click',()=>{rangeEnabled=!rangeEnabled;try{localStorage.setItem('ib2_ranges',rangeEnabled?'on':'off');}catch(_){}syncRangeToggle();});
}
syncRangeToggle();
const CLASSES={
warrior:{name:'戰士',color:'#c79c6e',hp:5200,mana:100,armor:0.35,speed:150,range:70,desc:'坦克。高血量、高護甲。以怒氣施放技能，產生大量仇恨。',
 skills:[{k:'Q',n:'英勇打擊',cd:1.5,cost:0,range:80,d:'近戰重擊，產生大量仇恨並獲得怒氣'},{k:'W',n:'盾牆',cd:20,cost:30,d:'4 秒內受到傷害降低 60%'},{k:'E',n:'衝鋒',cd:12,cost:10,range:420,d:'衝向目標，暈眩並打斷 Boss 施法'},{k:'R',n:'破釜沉舟',cd:45,cost:20,d:'10 秒內最大生命提高 30% 並回復生命'}]},
fire:{name:'火法',color:'#ff7a2a',hp:2600,mana:1000,armor:0.05,speed:150,range:520,desc:'遠程爆發。火球術需施法 1 秒，移動會中斷。',
 skills:[{k:'Q',n:'火球術',cd:0,cost:40,range:560,cast:1,d:'施法 1 秒，造成高額單體傷害'},{k:'W',n:'炎爆術',cd:14,cost:120,range:560,d:'瞬發高額傷害'},{k:'E',n:'龍息術',cd:12,cost:60,range:200,d:'前方錐形火焰，打斷 Boss 施法'},{k:'R',n:'燃燒',cd:50,cost:0,d:'10 秒：區域內法力回復 +200%、移速 +100%'}]},
frost:{name:'冰法',color:'#69ccf0',hp:2700,mana:1000,armor:0.08,speed:150,range:520,desc:'控制與爆發。緩速 Boss、衝刺突進、給隊友護甲。',
 skills:[{k:'Q',n:'寒冰術',cd:0.8,cost:35,range:560,d:'寒冰箭造成傷害並緩速 Boss'},{k:'W',n:'冰霜衝擊',cd:10,cost:80,range:420,d:'衝入目標造成傷害'},{k:'E',n:'冰霜爆擊',cd:8,cost:90,d:'自身周圍範圍傷害並打斷'},{k:'R',n:'冰冷護甲',cd:20,cost:100,d:'給友方目標（或自己）30% 減傷 12 秒'}]},
priest:{name:'牧師',color:'#ffffff',hp:2500,mana:1200,armor:0.05,speed:150,range:520,desc:'治療者。召喚 AI 坦克與輸出隊友，左鍵點擊隊友選取治療目標。',
 skills:[{k:'Q',n:'快速治療',cd:0.8,cost:60,range:600,d:'立即治療友方目標'},{k:'W',n:'真言術：回春',cd:3,cost:70,range:600,d:'持續治療 12 秒'},{k:'E',n:'驅散魔法',cd:6,cost:50,range:600,d:'驅散隊友的減益；目標為 Boss 時打斷施法'},{k:'R',n:'神聖讚美詩',cd:60,cost:200,d:'引導 5 秒，大範圍治療並復活陣亡隊友'}]},
druid:{name:'德魯伊',color:'#ff8a0a',hp:3000,mana:1100,armor:0.12,speed:155,range:520,desc:'多面手。DOT 輸出、持續治療、熊形態打斷、寧靜群療。',
 skills:[{k:'Q',n:'月火術',cd:1,cost:45,range:560,d:'造成傷害並附加 12 秒持續傷害'},{k:'W',n:'回春術',cd:2,cost:60,range:600,d:'對友方（或自己）持續治療 12 秒'},{k:'E',n:'熊形態咆哮',cd:15,cost:50,d:'變為熊形態 6 秒（+生命/護甲）並打斷 Boss'},{k:'R',n:'寧靜',cd:45,cost:150,d:'引導 6 秒，大範圍治療並造成少量傷害'}]}
};
const SPACE={k:'空白',n:'神聖庇護',cd:30,cost:0,d:'5 秒內完全無敵'};
// 估計各職業單體持續輸出，用來調整 Boss 血量，讓每場約 2–4 分鐘
const CLASS_DPS={warrior:360,fire:1100,frost:800,priest:420,druid:330};
// 戰鬥中自身生命回復（每秒最大生命 %）— 讓沒有治療的職業也能打完長戰鬥
const REGEN={warrior:.011,fire:.016,frost:.016,priest:.004,druid:.005};
const BOSSES=[
 {id:'fire',name:'火焰女王',title:'熾焰王座',color:'#ff5a1f',dur:150,rageRate:1.35,desc:'【末日流星雨】滿怒時隕石如雨，看紅圈閃避。<br>【熾熱烙印】被標記者 3 秒後腳下留下永久火圈，請走到邊緣放置。'},
 {id:'ice',name:'冰雪女王',title:'永凍之殿',color:'#7fd8ff',dur:160,rageRate:1.3,desc:'【絕對零度】召喚冰柱，詠唱結束前躲到冰柱後方擋住視線。<br>【寒冰刺骨】攻擊疊加寒冷，5 層冰凍 3 秒（牧師 E 可驅散）。'},
 {id:'vamp',name:'女吸血鬼',title:'血月古堡',color:'#c0204a',dur:165,rageRate:1.25,desc:'【血色盛宴】化為蝙蝠群吸血，黃色長詠唱，必須打斷！<br>【鮮血寶珠】邊緣出現的血珠會飄向 Boss，踩破或擊破它們。'},
 {id:'dragon',name:'龍女',title:'龍脊火山',color:'#e8b030',dur:175,rageRate:1.3,desc:'【滅世龍息】飛上天空，半邊場地化為焦土，快跑到另一側！<br>【龍威擊飛】每 15 秒震退近戰並召喚 2 隻小龍人，優先擊殺。'}
];
// ---------- progress ----------
function getProg(){return window.IBAuth&&window.IBAuth.authenticated?window.IBAuth.getProgress():+(localStorage.getItem('ib2_progress')||0);}
function setProg(v){const next=Math.max(getProg(),Number(v)||0);if(window.IBAuth){window.IBAuth.saveProgress(next).then(()=>{if(window.renderGameLobby)window.renderGameLobby();}).catch(e=>console.error('進度同步失敗：',e));}else{try{localStorage.setItem('ib2_progress',String(next));}catch(e){}}}
function bestTimesKey(){const u=window.IBAuth&&window.IBAuth.user;return'ib2_best_times_'+(u&&u.id||'guest');}
function getBestTimes(){try{return JSON.parse(localStorage.getItem(bestTimesKey())||'{}')||{};}catch(_){return{};}}
function recordBestTime(index,seconds){if(!Number.isInteger(index)||!Number.isFinite(seconds)||seconds<=0)return;const best=getBestTimes(),previous=Number(best[index]);if(!previous||seconds<previous){best[index]=seconds;try{localStorage.setItem(bestTimesKey(),JSON.stringify(best));}catch(e){console.warn('無法儲存最佳通關時間：',e);}if(window.renderGameLobby)window.renderGameLobby();}}
// ---------- state ----------
let G=null,mouse={x:0,y:0},shake=0,selCls=null,lastBoss=0;
const parts=[],MAXP=1100,floats=[],projs=[],rings=[],beams=[],slashes=[];
function sound(name){if(window.IBSound)window.IBSound.play(name);}
function part(x,y,vx,vy,life,col,size,grav){if(parts.length>=MAXP)parts.shift();parts.push({x,y,vx,vy,life,ml:life,col,size,grav:grav||0});}
function burst(x,y,col,n,sp,size){for(let i=0;i<n;i++){const a=rnd(0,6.28),s=rnd(sp*.3,sp);part(x,y,Math.cos(a)*s,Math.sin(a)*s,rnd(.3,.8),col,size||rnd(2,4));}}
function floatTxt(x,y,txt,col,big){if(floats.length>90)floats.shift();floats.push({x:x+rnd(-15,15),y,txt:String(txt),col,big,t:0});}
function unit(o){return Object.assign({buffs:[],hp:o.maxhp,flash:0,dead:false,vx:0,vy:0,face:0,swing:0,tx:null,ty:null},o);}
function hasBuff(u,id){return u.buffs.find(b=>b.id===id);}
function addBuff(u,b){const e=hasBuff(u,b.id);if(e){Object.assign(e,b);e.t=b.dur;return e;}b.t=b.dur;b.acc=0;u.buffs.push(b);return b;}
function maxHp(u){let m=u.baseHp;if(hasBuff(u,'last'))m*=1.3;if(hasBuff(u,'bear'))m*=1.4;return m;}
function arena(){return{x0:24,y0:64,x1:W-24,y1:H-150};}
function bossHome(){const a=arena();return{x:W/2,y:(a.y0+a.y1)/2-20};}
const alive=()=>G.units.filter(u=>u.team===0&&!u.dead);
const enemies=()=>G.units.filter(u=>u.team===1&&!u.dead);
function startGame(key,bi){
 const C=CLASSES[key],B=BOSSES[bi],h=bossHome();lastBoss=bi;
 const p=unit({name:'你',cls:key,color:C.color,maxhp:C.hp,baseHp:C.hp,mana:key==='warrior'?20:C.mana,maxMana:C.mana,armor:C.armor,speed:C.speed,r:16,team:0,player:true,x:W/2,y:h.y+230,cds:[0,0,0,0,0],cast:null,auto:0,range:C.range});
 const hp=Math.round(CLASS_DPS[key]*B.dur/1000)*1000;
 const boss=unit({name:B.name,B,maxhp:hp,baseHp:hp,armor:0,r:46,team:1,boss:true,x:h.x,y:h.y,cast:null,swingT:3,stun:0,rage:0,threatTable:new Map(),
  nY:rnd(9,12),nR:rnd(6,9),nM:B.id==='dragon'?15:B.id==='vamp'?8:B.id==='fire'?10:99,ult:null,untarget:false,fly:0});
 G={cls:key,bi,B,C,p,boss,units:[p,boss],allies:[],target:boss,marker:null,dmgLog:[],healLog:[],time:0,over:null,zones:[],pillars:[],msg:null,deco:makeDeco(B.id),fightT:0};
 if(window.IBSound){window.IBSound.setScene('boss',B.id);window.IBSound.voice('intro',B.id);}
 document.body.classList.add('in-battle');
 if(key==='priest'){
  const t=unit({name:'AI 坦克',cls:'warrior',color:'#c79c6e',maxhp:6500,baseHp:6500,armor:.4,speed:150,r:17,team:0,ai:'tank',x:W/2-60,y:h.y+150,range:80,auto:0});
  const d=unit({name:'AI 輸出',cls:'frost',color:'#69ccf0',maxhp:2800,baseHp:2800,armor:.05,speed:150,r:15,team:0,ai:'dps',x:W/2+160,y:h.y+200,range:430,auto:0});
  G.allies=[t,d];G.units.push(t,d);G.target=p;boss.threatTable.set(t,400);
 }
 parts.length=floats.length=projs.length=rings.length=beams.length=slashes.length=0;
 for(const id of['menu','levels','end'])if($(id))$(id).classList.add('hidden');
 $('bQuit').style.display='block';$('rangeToggleBattle').style.display='block';
}
function tutorialSetStep(step,message){
 const t=G.tutorial,b=G.boss;
 t.step=step;t.message=message||'';
 b.cast=null;
 if(step===3)cast('tutorial-yellow','蓄力重擊',8,true);
 if(step===4)cast('tutorial-red','毀滅重擊',4.2,false);
}
function startTutorial(key){
 const cls=CLASSES[key]?key:'warrior',C=CLASSES[cls],A=arena();
 const spot={x:clamp(W*.56,A.x0+80,A.x1-80),y:clamp(H*.62,A.y0+80,A.y1-45)};
 const h={x:spot.x,y:spot.y-70};
 const p=unit({name:'你',cls,color:C.color,maxhp:C.hp,baseHp:C.hp,mana:cls==='warrior'?100:C.mana,maxMana:C.mana,armor:C.armor,speed:C.speed,r:16,team:0,player:true,x:W/2,y:clamp(H*.75,A.y0+50,A.y1-30),cds:[0,0,0,0,0],cast:null,auto:0,range:C.range});
 const B={id:'training',name:'教學木樁教官',color:'#c69b58',desc:'訓練專用木樁'};
 const boss=unit({name:B.name,B,maxhp:10000000,baseHp:10000000,hp:10000000,armor:0,r:35,team:1,boss:true,dummy:true,x:h.x,y:h.y,cast:null,swingT:999,stun:0,rage:0,threatTable:new Map(),nY:99,nR:99,nM:99,untarget:false,fly:0});
 G={cls:p.cls,bi:-1,B,C,p,boss,units:[p,boss],allies:[],target:null,marker:null,dmgLog:[],healLog:[],time:0,over:null,zones:[],pillars:[],msg:null,deco:makeDeco('training'),fightT:0,
  tutorial:{step:1,spot,message:'使用滑鼠右鍵，移動到場地上的綠色光圈。',moveCommand:false,complete:false}};
 if(window.IBSound)window.IBSound.setScene('boss','fire');
 document.body.classList.add('in-battle');
 parts.length=floats.length=projs.length=rings.length=beams.length=slashes.length=0;
 for(const id of['menu','levels','end'])if($(id))$(id).classList.add('hidden');
 $('bQuit').textContent='離開教學（返回大廳）';$('bQuit').style.display='block';$('rangeToggleBattle').style.display='block';
 $('bQuit').onclick=leaveTutorial;
}
function leaveTutorial(){
 if(!G||!G.tutorial)return;
 G=null;document.body.classList.remove('in-battle');$('bQuit').style.display='none';$('rangeToggleBattle').style.display='none';$('bQuit').textContent='返回遊戲大廳';
 $('bQuit').onclick=showLevels;
 $('end').classList.add('hidden');$('menu').classList.remove('hidden');
 if(window.IBSound)window.IBSound.setScene('lobby');
 if(window.renderGameLobby)window.renderGameLobby();
}
function completeTutorial(){
 const t=G.tutorial;t.complete=true;t.step=5;t.message='完成實戰訓練！';
 const run=t;
 setTimeout(()=>{if(G&&G.tutorial===run)leaveTutorial();},2000);
}
function updateTutorial(dt){
 const t=G.tutorial,p=G.p,b=G.boss;
 if(t.complete)return;
 if(t.step===1&&t.moveCommand&&p.tx===null&&dist(p,t.spot)<58){
  tutorialSetStep(2,'左鍵點擊教學木樁教官鎖定目標，再按 Q 施放職業技能。');
 }
 if(t.step===3&&b.cast){
  b.cast.t+=dt;
  if(b.cast.t>=b.cast.dur){b.cast.t=0;flashMsg('沒有成功打斷，教官重新施法，再按 E 試一次。');}
 }
 if(t.step===4&&b.cast){
  b.cast.t+=dt;
  if(b.cast.t>=b.cast.dur){
   if(hasBuff(p,'bubble'))completeTutorial();
   else{b.cast.t=0;flashMsg('未開啟神聖庇護，生命不會減少，請再按 Space 試一次。');}
  }
 }
}
function makeDeco(id){const a=arena(),d={cracks:[],flakes:[],spots:[]};
 const n=id==='fire'?16:id==='dragon'?12:id==='ice'?10:6;
 for(let i=0;i<n;i++){let x=rnd(a.x0,a.x1),y=rnd(a.y0,a.y1),ang=rnd(0,6.28);const pts=[{x,y}];for(let k=0;k<9;k++){ang+=rnd(-.8,.8);x+=Math.cos(ang)*rnd(25,60);y+=Math.sin(ang)*rnd(25,60);pts.push({x,y});}d.cracks.push({pts,ph:rnd(0,6)});}
 for(let i=0;i<70;i++)d.flakes.push({x:rnd(0,W),y:rnd(0,H),s:rnd(2,6),v:rnd(15,45),ph:rnd(0,6)});
 for(let i=0;i<8;i++)d.spots.push({x:rnd(a.x0,a.x1),y:rnd(a.y0,a.y1),r:rnd(40,110)});
 return d;}
function endGame(win){if(G.over)return;G.over=win?'win':'lose';
 if(win&&window.IBSound)window.IBSound.voice('death',G.B.id);
 if(win){setProg(G.bi+1);recordBestTime(G.bi,G.time);burst(G.boss.x,G.boss.y,G.B.color,120,420,5);shake=16;}
 setTimeout(()=>{if(!G)return;$('end').classList.remove('hidden');$('endT').textContent=win?'勝利！':'戰敗';$('endT').style.color=win?'#ffd54a':'#f44';
  if(window.IBSound)window.IBSound.setScene('lobby');
  const t=Math.floor(G.time);$('endS').textContent=`${G.B.name} · ${G.C.name} · 戰鬥時間 ${Math.floor(t/60)}:${String(t%60).padStart(2,'0')}`+(win?'':` · Boss 剩餘 ${(G.boss.hp/G.boss.maxhp*100).toFixed(1)}%`);
  const ni=G.bi+1;$('bNext').disabled=!(ni<BOSSES.length&&(ni<=getProg()||$('free').checked));},win?1400:900);}
function showLevels(){G=null;document.body.classList.remove('in-battle');$('bQuit').style.display='none';$('rangeToggleBattle').style.display='none';$('bQuit').textContent='返回遊戲大廳';$('end').classList.add('hidden');$('menu').classList.remove('hidden');if(window.IBSound)window.IBSound.setScene('lobby');if(window.renderGameLobby)window.renderGameLobby();}
$('bQuit').onclick=()=>G&&G.tutorial?leaveTutorial():showLevels();$('bLv').onclick=showLevels;
$('bRetry').onclick=()=>startGame(selCls,lastBoss);
$('bNext').onclick=()=>{if(lastBoss+1<BOSSES.length)startGame(selCls,lastBoss+1);};
// ---------- combat ----------
function addThreat(src,amt){const b=G.boss;if(!src||src.team!==0)return;b.threatTable.set(src,(b.threatTable.get(src)||0)+amt);}
function damage(src,tgt,amt,opt={}){
 if(!tgt||tgt.dead||G.over)return 0;
 if(tgt.team===1&&tgt.untarget){if(Math.random()<.3)floatTxt(tgt.x,tgt.y-tgt.r-20,'免疫','#bbb');return 0;}
 let crit=opt.nocrit?false:Math.random()<(opt.crit||0.15);if(crit)amt*=2;
 if(tgt.team===0){
  if(hasBuff(tgt,'bubble')){floatTxt(tgt.x,tgt.y-30,'免疫','#ffd700');return 0;}
  let m=1-tgt.armor;if(hasBuff(tgt,'wall'))m*=.4;if(hasBuff(tgt,'icearmor'))m*=.7;if(hasBuff(tgt,'bear'))m*=.7;if(!opt.pure)amt*=m;
 }
 amt=Math.round(amt*(opt.exact?1:rnd(.92,1.08)));tgt.hp-=amt;tgt.flash=.12;
 if(tgt.team===1&&amt>0){for(let i=0;i<5;i++)part(tgt.x+rnd(-tgt.r,tgt.r),tgt.y+rnd(-tgt.r,tgt.r),rnd(-100,100),rnd(-100,70),.28,opt.col||'#fff',rnd(2,4));}
 floatTxt(tgt.x,tgt.y-tgt.r-8,(crit?amt+'!':amt),tgt.team===0?'#ff4040':(opt.col||'#ffe066'),crit||amt>=1500);
 if(src&&src.team===0&&tgt.team===1){if(tgt.boss){addThreat(src,amt*(opt.threat||1));tgt.rage=Math.min(100,tgt.rage+amt*.0011*(tgt.ult?0:1));}
  else if(tgt.add){tgt.aggro=tgt.aggro||new Map();tgt.aggro.set(src,(tgt.aggro.get(src)||0)+amt*(opt.threat||1));}
  G.dmgLog.push({t:G.time,a:amt,src:src===G.p?0:1});if(amt>900||crit&&amt>500)shake=Math.max(shake,crit?9:5);}
 if(tgt.team===0&&amt>400)shake=Math.max(shake,Math.min(14,amt/80));
 if(tgt.hp<=0){tgt.hp=0;
  if(tgt.boss){tgt.dead=true;tgt.cast=null;floatTxt(tgt.x,tgt.y-90,'擊敗！','#ffd54a',true);endGame(true);}
  else if(tgt.team===1){tgt.dead=true;burst(tgt.x,tgt.y,tgt.orb?'#f24':'#c84',tgt.orb?25:40,220);if(tgt.orb)floatTxt(tgt.x,tgt.y-20,'擊破！','#f88');}
  else{tgt.dead=true;tgt.buffs=[];tgt.cast=null;tgt.channel=null;burst(tgt.x,tgt.y,'#a00',40,200);G.boss.threatTable.delete(tgt);floatTxt(tgt.x,tgt.y-40,tgt.player?'你陣亡了':tgt.name+' 陣亡','#f66',true);}}
 return amt;
}
function heal(src,tgt,amt,opt={}){
 if(tgt.dead)return;let crit=Math.random()<.15;if(crit)amt*=1.8;amt=Math.round(amt*rnd(.92,1.08));
 const mh=maxHp(tgt),eff=Math.min(amt,mh-tgt.hp);tgt.hp=Math.min(mh,tgt.hp+amt);
 if(tgt.boss){floatTxt(tgt.x,tgt.y-tgt.r-10,'+'+amt,'#f3a',true);return;}
 if(!opt.quiet||crit)floatTxt(tgt.x,tgt.y-tgt.r-8,'+'+amt,'#5f5',crit);
 if(src===G.p)G.healLog.push({t:G.time,a:eff});
 addThreat(src,eff*.3);
 for(let i=0;i<6;i++)part(tgt.x+rnd(-12,12),tgt.y+rnd(-5,10),0,rnd(-60,-30),.7,'#7f7',3);
 if(src===G.p&&!opt.quiet)sound('holy');
}
// 打斷：只對 Boss 有效；untarget（蝙蝠群）仍可被打斷
function interrupt(src){const b=G.boss;
 if(b.cast&&b.cast.inter){const c=b.cast;b.cast=null;if(c.onBreak)c.onBreak();floatTxt(b.x,b.y-110,'打斷！','#ffef5a',true);
  ring(b.x,b.y,b.r+60,'#ffef5a');burst(b.x,b.y,'#fff',40,300);sound('interrupt');shake=10;G.flashI={t:.5,txt:'打斷！ '+c.name};b.nY=Math.max(b.nY,rnd(8,12));
  if(G.tutorial&&G.tutorial.step===3)tutorialSetStep(4,'教官要施放紅色不可打斷的大招！在讀條結束前按 Space 開啟 5 秒無敵。');
  return true;}
 if(b.cast&&!b.cast.inter)floatTxt(b.x,b.y-110,'無法打斷！','#f55');
 return false;}
function proj(src,tgt,o){projs.push(Object.assign({x:src.x,y:src.y,src,tgt,speed:600,col:'#f80',size:6,trail:[]},o));}
function slashAt(x,y,angle,type,color){slashes.push({x,y,angle,type,color,t:.22});}
function remoteAttackVisual(src,tgt){
 const cls=CLASSES[src.cls]?src.cls:'warrior';
 if(cls==='warrior'){slashAt(tgt.x,tgt.y,Math.atan2(tgt.y-src.y,tgt.x-src.x),'sword','#ffd36b');sound('slash');return;}
 const type=cls==='fire'?'fireball':cls==='frost'?'ice':'nature';
 proj(src,tgt,{col:src.color||CLASSES[cls].color,size:5,speed:700,dmg:0,type});
 if(type==='fireball')sound('fireball');else if(type==='ice')sound('ice');
}
// ---------- skills ----------
function friendTarget(){const t=G.target;return t&&t.team===0&&!t.dead?t:G.p;}
function enemyTarget(){const t=G.target;if(t&&t.team===1&&!t.dead)return t;return G.boss;}
function frozen(u){return !!hasBuff(u,'frozen');}
function useSkill(i){
 const p=G.p;if(p.dead||G.over)return;
 const s=i===4?SPACE:G.C.skills[i];
 G.rangeSkill=s;G.rangeSkillUntil=G.time+1.25;
 if(G.tutorial&&G.tutorial.step===2&&i===0&&G.target!==G.boss){flashMsg('先用滑鼠左鍵鎖定教學木樁教官。');return;}
 if(frozen(p)&&i!==4&&!(G.cls==='priest'&&i===2)){flashMsg('冰凍中！');return;}
 if(p.cds[i]>0){flashMsg('技能冷卻中');return;}
 if(p.mana<s.cost){flashMsg(G.cls==='warrior'?'怒氣不足':'法力不足');return;}
 if(p.channel&&i!==4){flashMsg('正在引導');return;}
 const b=enemyTarget(),B=G.boss;if(b&&b.team===1)p.face=Math.atan2(b.y-p.y,b.x-p.x);
 const need=(r,t)=>{t=t||b;if(dist(p,t)>r+t.r){flashMsg('距離太遠');return false;}return true;};
 const go=()=>{p.mana-=s.cost;p.cds[i]=s.cd;};
 if(i===4){go();addBuff(p,{id:'bubble',name:'神聖庇護',dur:5,icon:'bubble'});burst(p.x,p.y,'#ffd700',40,220);sound('shield');return;}
 const c=G.cls;
 if(c==='warrior'){
  if(i===0){if(!need(s.range))return;go();damage(p,b,320,{threat:5,col:'#fc6'});p.mana=Math.min(100,p.mana+15);burst(b.x,b.y,'#fc6',14,200);slashAt(b.x,b.y,Math.atan2(b.y-p.y,b.x-p.x),'sword','#ffd36b');sound('slash');p.swing=.25;}
  if(i===1){go();addBuff(p,{id:'wall',name:'盾牆',dur:4,icon:'wall'});burst(p.x,p.y,'#aaf',20,150);}
  if(i===2){if(!need(s.range))return;go();const a=Math.atan2(b.y-p.y,b.x-p.x),d=dist(p,b)-b.r-p.r-4;dash(p,p.x+Math.cos(a)*d,p.y+Math.sin(a)*d,'#c96');if(b===B){interrupt(p);if(!B.untarget)B.stun=1.5;addThreat(p,500);}else b.stun=1.5;damage(p,b,150,{threat:4});}
  if(i===3){go();addBuff(p,{id:'last',name:'破釜沉舟',dur:10,icon:'last'});heal(p,p,maxHp(p)*.3);}
 }
 if(c==='fire'){
  if(i===0){if(!need(s.range))return;p.cast={i,t:0,dur:1,name:'火球術',tgt:b,tutorialQ:!!(G.tutorial&&G.tutorial.step===2)};return;}
  if(i===1){if(!need(s.range))return;go();proj(p,b,{col:'#ff3000',size:12,speed:900,dmg:2200,crit:.3,big:true,type:'fireball'});sound('fireball');}
  if(i===2){if(!need(s.range))return;go();const a=Math.atan2(b.y-p.y,b.x-p.x);for(let k=0;k<60;k++){const aa=a+rnd(-.45,.45),sp=rnd(200,450);part(p.x,p.y,Math.cos(aa)*sp,Math.sin(aa)*sp,rnd(.3,.6),k%2?'#f60':'#ff0',rnd(3,6));}
   for(const e of enemies())if(dist(p,e)<s.range+e.r+40)damage(p,e,600,{col:'#f84'});if(dist(p,B)<s.range+B.r+40)interrupt(p);}
  if(i===3){go();G.zones.push({x:p.x,y:p.y,r:170,t:10,dur:10,kind:'burn'});addBuff(p,{id:'combust',name:'燃燒',dur:10,icon:'combust'});burst(p.x,p.y,'#f60',50,300);}
 }
 if(c==='frost'){
  if(i===0){if(!need(s.range))return;go();proj(p,b,{col:'#9df',size:7,speed:700,dmg:700,type:'ice',onHit:t=>addBuff(t,{id:'chill',name:'寒冰',dur:5,icon:'chill',debuff:true})});sound('ice');}
  if(i===1){if(!need(s.range))return;go();const a=Math.atan2(b.y-p.y,b.x-p.x),d=dist(p,b)-b.r-p.r-4;dash(p,p.x+Math.cos(a)*d,p.y+Math.sin(a)*d,'#9df');damage(p,b,1100,{col:'#9df'});burst(b.x,b.y,'#cff',30,250);}
  if(i===2){go();ring(p.x,p.y,200,'#aef');for(const e of enemies())if(dist(p,e)<200+e.r)damage(p,e,900,{col:'#9df'});if(dist(p,B)<200+B.r)interrupt(p);}
  if(i===3){go();const t=friendTarget();addBuff(t,{id:'icearmor',name:'冰冷護甲',dur:12,icon:'icearmor'});burst(t.x,t.y,'#cff',25,150);}
 }
 if(c==='priest'){
  const t=G.target&&G.target.team===0&&!G.target.dead?G.target:p;
  if(frozen(p)&&i!==2){flashMsg('冰凍中！');return;}
  if(i===0){if(dist(p,t)>s.range){flashMsg('距離太遠');return;}go();heal(p,t,900);beam(p,t,'#ffe');}
  if(i===1){if(dist(p,t)>s.range){flashMsg('距離太遠');return;}go();addBuff(t,{id:'renew',name:'回春',dur:12,icon:'renew',hot:110,src:p});}
  if(i===2){
   if(G.target&&G.target.team===1){if(!need(s.range,B))return;go();beam(p,B,'#adf');if(!interrupt(p)&&!B.cast)floatTxt(B.x,B.y-90,'無可打斷','#aaa');}
   else{if(dist(p,t)>s.range){flashMsg('距離太遠');return;}go();const n=t.buffs.length;t.buffs=t.buffs.filter(x=>!x.debuff);floatTxt(t.x,t.y-40,n>t.buffs.length?'驅散！':'無減益','#adf');burst(t.x,t.y,'#adf',20,160);beam(p,t,'#adf');}
  }
  if(i===3){go();p.channel={i,t:0,dur:5,name:'神聖讚美詩'};}
 }
 if(c==='druid'){
  if(i===0){if(!need(s.range))return;go();damage(p,b,350,{col:'#c8f'});addBuff(b,{id:'moonfire',name:'月火術',dur:12,icon:'moonfire',debuff:true,dot:180,src:p});beamDown(b,'#d9f');proj(p,b,{col:'#83e37a',size:6,speed:800,dmg:0,type:'nature'});}
  if(i===1){const t=friendTarget();go();addBuff(t,{id:'rejuv',name:'回春術',dur:12,icon:'rejuv',hot:120,src:p});burst(t.x,t.y,'#6f6',12,100);}
  if(i===2){go();const r=p.hp/maxHp(p);addBuff(p,{id:'bear',name:'熊形態',dur:6,icon:'bear'});p.hp=maxHp(p)*r;ring(p.x,p.y,180,'#a63');if(dist(p,B)<320+B.r)interrupt(p);addThreat(p,800);shake=7;}
  if(i===3){go();p.channel={i,t:0,dur:6,name:'寧靜',tick:0};}
 }
 if(G.tutorial&&G.tutorial.step===2&&i===0) tutorialSetStep(3,'教官正在準備黃色可打斷施法！讀條結束前按下 E。');
}
function dash(u,x,y,col){const sx=u.x,sy=u.y;for(let k=0;k<20;k++){const f=k/20;part(sx+(x-sx)*f,sy+(y-sy)*f,rnd(-20,20),rnd(-20,20),.5,col,5);}u.x=x;u.y=y;u.tx=null;}
function ring(x,y,r,col){rings.push({x,y,r,col,t:0});for(let k=0;k<50;k++){const a=k/50*6.28;part(x,y,Math.cos(a)*r*2.2,Math.sin(a)*r*2.2,.45,col,4);}}
function beam(a,b,col){beams.push({a,b,col,t:.3});}
function beamDown(u,col){for(let k=0;k<25;k++)part(u.x+rnd(-20,20),u.y-rnd(50,200),0,300,.5,col,4);}
function flashMsg(t){G.msg={t,life:1.2};}
// ---------- input ----------
cv.addEventListener('contextmenu',e=>e.preventDefault());
cv.addEventListener('mousemove',e=>{mouse.x=e.clientX;mouse.y=e.clientY;});
cv.addEventListener('mousedown',e=>{
 if(!G||G.over)return;const x=e.clientX,y=e.clientY,p=G.p;
 if(e.button===2){if(p.dead)return;if(frozen(p)){flashMsg('冰凍中！');return;}p.tx=x;p.ty=y;G.marker={x,y,t:0};if(G.tutorial&&G.tutorial.step===1)G.tutorial.moveCommand=true;if(p.cast){p.cast=null;floatTxt(p.x,p.y-30,'施法中斷','#aaa');}if(p.channel)p.channel=null;}
 if(e.button===0){
  const sk=skillHit(x,y);if(sk>=0){useSkill(sk);return;}
  for(const u of G.units){const f=u._frame;if(f&&x>f.x&&x<f.x+f.w&&y>f.y&&y<f.y+f.h){G.target=u;return;}}
  let best=null;for(const u of G.units){if(u.dead&&u.team===1)continue;if(u.orb)continue;if(Math.hypot(u.x-x,u.y-(u.y-(u.fly||0)*0)-y+(u.fly||0))<u.r+10||Math.hypot(u.x-x,u.y-y)<u.r+10)best=u;}
  G.target=best;
  if(G.tutorial&&G.tutorial.step===2&&G.target===G.boss)G.tutorial.message='已鎖定！按 Q 施放 '+G.C.skills[0].n+'。';
 }
});
addEventListener('keydown',e=>{
 if(!G)return;const m={KeyQ:0,KeyW:1,KeyE:2,KeyR:3,Space:4}[e.code];
 if(m!==undefined){e.preventDefault();if(!e.repeat)useSkill(m);}
 if(e.code==='Escape')G.target=null;
});
// ---------- hazards ----------
function inZone(z,x,y,pad){pad=pad||0;
 if(z.kind==='cone'){const dx=x-z.x,dy=y-z.y,d=Math.hypot(dx,dy);if(d>z.len+pad)return false;let a=Math.atan2(dy,dx)-z.ang;a=Math.atan2(Math.sin(a),Math.cos(a));return Math.abs(a)<z.w+(d>0?pad/d:0)||d<40;}
 if(z.kind==='half')return z.side<0?x<W/2+pad:x>W/2-pad;
 return Math.hypot(x-z.x,y-z.y)<z.r+pad;}
const HAZ={aoe:1,meteor:1,fire:1,vortex:1,cone:1,half:1};
function danger(x,y,pad){for(const z of G.zones)if(HAZ[z.kind]&&inZone(z,x,y,pad))return true;return false;}
function hitFrac(u,frac,opt){return damage(G.boss,u,maxHp(u)*frac,Object.assign({nocrit:true,pure:true},opt||{}));}
// 視線：Boss→單位 的線段是否穿過任何冰柱
function blocked(b,u){for(const pl of G.pillars){const dx=u.x-b.x,dy=u.y-b.y,L=dx*dx+dy*dy;let t=L?((pl.x-b.x)*dx+(pl.y-b.y)*dy)/L:0;t=clamp(t,0,1);if(Math.hypot(b.x+dx*t-pl.x,b.y+dy*t-pl.y)<pl.r)return true;}return false;}
function safeSpot(u,want){ // 在 want 附近找一個不在危險區的位置
 const a=arena();let best=null,bd=1e9;
 for(let r=0;r<=420;r+=45)for(let k=0;k<16;k++){const ang=k/16*6.28,x=clamp(want.x+Math.cos(ang)*r,a.x0+20,a.x1-20),y=clamp(want.y+Math.sin(ang)*r,a.y0+20,a.y1-20);
  if(danger(x,y,u.r+10))continue;const d=Math.hypot(x-u.x,y-u.y)*.6+Math.hypot(x-want.x,y-want.y);if(d<bd){bd=d;best={x,y};}}
 return best||want;}
function moveTo(u,x,y,dt,spd){const dx=x-u.x,dy=y-u.y,d=Math.hypot(dx,dy);if(d<4)return true;const s=Math.min(d,(spd||u.speed)*dt);u.x+=dx/d*s;u.y+=dy/d*s;u.face=Math.atan2(dy,dx);if(Math.random()<.2)part(u.x,u.y+u.r,rnd(-10,10),rnd(-10,0),.4,'#776',2);return false;}
// ---------- update ----------
function update(dt){
 G.time+=dt;const p=G.p,b=G.boss;
 if(G.tutorial&&G.tutorial.complete)return;
 for(let i=0;i<5;i++)p.cds[i]=Math.max(0,p.cds[i]-dt);
 let spd=p.speed;if(hasBuff(p,'combust')&&G.zones.some(z=>z.kind==='burn'&&dist(z,p)<z.r))spd*=2;
 if(!p.dead){
  if(frozen(p)){p.tx=null;p.cast=null;p.channel=null;}
  if(p.tx!==null){if(moveTo(p,p.tx,p.ty,dt,spd))p.tx=null;}
  if(G.cls==='warrior'){p.mana=Math.min(100,p.mana+dt*1.5);}
  else{let rg=p.maxMana*.012;if(hasBuff(p,'combust')&&G.zones.some(z=>z.kind==='burn'&&dist(z,p)<z.r))rg*=3;p.mana=Math.min(p.maxMana,p.mana+rg*dt);}
  if(!G.over)p.hp=Math.min(maxHp(p),p.hp+maxHp(p)*REGEN[G.cls]*dt);
  if(p.cast){p.cast.t+=dt;if(p.cast.t>=p.cast.dur){const completed=p.cast,s=G.C.skills[completed.i],t=completed.tgt&&!completed.tgt.dead?completed.tgt:b;if(p.mana>=s.cost){p.mana-=s.cost;proj(p,t,{col:'#f80',size:9,speed:700,dmg:1300,type:'fireball'});sound('fireball');}p.cast=null;if(completed.tutorialQ&&G.tutorial&&G.tutorial.step===2)tutorialSetStep(3,'教官正在準備黃色可打斷施法！讀條結束前按下 E。');}}
  if(p.channel){const ch=p.channel;ch.t+=dt;
   if(G.cls==='druid'){ch.tick=(ch.tick||0)+dt;for(let k=0;k<3;k++){const a=rnd(0,6.28),r=rnd(0,300);part(p.x+Math.cos(a)*r,p.y+Math.sin(a)*r,0,-40,.8,'#8f8',3);}if(ch.tick>=.5){ch.tick-=.5;for(const u of alive())if(dist(u,p)<300)heal(p,u,220);for(const e of enemies())if(dist(p,e)<300+e.r)damage(p,e,120,{col:'#9f9'});}}
   else{for(let k=0;k<3;k++){const a=rnd(0,6.28),r=rnd(0,350);part(p.x+Math.cos(a)*r,p.y+Math.sin(a)*r,0,-60,.8,'#ffe9a0',3);}}
   if(ch.t>=ch.dur){if(G.cls==='priest'){for(const u of G.units)if(u.team===0){if(u.dead){u.dead=false;u.hp=maxHp(u)*.6;floatTxt(u.x,u.y-40,'復活！','#ffd',true);burst(u.x,u.y,'#ffd',40,200);}else heal(p,u,1500);}ring(p.x,p.y,350,'#ffe9a0');}p.channel=null;}}
  // auto attack on current enemy target
  p.auto-=dt;const et=enemyTarget();
  if(p.auto<=0&&!frozen(p)&&et&&!et.untarget&&dist(p,et)<p.range+et.r&&!p.cast&&!p.channel){p.auto=G.cls==='warrior'?1.6:1.8;p.face=Math.atan2(et.y-p.y,et.x-p.x);p.swing=.25;
   if(G.cls==='warrior'){damage(p,et,140,{threat:3});p.mana=Math.min(100,p.mana+8);p.swing=.25;slashAt(et.x,et.y,Math.atan2(et.y-p.y,et.x-p.x),'sword','#ffd36b');sound('slash');}
   else if(G.cls==='druid'&&hasBuff(p,'bear')){damage(p,et,180,{threat:3});p.swing=.25;slashAt(et.x,et.y,Math.atan2(et.y-p.y,et.x-p.x),'claw','#c7945e');sound('slash');}
   else{const type=G.cls==='fire'?'fireball':G.cls==='frost'?'ice':G.cls==='priest'?'holy':'nature';proj(p,et,{col:G.C.color,size:5,speed:650,dmg:G.cls==='priest'?80:90,type});if(type==='fireball')sound('fireball');}}
 }
 if(G.netHost)for(const u of G.units){if(!u.player||u===p||u.dead)continue;u.auto=(u.auto||0)-dt;const target=G.boss;if(u.auto>0||target.dead||target.untarget||dist(u,target)>=u.range+target.r)continue;
  const cls=CLASSES[u.cls]?u.cls:'warrior';u.auto=cls==='warrior'?1.6:1.8;u.face=Math.atan2(target.y-u.y,target.x-u.x);u.swing=.25;
  if(cls==='warrior'){damage(u,target,140,{threat:3});u.swing=.25;slashAt(target.x,target.y,Math.atan2(target.y-u.y,target.x-u.x),'sword','#ffd36b');}
  else{const type=cls==='fire'?'fireball':cls==='frost'?'ice':cls==='priest'?'holy':'nature';proj(u,target,{col:u.color||CLASSES[cls].color,size:5,speed:650,dmg:cls==='priest'?80:90,type});}
 }
 updateAllies(dt);
 // buffs
 for(const u of G.units){u.flash=Math.max(0,u.flash-dt);u.swing=Math.max(0,(u.swing||0)-dt);
  for(const bf of u.buffs){bf.t-=dt;bf.acc+=dt;
   if(bf.acc>=1){bf.acc-=1;if(bf.hot)heal(bf.src,u,bf.hot,{quiet:false});if(bf.dot){if(u.team===1)damage(bf.src,u,bf.dot,{col:'#d9f'});else damage(b,u,bf.dot,{nocrit:true});}}
   if(bf.id==='bubble'&&Math.random()<.6){const a=rnd(0,6.28);part(u.x+Math.cos(a)*26,u.y+Math.sin(a)*26,0,-30,.5,'#ffd700',3);}
   if(bf.id==='brand'&&Math.random()<.5)part(u.x+rnd(-14,14),u.y+rnd(-10,10),0,-80,.6,'#f90',4);
   if(bf.id==='frozen'&&Math.random()<.3)part(u.x+rnd(-16,16),u.y+rnd(-16,16),0,-20,.6,'#dff',3);
   if(bf.t<=0&&bf.onExpire&&!u.dead)bf.onExpire(u);
  }
  u.buffs=u.buffs.filter(x=>x.t>0);
  if(!u.boss&&u.hp>maxHp(u))u.hp=maxHp(u);
 }
 if(G.tutorial)updateTutorial(dt);
 else{if(!b.dead)updateBoss(dt);updateAdds(dt);}
 // projectiles
 for(let i=projs.length-1;i>=0;i--){const q=projs[i],t=q.tgt;if(!t||t.dead){projs.splice(i,1);continue;}const dx=t.x-q.x,dy=t.y-q.y,d=Math.hypot(dx,dy);
  q.trail.push({x:q.x,y:q.y});if(q.trail.length>12)q.trail.shift();
  if(Math.random()<.7)part(q.x,q.y,rnd(-20,20),rnd(-20,20),.35,q.col,q.size*.6);
  if(d<t.r+4){projs.splice(i,1);if(q.dmg){damage(q.src,t,q.dmg,{crit:q.crit,col:q.col==='#9df'?'#bef':undefined});burst(q.x,q.y,q.col,q.big?60:18,q.big?380:180);ring(q.x,q.y,q.big?34:18,q.col);if(q.big)shake=12;if(q.type==='ice')sound('ice');else if(q.type==='fireball')sound('explosion');else if(q.type==='holy')sound('holy');}if(q.onHit)q.onHit(t);if(q.hitFrac)hitFrac(t,q.hitFrac);continue;}
  const s=q.speed*dt;q.x+=dx/d*s;q.y+=dy/d*s;}
 updateZones(dt);
 if(G.marker){G.marker.t+=dt;if(G.marker.t>.6)G.marker=null;}
 if(G.msg){G.msg.life-=dt;if(G.msg.life<=0)G.msg=null;}
 if(G.flashI){G.flashI.t-=dt;if(G.flashI.t<=0)G.flashI=null;}
 if(p.dead&&!G.over){const others=G.allies.some(a=>!a.dead);if(!others||G.cls!=='priest')endGame(false);}
 // bounds & collisions
 const A=arena();
 for(const u of G.units){if(u.boss||u.orb)continue;u.x=clamp(u.x,A.x0+u.r,A.x1-u.r);u.y=clamp(u.y,A.y0+u.r,A.y1-u.r);
  if(!b.dead&&!b.untarget&&u.team===0){const d=dist(u,b),m=u.r+b.r;if(d<m&&d>0){u.x=b.x+(u.x-b.x)/d*m;u.y=b.y+(u.y-b.y)/d*m;}}
  for(const pl of G.pillars){const d=dist(u,pl),m=u.r+pl.r;if(d<m&&d>0){u.x=pl.x+(u.x-pl.x)/d*m;u.y=pl.y+(u.y-pl.y)/d*m;}}}
 G.units=G.units.filter(u=>!(u.team===1&&!u.boss&&u.dead));
 if(G.target&&G.target.team===1&&G.target.dead)G.target=null;
 const cut=G.time-60;while(G.dmgLog.length&&G.dmgLog[0].t<cut)G.dmgLog.shift();while(G.healLog.length&&G.healLog[0].t<cut)G.healLog.shift();
}
function updateZones(dt){const b=G.boss;
 for(let i=G.zones.length-1;i>=0;i--){const z=G.zones[i];z.t-=dt;
  if((z.kind==='aoe'||z.kind==='meteor'||z.kind==='cone')&&z.t<=0){for(const u of alive())if(inZone(z,u.x,u.y,u.r*.5))hitFrac(u,z.frac);
   if(z.kind==='cone'){for(let k=0;k<70;k++){const a=z.ang+rnd(-z.w,z.w),s=rnd(200,z.len*2);part(z.x,z.y,Math.cos(a)*s,Math.sin(a)*s,rnd(.3,.6),k%2?'#f60':'#ff0',rnd(4,7));}}
   else{ring(z.x,z.y,z.r,z.col||'#f84');burst(z.x,z.y,z.col||'#f84',z.kind==='meteor'?40:20,z.kind==='meteor'?320:200,5);}
   shake=Math.max(shake,z.kind==='meteor'?12:6);}
  if(z.kind==='fire'||z.kind==='vortex'){z.acc=(z.acc||0)+dt;if(z.acc>=.5){z.acc-=.5;for(const u of alive())if(inZone(z,u.x,u.y,-u.r*.3))hitFrac(u,z.frac*.5);}
   if(z.kind==='vortex')for(const u of alive()){const d=dist(u,z);if(d<z.r*1.6&&d>5&&!hasBuff(u,'bubble')){u.x+=(z.x-u.x)/d*35*dt;u.y+=(z.y-u.y)/d*35*dt;}}
   if(z.kind==='fire'&&Math.random()<.6){const a=rnd(0,6.28),r=rnd(0,z.r);part(z.x+Math.cos(a)*r,z.y+Math.sin(a)*r,rnd(-5,5),-rnd(30,70),.7,pick(['#f60','#fa0','#f30']),rnd(2,5));}}
  if(z.kind==='half'&&z.t<=0){for(const u of alive())if(inZone(z,u.x,u.y))hitFrac(u,1.3);shake=22;
   for(let k=0;k<260;k++){const x=z.side<0?rnd(0,W/2):rnd(W/2,W);part(x,rnd(60,H-150),rnd(-60,60),rnd(-200,-40),rnd(.5,1.2),pick(['#f40','#fa0','#ff5','#f20']),rnd(4,9));}}
  if(z.t<=0&&!z.perm)G.zones.splice(i,1);}
}
// ---------- AI allies ----------
function updateAllies(dt){const b=G.boss,p=G.p;
 for(const a of G.allies){if(a.dead)continue;a.hp=Math.min(maxHp(a),a.hp+maxHp(a)*.002*dt);
  if(frozen(a))continue;
  let want,tgt=b;
  const adds=G.units.filter(u=>u.add&&!u.dead),orbs=G.units.filter(u=>u.orb&&!u.dead);
  const ZERO=b.cast&&b.cast.kind==='zero';
  if(a.ai==='tank'){
   const ang=Math.atan2(a.y-b.y,a.x-b.x);want={x:b.x+Math.cos(ang)*(b.r+a.r+18),y:b.y+Math.sin(ang)*(b.r+a.r+18)};
   // 吸住攻擊隊友的小龍人：若有小龍人在攻擊非坦克，就去挑釁
   const loose=adds.find(x=>x.cur&&x.cur!==a);if(loose&&(!b.cast||b.cast.inter)){tgt=loose;want={x:loose.x,y:loose.y};}
  }else{
   if(adds.length){tgt=adds.reduce((m,x)=>dist(a,x)<dist(a,m)?x:m);}
   const orb=orbs.length?orbs.reduce((m,x)=>dist(x,b)<dist(m,b)?x:m):null;
   if(orb&&dist(orb,b)<260){want={x:orb.x,y:orb.y};tgt=orb;} // 去踩快到 Boss 的寶珠
   else {if(orb)tgt=orb;const ang=Math.atan2(a.y-b.y,a.x-b.x);want={x:b.x+Math.cos(ang)*300,y:b.y+Math.sin(ang)*300};}
  }
  if(ZERO&&G.pillars.length){ // 躲到冰柱後
   const pl=G.pillars.reduce((m,x)=>dist(a,x)<dist(a,m)?x:m),d=dist(pl,b)||1;want={x:pl.x+(pl.x-b.x)/d*(pl.r+a.r+4),y:pl.y+(pl.y-b.y)/d*(pl.r+a.r+4)};
  }else if(danger(want.x,want.y,a.r+6)||danger(a.x,a.y,a.r+6))want=safeSpot(a,want);
  if(b.untarget&&!b.dead&&b.B.id==='dragon')want=safeSpot(a,{x:a.x,y:a.y});
  // 卡住時（例如被火圈擋住）直接移動
  moveTo(a,want.x,want.y,dt);
  a.auto-=dt;
  if(tgt&&!tgt.dead&&!tgt.untarget&&a.auto<=0){
   if(a.ai==='tank'){if(dist(a,tgt)<a.range+tgt.r){a.auto=1.3;damage(a,tgt,170,{threat:7});a.swing=.25;}}
   else if(dist(a,tgt)<a.range+tgt.r){a.auto=1.1;proj(a,tgt,{col:'#9df',size:5,speed:650,dmg:tgt.orb?400:280,src:a});}
  }
 }
}
// ---------- boss AI ----------
function isMeleeUnit(u){return u.ai==='tank'||(u.player&&(G.cls==='warrior'||hasBuff(u,'bear')));}
function aggroTarget(){const b=G.boss;let best=null,bv=-1;for(const [u,v] of b.threatTable){if(u.dead)continue;if(v>bv){bv=v;best=u;}}if(!best){const al=alive();best=al.find(u=>u.ai==='tank')||al[0]||null;}return best;}
function cast(kind,name,dur,inter,extra){const b=G.boss;b.cast=Object.assign({kind,name,t:0,dur,inter},extra||{});}
function addCold(u,n){if(u.dead||hasBuff(u,'bubble')||hasBuff(u,'frozen'))return;let c=hasBuff(u,'cold');if(!c)c=addBuff(u,{id:'cold',name:'寒冷',dur:12,icon:'cold',debuff:true,stacks:0});c.t=12;c.stacks+=n;
 if(c.stacks>=5){u.buffs=u.buffs.filter(x=>x.id!=='cold');addBuff(u,{id:'frozen',name:'冰凍',dur:3,icon:'frozen',debuff:true});floatTxt(u.x,u.y-40,'冰凍！','#bff',true);burst(u.x,u.y,'#dff',30,200);if(u.player){u.tx=null;u.cast=null;u.channel=null;}}}
function bossMelee(tgt){const b=G.boss;const tank=tgt.ai==='tank'||(tgt.player&&G.cls==='warrior');
 hitFrac(tgt,tank?.045:.055);b.swing=.3;burst(tgt.x,tgt.y,b.B.color,12,160);if(b.B.id==='dragon'){slashAt(tgt.x,tgt.y,b.face,'claw','#ff9b37');setTimeout(()=>{if(G&&G.boss===b)slashAt(tgt.x,tgt.y,b.face,'claw','#ffd267');},80);}if(b.B.id==='ice')addCold(tgt,1);if(b.B.id==='vamp')heal(b,b,b.maxhp*.002);sound(b.B.id==='ice'?'ice':b.B.id==='dragon'?'slash':'explosion');}
function updateBoss(dt){
 const b=G.boss,B=b.B,A=arena();b.fightT+=dt;
 if(window.IBSound)window.IBSound.setBossState(b.rage,b.hp/b.maxhp);
 b.fly=b.untarget&&B.id==='dragon'?Math.min(1,b.fly+dt*1.5):Math.max(0,b.fly-dt*1.5);
 ambient(b,dt);
 if(b.ult&&b.ult.tick)b.ult.tick(dt);
 if(b.stun>0){b.stun-=dt;return;}
 const slow=hasBuff(b,'chill')?.7:1;
 if(!b.ult&&!b.cast){const before=b.rage;b.rage=Math.min(100,b.rage+B.rageRate*dt);if(before<100&&b.rage>=100)sound('alert');}
 const tgt=aggroTarget();if(!tgt)return;
 if(b.cast){b.cast.t+=dt*slow;if(b.cast.tick)b.cast.tick(dt);if(b.cast&&b.cast.t>=b.cast.dur){const c=b.cast;b.cast=null;c.done&&c.done();}return;}
 if(b.ult)return;
 b.face=Math.atan2(tgt.y-b.y,tgt.x-b.x);
 // movement: chase melee aggro target, otherwise drift back home
 const h=bossHome(),md=b.r+tgt.r+40;
 if(isMeleeUnit(tgt)&&dist(b,tgt)>md)moveTo(b,tgt.x,tgt.y,dt,80*slow);else if(!isMeleeUnit(tgt)&&dist(b,h)>20)moveTo(b,h.x,h.y,dt,50);
 b.x=clamp(b.x,A.x0+b.r,A.x1-b.r);b.y=clamp(b.y,A.y0+b.r,A.y1-b.r);b.face=Math.atan2(tgt.y-b.y,tgt.x-b.x);
 b.swingT-=dt*slow;
 if(b.swingT<=0){if(dist(b,tgt)<b.r+tgt.r+60){b.swingT=2.2;bossMelee(tgt);}
  else{b.swingT=2.6;const projectileType=B.id==='ice'?'ice':B.id==='vamp'?'blood':'fireball';proj(b,tgt,{col:B.color,size:8,speed:420,type:projectileType,hitFrac:.05,onHit:t=>{if(B.id==='ice')addCold(t,1);if(B.id==='vamp'){heal(b,b,b.maxhp*.003);beam(t,b,'#f24');}}});}}
 if(b.rage>=100){startUlt();return;}
 b.nY-=dt;b.nR-=dt;b.nM-=dt;
 if(b.nM<=0){mechanic();return;}
 if(b.nY<=0){b.nY=rnd(10,14);yellowCast();return;}
 if(b.nR<=0){b.nR=rnd(8,11);redCast();return;}
}
function ambient(b,dt){const B=b.B.id,t=G.time;
 if(B==='fire'&&Math.random()<.9)part(b.x+rnd(-30,30),b.y+rnd(-20,30),rnd(-15,15),-rnd(50,120),rnd(.5,1),pick(['#f40','#fa0','#ff6']),rnd(2,5));
 if(B==='ice'&&Math.random()<.5){const a=rnd(0,6.28);part(b.x+Math.cos(a)*60,b.y+Math.sin(a)*40,-Math.sin(a)*30,Math.cos(a)*20-10,1,pick(['#dff','#9df','#fff']),rnd(2,4));}
 if(B==='vamp'&&Math.random()<.6){part(b.x+rnd(-50,50),b.y+rnd(-10,40),rnd(-10,10),-rnd(10,40),1,pick(['#602','#a02','#418']),rnd(3,6));}
 if(B==='dragon'&&Math.random()<.5){part(b.x+Math.cos(b.face)*40,b.y+Math.sin(b.face)*40-10,rnd(-10,10),-rnd(20,60),.6,pick(['#fa0','#f60','#ccc']),rnd(2,4));}
}
const randPt=(pad)=>{const A=arena();pad=pad||40;return{x:rnd(A.x0+pad,A.x1-pad),y:rnd(A.y0+pad,A.y1-pad)};};
function startUlt(){const b=G.boss,B=b.B.id;b.rage=0;G.flashI={t:1.2,txt:'',big:true};
 if(window.IBSound)window.IBSound.voice('ultimate',B);
 if(B==='fire'){cast('meteorCast','末日流星雨',2,false,{done:()=>{let n=0,acc=0;b.ult={tick:dt=>{acc+=dt;while(acc>.22&&n<34){acc-=.22;n++;
   const tgt=n%4===0?pick(alive()):null,pt=tgt?{x:tgt.x+rnd(-30,30),y:tgt.y+rnd(-30,30)}:randPt();const r=rnd(70,110);
   G.zones.push({kind:'meteor',x:pt.x,y:pt.y,r,t:1.5,dur:1.5,frac:.42,col:'#f62'});}if(n>=34&&!G.zones.some(z=>z.kind==='meteor'))b.ult=null;}};}});
  floatTxt(b.x,b.y-120,'末日流星雨！','#f84',true);}
 if(B==='ice'){G.pillars=[];const base=rnd(0,6.28),A=arena();for(let i=0;i<4;i++){const a=base+i*1.57+rnd(-.3,.3),d=rnd(170,240);G.pillars.push({x:clamp(b.x+Math.cos(a)*d,A.x0+60,A.x1-60),y:clamp(b.y+Math.sin(a)*d*.8,A.y0+60,A.y1-60),r:30,t:0});}
  for(const pl of G.pillars)burst(pl.x,pl.y,'#dff',30,200);
  cast('zero','絕對零度',3.2,false,{done:()=>{for(const u of alive()){if(hasBuff(u,'bubble')){floatTxt(u.x,u.y-30,'免疫','#ffd700');continue;}if(blocked(b,u)){floatTxt(u.x,u.y-40,'被冰柱擋住','#aef');continue;}hitFrac(u,1.5);burst(u.x,u.y,'#aef',40,260);}
   for(const pl of G.pillars)burst(pl.x,pl.y,'#cff',40,300,5);G.pillars=[];shake=20;ring(b.x,b.y,Math.max(W,H),'#bff');}});floatTxt(b.x,b.y-120,'躲到冰柱後面！','#aef',true);}
 if(B==='vamp'){b.untarget=true;burst(b.x,b.y,'#300',60,300,6);
  cast('feast','血色盛宴',8,true,{tick:dt=>{const c=b.cast;c.acc=(c.acc||0)+dt;if(c.acc>=.5){c.acc-=.5;for(const u of alive()){if(hasBuff(u,'bubble'))continue;const d=hitFrac(u,.022);if(d){beam(u,b,'#c02');heal(b,b,b.maxhp*.004);}}}},
   onBreak:()=>{b.untarget=false;burst(b.x,b.y,'#f24',60,300);},done:()=>{b.untarget=false;for(const u of alive())hitFrac(u,.25);heal(b,b,b.maxhp*.05);shake=14;}});
  floatTxt(b.x,b.y-120,'血色盛宴！快打斷！','#f46',true);}
 if(B==='dragon'){b.untarget=true;const side=Math.random()<.5?-1:1;const z={kind:'half',side,t:4.2,dur:4.2};G.zones.push(z);
  cast('apoc','滅世龍息',4.2,false,{tick:dt=>moveTo(b,W/2,bossHome().y,dt,200),done:()=>{b.untarget=false;}});floatTxt(b.x,b.y-140,'滅世龍息！跑到另一側！','#fa4',true);}
}
function mechanic(){const b=G.boss,B=b.B.id,al=alive();
 if(B==='fire'){b.nM=rnd(11,13);const pool=al.length>1?al.filter(u=>u.ai!=='tank'):al;const u=pick(pool.length?pool:al);
  addBuff(u,{id:'brand',name:'熾熱烙印',dur:3,icon:'brand',debuff:true,onExpire:v=>{G.zones.push({kind:'fire',x:v.x,y:v.y,r:62,t:1e9,dur:1e9,perm:true,frac:.1});burst(v.x,v.y,'#f60',50,250,5);shake=8;}});
  floatTxt(u.x,u.y-50,'熾熱烙印！','#f93',true);}
 if(B==='vamp'){b.nM=rnd(8,10);const A=arena(),n=2+(Math.random()<.5?1:0);for(let i=0;i<n;i++){const s=Math.floor(rnd(0,4));
  const pt=s===0?{x:rnd(A.x0,A.x1),y:A.y0+15}:s===1?{x:rnd(A.x0,A.x1),y:A.y1-15}:s===2?{x:A.x0+15,y:rnd(A.y0,A.y1)}:{x:A.x1-15,y:rnd(A.y0,A.y1)};
  G.units.push(unit(Object.assign(pt,{name:'鮮血寶珠',orb:true,team:1,maxhp:350,baseHp:350,r:14,armor:0,speed:38})));}floatTxt(b.x,b.y-110,'鮮血寶珠出現！','#f46');}
 if(B==='dragon'){b.nM=15;cast('roar','龍威擊飛',1.4,false,{done:()=>{ring(b.x,b.y,240,'#fc6');shake=16;
   for(let k=0;k<3;k++)setTimeout(()=>{if(G&&!G.boss.dead)ring(G.boss.x,G.boss.y,120+k*90,'#c96');},k*120);
   for(const u of alive()){const d=dist(u,b);if(d<240){hitFrac(u,.12);if(!hasBuff(u,'bubble')){const a=Math.atan2(u.y-b.y,u.x-b.x);u.x+=Math.cos(a)*(260-d+60);u.y+=Math.sin(a)*(260-d+60);u.tx=null;if(u.cast)u.cast=null;}}}
   for(let i=0;i<2;i++){const a=b.face+(i?1.2:-1.2),hp=Math.round(CLASS_DPS[G.cls]*11/100)*100;G.units.push(unit({name:'小龍人',add:true,team:1,x:b.x+Math.cos(a)*90,y:b.y+Math.sin(a)*90,maxhp:hp,baseHp:hp,r:18,armor:0,speed:105,atk:1.5,aggro:new Map(),color:'#b63'}));}
   floatTxt(b.x,b.y-120,'小龍人出現！','#fa4',true);}});}
}
function yellowCast(){const b=G.boss,B=b.B.id;
 if(B==='fire')cast('nova','烈焰新星',2.6,true,{done:()=>{for(const u of alive())hitFrac(u,.3);ring(b.x,b.y,Math.max(W,H)*.6,'#f60');shake=14;}});
 if(B==='ice')cast('blizzard','暴風雪',2.8,true,{done:()=>{for(const u of alive()){hitFrac(u,.22);addCold(u,2);for(let k=0;k<12;k++)part(u.x+rnd(-40,40),u.y-rnd(60,160),0,260,.5,'#eff',4);}shake=10;}});
 if(B==='vamp')cast('missiles','鮮血飛彈',2.2,true,{done:()=>{for(const u of alive())for(let k=0;k<2;k++)proj({x:b.x+rnd(-30,30),y:b.y+rnd(-30,30)},u,{col:'#e02040',size:9,speed:380+k*80,hitFrac:.11,src:b,onHit:()=>heal(b,b,b.maxhp*.005)});}});
 if(B==='dragon')cast('thunder','雷霆吐息',2.5,true,{done:()=>{let prev=b;for(const u of alive()){beam(prev,u,'#bdf');beam(prev,u,'#fff');prev=u;hitFrac(u,.26);burst(u.x,u.y,'#cef',25,220);}shake=12;}});
}
function redCast(){const b=G.boss,B=b.B.id,al=alive();sound('alert');
 if(B==='fire')cast('ring','爆裂火環',1.1,false,{done:()=>{for(const u of alive())G.zones.push({kind:'aoe',x:u.x,y:u.y,r:85,t:1.8,dur:1.8,frac:.28,col:'#f72'});}});
 if(B==='ice')cast('spike','冰刺',1,false,{done:()=>{const tgts=alive();for(const u of tgts){const a=Math.atan2(u.y-b.y,u.x-b.x),L=dist(u,b)+120;for(let d=70;d<L;d+=60)G.zones.push({kind:'aoe',x:b.x+Math.cos(a)*d,y:b.y+Math.sin(a)*d,r:42,t:1.2+d/900,dur:1.2+d/900,frac:.3,col:'#aef',spike:true});}}});
 if(B==='vamp')cast('vortexC','暗影漩渦',1.2,false,{done:()=>{for(const u of alive().slice(0,2))G.zones.push({kind:'vortex',x:u.x,y:u.y,r:95,t:9,dur:9,frac:.08});}});
 if(B==='dragon'){const t=aggroTarget()||al[0];const ang=Math.atan2(t.y-b.y,t.x-b.x);cast('breath','烈焰吐息',1.8,false,{done:()=>{}});G.zones.push({kind:'cone',x:b.x,y:b.y,ang,w:.5,len:420,t:1.8,dur:1.8,frac:.42});}
}
// ---------- adds & orbs ----------
function updateAdds(dt){const b=G.boss;
 for(const u of G.units){if(u.team!==1||u.boss||u.dead)continue;
  if(u.orb){if(!b.dead)moveTo(u,b.x,b.y,dt,u.speed);if(Math.random()<.5)part(u.x,u.y,rnd(-10,10),rnd(-10,10),.5,'#f24',3);
   for(const a of alive())if(dist(a,u)<a.r+u.r){u.dead=true;burst(u.x,u.y,'#f24',30,220);floatTxt(u.x,u.y-20,'擊破！','#f88');break;}
   if(!u.dead&&dist(u,b)<b.r+u.r){u.dead=true;heal(b,b,b.maxhp*.05);b.rage=Math.min(100,b.rage+18);burst(b.x,b.y,'#f24',50,260);floatTxt(b.x,b.y-130,'寶珠吸收！','#f46',true);}continue;}
  if(u.add){if(u.stun>0){u.stun-=dt;continue;}
   let tgt=null,bv=-1;for(const [k,v] of u.aggro){if(!k.dead&&v>bv){bv=v;tgt=k;}}
   if(!tgt){const al=alive();tgt=al.length?al.reduce((m,x)=>dist(u,x)<dist(u,m)?x:m):null;}
   u.cur=tgt;if(!tgt)continue;
   if(dist(u,tgt)>u.r+tgt.r+10)moveTo(u,tgt.x,tgt.y,dt,hasBuff(u,'chill')?u.speed*.6:u.speed);
   u.face=Math.atan2(tgt.y-u.y,tgt.x-u.x);u.atk-=dt;if(u.atk<=0&&dist(u,tgt)<u.r+tgt.r+18){u.atk=1.6;hitFrac(tgt,tgt.ai==='tank'||G.cls==='warrior'?.02:.03);u.swing=.25;burst(tgt.x,tgt.y,'#f84',8,120);}}
 }
}
function drawIcon(id,x,y,s){
 ctx.save();ctx.translate(x+s/2,y+s/2);const k=s/48;ctx.scale(k,k);
 const g=(c1,c2)=>{const gr=ctx.createRadialGradient(0,-6,2,0,0,30);gr.addColorStop(0,c1);gr.addColorStop(1,c2);ctx.fillStyle=gr;ctx.fillRect(-24,-24,48,48);};
 ctx.lineWidth=3;ctx.lineCap='round';
 const P={
 '英勇打擊':()=>{g('#a55','#300');ctx.strokeStyle='#ddd';ctx.lineWidth=5;ctx.beginPath();ctx.moveTo(-14,14);ctx.lineTo(14,-14);ctx.stroke();ctx.strokeStyle='#a73';ctx.beginPath();ctx.moveTo(-18,8);ctx.lineTo(-8,18);ctx.stroke();},
 '盾牆':()=>{g('#558','#112');ctx.fillStyle='#99a';ctx.beginPath();ctx.moveTo(0,-18);ctx.lineTo(15,-12);ctx.lineTo(12,8);ctx.lineTo(0,18);ctx.lineTo(-12,8);ctx.lineTo(-15,-12);ctx.closePath();ctx.fill();ctx.strokeStyle='#ffd';ctx.stroke();},
 '衝鋒':()=>{g('#863','#210');ctx.strokeStyle='#fda';for(let i=0;i<3;i++){ctx.beginPath();ctx.moveTo(-16+i*10,-10);ctx.lineTo(-6+i*10,0);ctx.lineTo(-16+i*10,10);ctx.stroke();}},
 '破釜沉舟':()=>{g('#a22','#200');ctx.fillStyle='#f55';ctx.beginPath();ctx.moveTo(0,14);ctx.bezierCurveTo(-24,-4,-10,-20,0,-8);ctx.bezierCurveTo(10,-20,24,-4,0,14);ctx.fill();},
 '火球術':()=>{g('#a30','#200');ctx.fillStyle='#fa0';ctx.beginPath();ctx.arc(4,-2,9,0,7);ctx.fill();ctx.fillStyle='#f60';ctx.beginPath();ctx.moveTo(-18,12);ctx.lineTo(0,-6);ctx.lineTo(8,6);ctx.fill();},
 '炎爆術':()=>{g('#f60','#400');for(let i=0;i<8;i++){ctx.rotate(.785);ctx.fillStyle=i%2?'#ff0':'#f80';ctx.beginPath();ctx.moveTo(0,-20);ctx.lineTo(5,0);ctx.lineTo(-5,0);ctx.fill();}},
 '龍息術':()=>{g('#830','#100');ctx.fillStyle='#fc3';ctx.beginPath();ctx.moveTo(-16,0);ctx.lineTo(18,-16);ctx.lineTo(18,16);ctx.fill();ctx.fillStyle='#f50';ctx.beginPath();ctx.moveTo(-16,0);ctx.lineTo(18,-7);ctx.lineTo(18,7);ctx.fill();},
 '燃燒':()=>{g('#f30','#300');ctx.fillStyle='#fd0';ctx.beginPath();ctx.moveTo(0,-20);ctx.quadraticCurveTo(14,0,8,16);ctx.lineTo(-8,16);ctx.quadraticCurveTo(-14,0,0,-20);ctx.fill();},
 '寒冰術':()=>{g('#38a','#012');ctx.fillStyle='#cff';ctx.beginPath();ctx.moveTo(18,-18);ctx.lineTo(-6,2);ctx.lineTo(-2,6);ctx.fill();ctx.fillRect(-16,8,8,8);},
 '冰霜衝擊':()=>{g('#59c','#013');ctx.strokeStyle='#eff';for(let i=0;i<3;i++){ctx.beginPath();ctx.moveTo(-18,-10+i*10);ctx.lineTo(14,-10+i*10);ctx.stroke();}},
 '冰霜爆擊':()=>{g('#7cf','#024');ctx.strokeStyle='#fff';for(let i=0;i<6;i++){ctx.rotate(1.047);ctx.beginPath();ctx.moveTo(0,0);ctx.lineTo(0,-18);ctx.moveTo(-5,-12);ctx.lineTo(0,-8);ctx.lineTo(5,-12);ctx.stroke();}},
 '冰冷護甲':()=>{g('#4ad','#013');ctx.strokeStyle='#dff';ctx.beginPath();ctx.arc(0,0,15,0,7);ctx.stroke();ctx.fillStyle='#9ef8';ctx.fill();},
 '快速治療':()=>{g('#cc8','#331');ctx.fillStyle='#fff';ctx.fillRect(-4,-16,8,32);ctx.fillRect(-16,-4,32,8);},
 '真言術：回春':()=>{g('#bb6','#220');ctx.strokeStyle='#ffd';ctx.beginPath();ctx.arc(0,0,14,.5,5.8);ctx.stroke();ctx.fillStyle='#ffd';ctx.beginPath();ctx.moveTo(14,-8);ctx.lineTo(20,0);ctx.lineTo(8,0);ctx.fill();},
 '驅散魔法':()=>{g('#68c','#112');ctx.strokeStyle='#cef';ctx.beginPath();ctx.arc(0,0,14,0,7);ctx.moveTo(-10,-10);ctx.lineTo(10,10);ctx.stroke();},
 '神聖讚美詩':()=>{g('#ffb','#550');ctx.fillStyle='#fff';ctx.beginPath();ctx.arc(0,0,7,0,7);ctx.fill();ctx.strokeStyle='#fff';for(let i=0;i<8;i++){ctx.rotate(.785);ctx.beginPath();ctx.moveTo(0,-11);ctx.lineTo(0,-19);ctx.stroke();}},
 '月火術':()=>{g('#649','#102');ctx.fillStyle='#ecf';ctx.beginPath();ctx.arc(0,0,15,0,7);ctx.fill();ctx.fillStyle='#204';ctx.beginPath();ctx.arc(7,-5,13,0,7);ctx.fill();},
 '回春術':()=>{g('#3a3','#020');ctx.fillStyle='#9f6';ctx.beginPath();ctx.ellipse(0,0,8,17,.6,0,7);ctx.fill();ctx.strokeStyle='#050';ctx.beginPath();ctx.moveTo(-9,12);ctx.lineTo(9,-12);ctx.stroke();},
 '熊形態咆哮':()=>{g('#753','#210');ctx.fillStyle='#a74';ctx.beginPath();ctx.arc(0,3,14,0,7);ctx.arc(-11,-11,6,0,7);ctx.arc(11,-11,6,0,7);ctx.fill();ctx.fillStyle='#000';ctx.fillRect(-6,0,3,3);ctx.fillRect(3,0,3,3);},
 '寧靜':()=>{g('#5c8','#031');ctx.strokeStyle='#dfd';for(let r=6;r<20;r+=6){ctx.beginPath();ctx.arc(0,0,r,0,7);ctx.stroke();}},
 '神聖庇護':()=>{g('#fd4','#540');ctx.strokeStyle='#fff';ctx.lineWidth=4;ctx.beginPath();ctx.arc(0,0,15,0,7);ctx.stroke();ctx.fillStyle='#fff';ctx.fillRect(-2,-9,4,18);ctx.fillRect(-7,-4,14,4);},
 };
 const map={bubble:'神聖庇護',wall:'盾牆',last:'破釜沉舟',combust:'燃燒',chill:'寒冰術',icearmor:'冰冷護甲',renew:'真言術：回春',rejuv:'回春術',moonfire:'月火術',bear:'熊形態咆哮',curse:null,brand:'炎爆術',cold:'冰霜爆擊',frozen:'冰冷護甲'};
 const f=P[id]||P[map[id]];if(f)f();else{g('#a3c','#102');ctx.fillStyle='#000';ctx.beginPath();ctx.arc(0,-2,12,0,7);ctx.fill();ctx.fillStyle='#f0f';ctx.fillRect(-7,-6,4,4);ctx.fillRect(3,-6,4,4);}
 ctx.restore();
}
// ---------- drawing ----------
function rr(x,y,w,h,r){ctx.beginPath();ctx.roundRect(x,y,w,h,r);}
function bar(x,y,w,h,f,col,bg){ctx.fillStyle=bg||'#200';ctx.fillRect(x,y,w,h);ctx.fillStyle=col;ctx.fillRect(x,y,w*clamp(f,0,1),h);ctx.strokeStyle='#000';ctx.lineWidth=1;ctx.strokeRect(x+.5,y+.5,w-1,h-1);}
function drawBossBody(u,c,t,sc){
 const id=u.B.id;c.save();c.translate(u.x,u.y-(u.fly||0)*70);c.scale(sc,sc);
 const fl=u.flash>0;
 if(id==='fire'){
  // flowing flame skirt
  for(let i=0;i<9;i++){const a=i/9*6.28+t*1.5;c.fillStyle=i%2?'#ff7a1a':'#d41f00';c.beginPath();c.moveTo(-44+i*11,40);c.quadraticCurveTo(-48+i*11+Math.sin(a)*8,62,-40+i*11,70+Math.sin(a*2)*6);c.lineTo(-34+i*11,40);c.fill();}
  const g=c.createLinearGradient(0,-40,0,50);g.addColorStop(0,fl?'#fff':'#ff9a3a');g.addColorStop(1,fl?'#fdd':'#8a1000');c.fillStyle=g;
  c.beginPath();c.moveTo(-18,-14);c.lineTo(18,-14);c.lineTo(42,44);c.lineTo(-42,44);c.closePath();c.fill();
  c.fillStyle='#ffd27a';c.beginPath();c.arc(0,-30,17,0,7);c.fill(); // head
  // hair of fire
  for(let i=0;i<7;i++){c.fillStyle=pick(['#f40','#fa0','#f60']);c.beginPath();c.moveTo(-18+i*6,-30);c.quadraticCurveTo(-24+i*7,-50-Math.sin(t*6+i)*6,-14+i*5,-62-Math.random()*8);c.lineTo(-10+i*5,-34);c.fill();}
  // crown
  c.fillStyle='#ffd24a';c.strokeStyle='#a00';c.lineWidth=2;c.beginPath();c.moveTo(-16,-40);for(let i=0;i<5;i++){c.lineTo(-16+i*8,-58);c.lineTo(-12+i*8,-44);}c.lineTo(16,-40);c.closePath();c.fill();c.stroke();
  c.fillStyle='#e00';for(let i=0;i<3;i++){c.beginPath();c.arc(-8+i*8,-44,2.5,0,7);c.fill();}
  c.fillStyle='#300';c.fillRect(-7,-31,4,3);c.fillRect(3,-31,4,3);
  // arms with fireballs
  c.strokeStyle='#ffb070';c.lineWidth=6;c.beginPath();c.moveTo(-16,-8);c.lineTo(-40,6+Math.sin(t*3)*4);c.moveTo(16,-8);c.lineTo(40,6-Math.sin(t*3)*4);c.stroke();
  for(const s of[-1,1]){const gg=c.createRadialGradient(s*44,4,1,s*44,4,13);gg.addColorStop(0,'#fff');gg.addColorStop(.4,'#fc3');gg.addColorStop(1,'rgba(255,60,0,0)');c.fillStyle=gg;c.beginPath();c.arc(s*44,4,13+Math.sin(t*9)*2,0,7);c.fill();}
 }
 if(id==='ice'){
  c.globalAlpha=.35+.15*Math.sin(t*2);c.fillStyle='#bff';c.beginPath();c.arc(0,0,72,0,7);c.fill();c.globalAlpha=1;
  // geometric crystal dress
  const g=c.createLinearGradient(0,-20,0,60);g.addColorStop(0,fl?'#fff':'#c8f4ff');g.addColorStop(1,fl?'#fff':'#2a6fb0');c.fillStyle=g;
  c.beginPath();c.moveTo(-14,-14);c.lineTo(14,-14);c.lineTo(48,58);c.lineTo(24,50);c.lineTo(0,64);c.lineTo(-24,50);c.lineTo(-48,58);c.closePath();c.fill();
  c.strokeStyle='#eaffff';c.lineWidth=1.5;c.beginPath();c.moveTo(0,-14);c.lineTo(0,64);c.moveTo(-14,-14);c.lineTo(-24,50);c.moveTo(14,-14);c.lineTo(24,50);c.moveTo(-34,20);c.lineTo(34,20);c.stroke();
  c.fillStyle='#e6f7ff';c.beginPath();c.arc(0,-30,16,0,7);c.fill();
  c.fillStyle='#fff';c.beginPath();c.moveTo(-18,-30);c.lineTo(-24,10);c.lineTo(-10,-20);c.moveTo(18,-30);c.lineTo(24,10);c.lineTo(10,-20);c.fill();
  // ice crown spikes
  c.fillStyle='#9ef';for(let i=-2;i<=2;i++){c.beginPath();c.moveTo(i*7-4,-42);c.lineTo(i*7,-62+Math.abs(i)*5);c.lineTo(i*7+4,-42);c.fill();}
  c.fillStyle='#06a';c.fillRect(-7,-31,4,3);c.fillRect(3,-31,4,3);
  // floating shards
  for(let i=0;i<6;i++){const a=t*.8+i*1.047,x=Math.cos(a)*58,y=Math.sin(a)*30;c.save();c.translate(x,y);c.rotate(a);c.fillStyle='#dff';c.beginPath();c.moveTo(0,-9);c.lineTo(4,0);c.lineTo(0,9);c.lineTo(-4,0);c.fill();c.restore();}
 }
 if(id==='vamp'){
  const fl2=Math.sin(t*4)*.15;
  for(const s of[-1,1]){c.save();c.scale(s,1);c.rotate(fl2);c.fillStyle='#2a0a2e';c.strokeStyle='#8a1030';c.lineWidth=2;
   c.beginPath();c.moveTo(10,-10);c.lineTo(50,-48);c.lineTo(80,-30);c.quadraticCurveTo(70,-10,78,10);c.quadraticCurveTo(62,0,56,18);c.quadraticCurveTo(44,6,34,22);c.quadraticCurveTo(26,6,12,10);c.closePath();c.fill();c.stroke();
   c.strokeStyle='#5a1a50';c.beginPath();c.moveTo(12,-6);c.lineTo(78,10);c.moveTo(12,-6);c.lineTo(56,18);c.moveTo(12,-6);c.lineTo(34,22);c.stroke();c.restore();}
  const g=c.createLinearGradient(0,-20,0,60);g.addColorStop(0,fl?'#fff':'#7a0c2a');g.addColorStop(1,fl?'#fff':'#20031a');c.fillStyle=g;
  c.beginPath();c.moveTo(-14,-14);c.lineTo(14,-14);c.lineTo(36,56);c.lineTo(-36,56);c.closePath();c.fill();
  c.fillStyle='#f0dde6';c.beginPath();c.arc(0,-30,15,0,7);c.fill();
  c.fillStyle='#1a0012';c.beginPath();c.arc(0,-34,17,Math.PI,0);c.lineTo(14,-14);c.lineTo(10,-30);c.lineTo(-10,-30);c.lineTo(-14,-14);c.fill();
  c.fillStyle='#f00';c.shadowColor='#f00';c.shadowBlur=8;c.fillRect(-7,-31,4,3);c.fillRect(3,-31,4,3);c.shadowBlur=0;
  c.strokeStyle='#c00';c.lineWidth=2;c.beginPath();c.moveTo(-14,-14);c.lineTo(-22,-32);c.moveTo(14,-14);c.lineTo(22,-32);c.stroke();
  for(let i=0;i<3;i++){const a=t*2+i*2.1;const gg=c.createRadialGradient(Math.cos(a)*40,20+Math.sin(a)*14,1,Math.cos(a)*40,20+Math.sin(a)*14,8);gg.addColorStop(0,'#fcc');gg.addColorStop(1,'rgba(200,0,30,0)');c.fillStyle=gg;c.beginPath();c.arc(Math.cos(a)*40,20+Math.sin(a)*14,8,0,7);c.fill();}
 }
 if(id==='dragon'){
  // tail
  c.strokeStyle='#5a2a10';c.lineWidth=12;c.lineCap='round';c.beginPath();c.moveTo(0,40);c.quadraticCurveTo(40+Math.sin(t*2)*14,80,70,60+Math.sin(t*2)*10);c.stroke();
  c.fillStyle='#5a2a10';c.beginPath();c.moveTo(66,52);c.lineTo(90,60+Math.sin(t*2)*10);c.lineTo(68,70);c.fill();
  // huge wings
  const w=Math.sin(t*3)*.12;
  for(const s of[-1,1]){c.save();c.scale(s,1);c.rotate(w);c.fillStyle='rgba(120,40,10,.92)';c.strokeStyle='#e8a030';c.lineWidth=2;
   c.beginPath();c.moveTo(12,-12);c.lineTo(60,-70);c.lineTo(110,-56);c.lineTo(96,-30);c.lineTo(104,0);c.lineTo(84,-6);c.lineTo(86,22);c.lineTo(62,8);c.lineTo(50,30);c.lineTo(14,8);c.closePath();c.fill();c.stroke();
   c.strokeStyle='#3a1505';c.beginPath();for(const [x,y] of[[96,-30],[84,-6],[62,8],[50,30]]){c.moveTo(60,-70);c.lineTo(x,y);}c.stroke();c.restore();}
  const g=c.createLinearGradient(0,-30,0,50);g.addColorStop(0,fl?'#fff':'#e0a040');g.addColorStop(1,fl?'#fff':'#6a2a08');c.fillStyle=g;
  c.beginPath();c.moveTo(-15,-14);c.lineTo(15,-14);c.lineTo(32,48);c.lineTo(-32,48);c.closePath();c.fill();
  c.strokeStyle='#8a4010';c.lineWidth=1.5;for(let y=0;y<44;y+=9){c.beginPath();c.arc(0,y-6,14+y*.3,.3,2.8);c.stroke();}
  c.fillStyle='#f2c890';c.beginPath();c.arc(0,-30,15,0,7);c.fill();
  c.fillStyle='#3a1505';for(const s of[-1,1]){c.beginPath();c.moveTo(s*8,-40);c.quadraticCurveTo(s*24,-52,s*22,-66);c.quadraticCurveTo(s*16,-50,s*4,-44);c.fill();}
  c.fillStyle='#ff0';c.fillRect(-7,-32,4,3);c.fillRect(3,-32,4,3);
 }
 c.restore();
}
function drawArena(){const id=G.B.id,t=G.time,d=G.deco,A=arena();
 const pal={fire:['#3a1408','#0e0402'],ice:['#1c3448','#050c16'],vamp:['#24102a','#07020a'],dragon:['#33240e','#0c0702'],training:['#25301d','#090e0a']}[id];
 const gr=ctx.createRadialGradient(W/2,H/2,50,W/2,H/2,Math.max(W,H)*.7);gr.addColorStop(0,pal[0]);gr.addColorStop(1,pal[1]);ctx.fillStyle=gr;ctx.fillRect(0,0,W,H);
 if(id==='fire'||id==='dragon'){for(const cr of d.cracks){const a=.45+.35*Math.sin(t*2+cr.ph);ctx.strokeStyle=id==='fire'?`rgba(255,${90+Math.floor(a*80)},0,${a})`:`rgba(255,150,40,${a*.6})`;ctx.lineWidth=id==='fire'?3:2;ctx.shadowColor='#f60';ctx.shadowBlur=12;ctx.beginPath();cr.pts.forEach((p,i)=>i?ctx.lineTo(p.x,p.y):ctx.moveTo(p.x,p.y));ctx.stroke();}ctx.shadowBlur=0;}
 if(id==='ice'){ctx.strokeStyle='rgba(200,240,255,.13)';ctx.lineWidth=1;for(const cr of d.cracks){ctx.beginPath();cr.pts.forEach((p,i)=>i?ctx.lineTo(p.x,p.y):ctx.moveTo(p.x,p.y));ctx.stroke();}
  for(const s of d.spots){ctx.fillStyle='rgba(180,230,255,.05)';ctx.beginPath();ctx.ellipse(s.x,s.y,s.r,s.r*.5,0,0,7);ctx.fill();}}
 if(id==='vamp'){for(const s of d.spots){ctx.fillStyle='rgba(120,0,20,.18)';ctx.beginPath();ctx.ellipse(s.x,s.y,s.r,s.r*.6,0,0,7);ctx.fill();}
  ctx.strokeStyle='rgba(200,40,80,.18)';ctx.lineWidth=2;ctx.beginPath();ctx.arc(W/2,bossHome().y,230,0,7);ctx.stroke();for(let i=0;i<5;i++){const a=i/5*6.28-1.57;ctx.lineTo(W/2+Math.cos(a+2.51)*230,bossHome().y+Math.sin(a+2.51)*230);}ctx.stroke();}
 ctx.strokeStyle='rgba(255,255,255,.08)';ctx.lineWidth=2;ctx.strokeRect(A.x0,A.y0,A.x1-A.x0,A.y1-A.y0);
 if(id==='ice'||id==='vamp')for(const f of d.flakes){f.y+=f.v*(1/60);f.x+=Math.sin(t+f.ph)*.3;if(f.y>H)f.y=-5;ctx.fillStyle=id==='ice'?'rgba(230,250,255,.6)':'rgba(160,20,40,.35)';
  if(id==='ice'){ctx.save();ctx.translate(f.x,f.y);ctx.strokeStyle='rgba(230,250,255,.55)';ctx.lineWidth=1;for(let k=0;k<3;k++){ctx.rotate(1.047);ctx.beginPath();ctx.moveTo(-f.s,0);ctx.lineTo(f.s,0);ctx.stroke();}ctx.restore();}else{ctx.fillRect(f.x,f.y,f.s*.6,f.s*.6);}}
}
function drawZones(){const t=G.time;
 for(const z of G.zones){
  if(z.kind==='burn'){ctx.fillStyle=`rgba(255,100,0,${.12+.05*Math.sin(t*6)})`;ctx.strokeStyle='rgba(255,140,0,.6)';ctx.lineWidth=2;ctx.beginPath();ctx.arc(z.x,z.y,z.r,0,7);ctx.fill();ctx.stroke();if(Math.random()<.5){const a=rnd(0,6.28),r=rnd(0,z.r);part(z.x+Math.cos(a)*r,z.y+Math.sin(a)*r,0,-50,.6,'#f80',3);}}
  else if(z.kind==='fire'){const g=ctx.createRadialGradient(z.x,z.y,4,z.x,z.y,z.r);g.addColorStop(0,'rgba(255,220,80,.55)');g.addColorStop(.6,'rgba(255,80,0,.4)');g.addColorStop(1,'rgba(160,20,0,.15)');ctx.fillStyle=g;ctx.beginPath();ctx.arc(z.x,z.y,z.r,0,7);ctx.fill();ctx.strokeStyle=`rgba(255,120,0,${.7+.3*Math.sin(t*8)})`;ctx.lineWidth=3;ctx.stroke();}
  else if(z.kind==='vortex'){ctx.save();ctx.translate(z.x,z.y);for(let k=0;k<4;k++){ctx.rotate(t*2+k*1.57);ctx.strokeStyle=`rgba(140,40,200,${.5-k*.08})`;ctx.lineWidth=4;ctx.beginPath();ctx.arc(0,0,z.r*(1-k*.2),0,3.5);ctx.stroke();}ctx.restore();ctx.fillStyle='rgba(40,0,60,.35)';ctx.beginPath();ctx.arc(z.x,z.y,z.r,0,7);ctx.fill();}
  else if(z.kind==='half'){const f=1-z.t/z.dur,x0=z.side<0?0:W/2;ctx.fillStyle=`rgba(255,0,0,${.15+f*.3+.08*Math.sin(t*12)})`;ctx.fillRect(x0,0,W/2,H);ctx.strokeStyle='#f22';ctx.lineWidth=4;ctx.setLineDash([16,10]);ctx.beginPath();ctx.moveTo(W/2,0);ctx.lineTo(W/2,H);ctx.stroke();ctx.setLineDash([]);
   ctx.fillStyle='#fff';ctx.font='bold 34px sans-serif';ctx.textAlign='center';ctx.fillText('⚠ 滅世龍息 '+z.t.toFixed(1)+'s',x0+W/4,H/2);}
  else if(z.kind==='cone'){const f=1-z.t/z.dur;ctx.fillStyle=`rgba(255,30,0,${.15+f*.3})`;ctx.strokeStyle='#f33';ctx.lineWidth=2;ctx.beginPath();ctx.moveTo(z.x,z.y);ctx.arc(z.x,z.y,z.len,z.ang-z.w,z.ang+z.w);ctx.closePath();ctx.fill();ctx.stroke();
   ctx.fillStyle='rgba(255,140,0,.35)';ctx.beginPath();ctx.moveTo(z.x,z.y);ctx.arc(z.x,z.y,z.len*f,z.ang-z.w,z.ang+z.w);ctx.closePath();ctx.fill();}
  else if(z.kind==='aoe'||z.kind==='meteor'){const f=1-z.t/z.dur;ctx.fillStyle=`rgba(255,20,20,${.12+f*.22})`;ctx.strokeStyle='#f33';ctx.lineWidth=z.kind==='meteor'?3:2;ctx.beginPath();ctx.arc(z.x,z.y,z.r,0,7);ctx.fill();ctx.stroke();
   ctx.fillStyle=z.spike?'rgba(170,230,255,.4)':'rgba(255,120,40,.35)';ctx.beginPath();ctx.arc(z.x,z.y,z.r*f,0,7);ctx.fill();
   if(z.kind==='meteor'){const h=z.t*420,mx=z.x+h*.35,my=z.y-h;const g=ctx.createRadialGradient(mx,my,2,mx,my,z.r*.45);g.addColorStop(0,'#fff');g.addColorStop(.35,'#fc3');g.addColorStop(1,'rgba(255,40,0,0)');ctx.fillStyle=g;ctx.beginPath();ctx.arc(mx,my,z.r*.45,0,7);ctx.fill();part(mx,my,rnd(-30,30),rnd(-30,30),.4,pick(['#f60','#fa0']),6);}
   if(z.spike&&z.t<.15){ctx.fillStyle='#dff';ctx.beginPath();ctx.moveTo(z.x-12,z.y+10);ctx.lineTo(z.x,z.y-40);ctx.lineTo(z.x+12,z.y+10);ctx.fill();}}
 }
 for(const pl of G.pillars){pl.t+=1/60;const h=Math.min(1,pl.t*3)*90;ctx.fillStyle='rgba(0,0,0,.35)';ctx.beginPath();ctx.ellipse(pl.x,pl.y+8,pl.r+6,(pl.r+6)*.5,0,0,7);ctx.fill();
  const g=ctx.createLinearGradient(pl.x-pl.r,0,pl.x+pl.r,0);g.addColorStop(0,'#5ab0e0');g.addColorStop(.5,'#eaffff');g.addColorStop(1,'#3a80b0');ctx.fillStyle=g;
  ctx.beginPath();ctx.moveTo(pl.x-pl.r,pl.y);ctx.lineTo(pl.x-pl.r*.7,pl.y-h);ctx.lineTo(pl.x,pl.y-h-26);ctx.lineTo(pl.x+pl.r*.7,pl.y-h);ctx.lineTo(pl.x+pl.r,pl.y);ctx.closePath();ctx.fill();ctx.strokeStyle='#fff';ctx.lineWidth=1.5;ctx.stroke();}
 // 絕對零度：畫出 Boss 的視線
 const b=G.boss;if(b.cast&&b.cast.kind==='zero'){for(const u of alive()){const ok=blocked(b,u);ctx.strokeStyle=ok?'rgba(120,255,160,.5)':'rgba(255,40,40,.7)';ctx.lineWidth=2;ctx.setLineDash([8,6]);ctx.beginPath();ctx.moveTo(b.x,b.y);ctx.lineTo(u.x,u.y);ctx.stroke();ctx.setLineDash([]);}}
}
function drawTrainingDummy(u){
 ctx.save();ctx.translate(u.x,u.y);
 ctx.fillStyle='rgba(0,0,0,.4)';ctx.beginPath();ctx.ellipse(0,27,34,11,0,0,7);ctx.fill();
 ctx.fillStyle=u.flash>0?'#fff':'#684226';ctx.strokeStyle='#2b1a10';ctx.lineWidth=3;
 ctx.fillRect(-8,-23,16,50);ctx.strokeRect(-8,-23,16,50);
 ctx.fillStyle='#a57a48';ctx.strokeStyle='#4a3320';ctx.lineWidth=2;
 ctx.beginPath();ctx.ellipse(0,-18,31,20,0,0,7);ctx.fill();ctx.stroke();
 ctx.strokeStyle='#cfaa70';ctx.lineWidth=4;
 for(let i=-2;i<=2;i++){ctx.beginPath();ctx.moveTo(i*11,-33);ctx.lineTo(i*8,0);ctx.stroke();}
 ctx.beginPath();ctx.moveTo(-25,-24);ctx.lineTo(24,-9);ctx.moveTo(-24,-8);ctx.lineTo(24,-28);ctx.stroke();
 ctx.fillStyle='#f3d9a1';ctx.font='bold 12px sans-serif';ctx.textAlign='center';ctx.fillText('教官',0,-44);
 ctx.restore();
}
function drawBossHalo(u){
 const t=G.time,scale=1+Math.sin(t*2.5)*.035;
 ctx.save();ctx.translate(u.x,u.y-(u.fly||0)*70);ctx.rotate(-t*.22);ctx.scale(scale,scale);
 ctx.globalAlpha=.55+.15*Math.sin(t*3);ctx.strokeStyle=u.B.color;ctx.shadowColor=u.B.color;ctx.shadowBlur=15;ctx.lineWidth=2;
 ctx.beginPath();ctx.ellipse(0,u.r*.75,u.r*1.6,u.r*.55,0,0,7);ctx.stroke();
 ctx.globalAlpha=.8;ctx.lineWidth=1;ctx.beginPath();ctx.ellipse(0,u.r*.75,u.r*1.28,u.r*.42,0,0,7);ctx.stroke();
 for(let i=0;i<8;i++){const a=i*Math.PI/4;ctx.beginPath();ctx.moveTo(Math.cos(a)*u.r*1.25,u.r*.75+Math.sin(a)*u.r*.4);ctx.lineTo(Math.cos(a)*u.r*1.52,u.r*.75+Math.sin(a)*u.r*.52);ctx.stroke();}
 ctx.restore();
}
function drawUnit(u){
 if(u.dead){if(u.team===1)return;ctx.fillStyle='#444';ctx.globalAlpha=.6;ctx.beginPath();ctx.ellipse(u.x,u.y+6,u.r,u.r*.5,0,0,7);ctx.fill();ctx.globalAlpha=1;ctx.fillStyle='#aaa';ctx.font='12px sans-serif';ctx.textAlign='center';ctx.fillText('✝ '+u.name,u.x,u.y-12);return;}
 if(u.orb){const g=ctx.createRadialGradient(u.x,u.y,2,u.x,u.y,u.r+6);g.addColorStop(0,'#fdd');g.addColorStop(.4,'#e01030');g.addColorStop(1,'rgba(120,0,20,0)');ctx.fillStyle=g;ctx.beginPath();ctx.arc(u.x,u.y,u.r+6+Math.sin(G.time*8)*2,0,7);ctx.fill();
  bar(u.x-14,u.y-u.r-10,28,4,u.hp/u.maxhp,'#f46');return;}
 const fy=u.boss?(u.fly||0)*70:0;
 ctx.fillStyle='rgba(0,0,0,.35)';ctx.beginPath();ctx.ellipse(u.x,u.y+u.r*.8,u.r*(1+(u.fly||0)*.6),u.r*.45,0,0,7);ctx.fill();
 if(G.target===u){ctx.strokeStyle=u.team===0?'#3f3':'#f33';ctx.lineWidth=2.5;ctx.beginPath();ctx.ellipse(u.x,u.y+u.r*.6,u.r+8,(u.r+8)*.5,0,0,7);ctx.stroke();ctx.setLineDash([6,6]);ctx.lineDashOffset=-G.time*30;ctx.beginPath();ctx.ellipse(u.x,u.y+u.r*.6,u.r+14,(u.r+14)*.5,0,0,7);ctx.stroke();ctx.setLineDash([]);}
 if(u.boss){
  if(u.untarget&&u.B.id==='vamp'){ // bat swarm
   for(let i=0;i<26;i++){const a=G.time*(1.5+i%3*.4)+i*.9,r=30+(i*13)%60,x=u.x+Math.cos(a)*r,y=u.y+Math.sin(a*1.3)*r*.6-10;const fl=Math.sin(G.time*20+i)*5;ctx.fillStyle=i%4?'#2a0820':'#801030';ctx.beginPath();ctx.moveTo(x,y);ctx.lineTo(x-10,y-4-fl);ctx.lineTo(x-4,y+2);ctx.lineTo(x,y+4);ctx.lineTo(x+4,y+2);ctx.lineTo(x+10,y-4-fl);ctx.closePath();ctx.fill();}
  }else if(u.dummy){if(!window.IBBattle3D||!window.IBBattle3D.ready)drawTrainingDummy(u);}else if(!window.IBBattle3D||!window.IBBattle3D.ready){
   drawBossHalo(u);
   const drawn=window.IBArt&&window.IBArt.drawQueen(ctx,u.B.id,u.x,u.y-fy,164,244,{time:G.time,flip:Math.cos(u.face||0)<0,flash:u.flash});
   if(!drawn)drawBossBody(u,ctx,G.time,1);
  }
  if(u.cast){ctx.strokeStyle=u.cast.inter?`rgba(255,215,0,${.5+.5*Math.sin(G.time*12)})`:`rgba(255,40,40,${.5+.5*Math.sin(G.time*12)})`;ctx.lineWidth=4;ctx.beginPath();ctx.arc(u.x,u.y-fy,u.r+18+Math.sin(G.time*8)*4,0,7);ctx.stroke();}
  if(u.stun>0){ctx.fillStyle='#ff0';for(let i=0;i<3;i++){const a=G.time*5+i*2.1;ctx.beginPath();ctx.arc(u.x+Math.cos(a)*25,u.y-u.r-40+Math.sin(a)*6,4,0,7);ctx.fill();}}
  drawBossOverhead(u);return;
 }
 ctx.save();ctx.translate(u.x,u.y);
 if(u.add){if(!window.IBBattle3D||!window.IBBattle3D.ready){ctx.fillStyle=u.flash>0?'#fff':'#a5521e';ctx.beginPath();ctx.arc(0,0,u.r,0,7);ctx.fill();ctx.strokeStyle='#300';ctx.lineWidth=2;ctx.stroke();
  ctx.rotate(u.face);ctx.fillStyle='#7a3510';for(const s of[-1,1]){ctx.beginPath();ctx.moveTo(-4,s*8);ctx.lineTo(-22,s*24);ctx.lineTo(-10,s*6);ctx.fill();}
  ctx.fillStyle='#c86a2a';ctx.beginPath();ctx.moveTo(u.r-2,-6);ctx.lineTo(u.r+12,0);ctx.lineTo(u.r-2,6);ctx.fill();ctx.fillStyle='#ff0';ctx.fillRect(6,-6,3,3);ctx.fillRect(6,3,3,3);
  if(u.swing>0){ctx.strokeStyle='#fa6';ctx.lineWidth=3;ctx.beginPath();ctx.arc(0,0,u.r+10,-1+u.swing*4,u.swing*4);ctx.stroke();}
  ctx.restore();}bar(u.x-22,u.y-u.r-12,44,5,u.hp/u.maxhp,'#e33');ctx.fillStyle='#fca';ctx.font='11px sans-serif';ctx.textAlign='center';ctx.fillText('小龍人',u.x,u.y-u.r-16);return;}
 const bear=hasBuff(u,'bear'),r=bear?u.r*1.5:u.r;
 const detailed=!!(window.IBArt&&(u.player||u.ai));
 if(window.IBBattle3D&&window.IBBattle3D.ready){}
 else if(detailed)window.IBArt.drawClass(ctx,u.cls||(u.ai==='dps'?'frost':'warrior'),0,0,u.r,G.time,{bear,flash:u.flash>0,flip:Math.cos(u.face||0)<0});
 else{
  ctx.fillStyle=u.flash>0?'#fff':(bear?'#7a4a22':u.color);ctx.beginPath();ctx.arc(0,0,r,0,7);ctx.fill();ctx.strokeStyle='#000';ctx.lineWidth=2;ctx.stroke();
  if(bear){ctx.fillStyle='#7a4a22';ctx.beginPath();ctx.arc(-r*.7,-r*.7,r*.35,0,7);ctx.arc(r*.7,-r*.7,r*.35,0,7);ctx.fill();}
  ctx.rotate(u.face||0);ctx.fillStyle='#000';ctx.beginPath();ctx.arc(r*.5,-r*.3,2.5,0,7);ctx.arc(r*.5,r*.3,2.5,0,7);ctx.fill();
  if(u.swing>0){ctx.strokeStyle='#fff';ctx.lineWidth=3;ctx.beginPath();ctx.arc(0,0,r+12,-1+u.swing*4,0+u.swing*4);ctx.stroke();}
  ctx.rotate(-(u.face||0));
 }
 if(u.player){ctx.fillStyle='#fff';ctx.font='bold 11px sans-serif';ctx.textAlign='center';ctx.fillText('▼',0,-r-24);}
 if(hasBuff(u,'bubble')){const a=.35+.15*Math.sin(G.time*10);ctx.fillStyle=`rgba(255,215,0,${a*.5})`;ctx.strokeStyle=`rgba(255,230,80,${a+.3})`;ctx.lineWidth=3;ctx.beginPath();ctx.arc(0,0,r+12,0,7);ctx.fill();ctx.stroke();}
 if(hasBuff(u,'icearmor')){ctx.strokeStyle='rgba(160,230,255,.7)';ctx.lineWidth=2;ctx.beginPath();ctx.arc(0,0,r+6,0,7);ctx.stroke();}
 if(hasBuff(u,'wall')){ctx.strokeStyle='#aaf';ctx.lineWidth=4;ctx.beginPath();ctx.arc(0,0,r+5,-1,1);ctx.stroke();}
 if(hasBuff(u,'frozen')){ctx.fillStyle='rgba(180,240,255,.55)';ctx.strokeStyle='#fff';ctx.lineWidth=2;ctx.beginPath();for(let k=0;k<6;k++){const a=k/6*6.28;ctx.lineTo(Math.cos(a)*(r+9),Math.sin(a)*(r+9));}ctx.closePath();ctx.fill();ctx.stroke();}
 const br=hasBuff(u,'brand');if(br){ctx.strokeStyle=`rgba(255,120,0,${.6+.4*Math.sin(G.time*14)})`;ctx.lineWidth=3;ctx.beginPath();ctx.arc(0,0,62,0,7);ctx.stroke();ctx.fillStyle='#fb4';ctx.font='bold 14px sans-serif';ctx.textAlign='center';ctx.fillText('🔥'+br.t.toFixed(1),0,-r-36);}
 const cd=hasBuff(u,'cold');if(cd){ctx.fillStyle='#bff';ctx.font='bold 12px sans-serif';ctx.textAlign='center';ctx.strokeStyle='#000';ctx.lineWidth=3;ctx.strokeText('❄'+cd.stacks,r+10,-r);ctx.fillText('❄'+cd.stacks,r+10,-r);}
 ctx.restore();
 const overhead=window.IBBattle3D&&window.IBBattle3D.ready?Math.max(u.r+24,82):(detailed?u.r*2.7:u.r+16),w=44;bar(u.x-w/2,u.y-overhead,w,5,u.hp/maxHp(u),'#3c3');ctx.fillStyle='#ddd';ctx.font='11px sans-serif';ctx.textAlign='center';if(!u.player)ctx.fillText(u.name,u.x,u.y-(window.IBBattle3D&&window.IBBattle3D.ready?overhead+4:(detailed?u.r*2.95:u.r+20)));
}
function drawBossOverhead(b){const fy=(b.fly||0)*70,w=190,x=b.x-w/2,threeD=!!(window.IBBattle3D&&window.IBBattle3D.ready),offset=threeD?(b.dummy?b.r+62:138):(!b.dummy&&window.IBArt?274:b.r+62+(b.B.id==='dragon'?20:0));let y=b.y-fy-offset;y=Math.max(y,70);
 ctx.fillStyle='rgba(0,0,0,.6)';rr(x-6,y-20,w+12,b.cast?66:46,6);ctx.fill();
 ctx.fillStyle=b.B.color;ctx.font='bold 13px sans-serif';ctx.textAlign='center';ctx.fillText(b.name+(b.untarget?'（無法選取）':''),b.x,y-6);
 bar(x,y,w,12,b.hp/b.maxhp,'#d22','#300');ctx.fillStyle='#fff';ctx.font='bold 10px sans-serif';ctx.fillText(`${Math.ceil(b.hp).toLocaleString()}  ${(b.hp/b.maxhp*100).toFixed(1)}%`,b.x,y+10);
 const rg=b.rage>=85;bar(x,y+15,w,7,b.rage/100,rg?(Math.sin(G.time*10)>0?'#f0f':'#a3f'):'#8a3cff','#102');ctx.fillStyle='#ddd';ctx.font='9px sans-serif';ctx.textAlign='left';ctx.fillText('怒氣 '+Math.floor(b.rage),x+w+4,y+22);
 if(b.cast){const c=b.cast,col=c.inter?'#f5c518':'#e02424';bar(x,y+26,w,14,c.t/c.dur,col,'#221');ctx.strokeStyle=col;ctx.lineWidth=2;ctx.strokeRect(x-1,y+25,w+2,16);
  ctx.fillStyle=c.inter?'#000':'#fff';ctx.font='bold 11px sans-serif';ctx.textAlign='center';ctx.fillText(`${c.name}  ${(c.dur-c.t).toFixed(1)}s`,b.x,y+37);
  ctx.fillStyle=c.inter?'#ffe066':'#ff6b6b';ctx.font='bold 10px sans-serif';ctx.fillText(c.inter?'可打斷！':'無法打斷－走位/空白鍵',b.x,y+52);}
}
function drawProjectile(q){
 ctx.save();
 if(q.trail&&q.trail.length>1){ctx.globalAlpha=.72;ctx.strokeStyle=q.col;ctx.lineWidth=Math.max(2,q.size*.7);ctx.lineCap='round';ctx.beginPath();q.trail.forEach((point,i)=>i?ctx.lineTo(point.x,point.y):ctx.moveTo(point.x,point.y));ctx.lineTo(q.x,q.y);ctx.stroke();}
 ctx.translate(q.x,q.y);
 const type=q.type||'orb',s=q.size||6;
 ctx.shadowColor=q.col||'#fff';ctx.shadowBlur=type==='holy'?16:10;
 if(type==='ice'||type==='blood'){
  const previous=q.trail&&q.trail.length?q.trail[q.trail.length-1]:{x:q.x-1,y:q.y};
  ctx.rotate(Math.atan2(q.y-previous.y,q.x-previous.x));
  ctx.fillStyle=type==='ice'?'#dff':'#e83a56';ctx.beginPath();ctx.moveTo(s*1.9,0);ctx.lineTo(0,-s*.7);ctx.lineTo(-s*1.3,0);ctx.lineTo(0,s*.7);ctx.closePath();ctx.fill();
  ctx.fillStyle='#fff';ctx.beginPath();ctx.moveTo(s*1.2,0);ctx.lineTo(0,-s*.25);ctx.lineTo(0,s*.25);ctx.closePath();ctx.fill();
 }else if(type==='holy'){
  ctx.fillStyle='#fff4a8';ctx.beginPath();ctx.arc(0,0,s,0,Math.PI*2);ctx.fill();
  ctx.strokeStyle='#fff';ctx.lineWidth=2;ctx.beginPath();ctx.moveTo(-s*1.7,0);ctx.lineTo(s*1.7,0);ctx.moveTo(0,-s*1.7);ctx.lineTo(0,s*1.7);ctx.stroke();
 }else if(type==='nature'){
  ctx.rotate(G.time*5);ctx.fillStyle='#9df18a';ctx.beginPath();ctx.moveTo(0,-s*1.4);ctx.lineTo(s*.5,-s*.4);ctx.lineTo(s*1.4,0);ctx.lineTo(s*.5,s*.4);ctx.lineTo(0,s*1.4);ctx.lineTo(-s*.5,s*.4);ctx.lineTo(-s*1.4,0);ctx.lineTo(-s*.5,-s*.4);ctx.closePath();ctx.fill();
 }else{
  const gradient=ctx.createRadialGradient(-s*.35,-s*.35,1,0,0,s*1.4);
  gradient.addColorStop(0,'#fff7c0');gradient.addColorStop(.35,q.col||'#f80');gradient.addColorStop(1,'rgba(100,10,0,.15)');
  ctx.fillStyle=gradient;ctx.beginPath();ctx.arc(0,0,s*1.35,0,Math.PI*2);ctx.fill();
 }
 ctx.restore();
}
let skillRects=[];
function skillHit(x,y){for(const r of skillRects)if(x>r.x&&x<r.x+r.s&&y>r.y&&y<r.y+r.s)return r.i;return -1;}
function drawUI(){
 const p=G.p,b=G.boss,s=56,gap=8,n=5,tw=n*s+(n-1)*gap,bx=W/2-tw/2,by=H-s-34;
 ctx.fillStyle='rgba(15,12,8,.9)';rr(bx-250,by-40,tw+500,s+70,10);ctx.fill();ctx.strokeStyle='#8a6d3b';ctx.lineWidth=2;ctx.stroke();
 const mh=maxHp(p);bar(bx-240,by-28,220,20,p.hp/mh,'#2b2');bar(bx-240,by,220,16,p.mana/p.maxMana,G.cls==='warrior'?'#c22':'#36f','#002');
 ctx.fillStyle='#fff';ctx.font='bold 13px sans-serif';ctx.textAlign='center';ctx.fillText(`${Math.ceil(p.hp)} / ${Math.round(mh)}`,bx-130,by-13);ctx.font='12px sans-serif';ctx.fillText(`${G.cls==='warrior'?'怒氣':'法力'} ${Math.floor(p.mana)} / ${p.maxMana}`,bx-130,by+12);
 ctx.textAlign='left';ctx.fillStyle=G.C.color;ctx.font='bold 14px sans-serif';ctx.fillText(G.C.name,bx-240,by+36);
 drawBuffRow(p,bx-190,by+22,22);
 skillRects=[];let hover=null;
 for(let i=0;i<n;i++){const sk=i===4?SPACE:G.C.skills[i],x=bx+i*(s+gap);skillRects.push({x,y:by,s,i});
  drawIcon(sk.n,x,by,s);
  const cd=p.cds[i];if(cd>0){ctx.save();ctx.beginPath();ctx.rect(x,by,s,s);ctx.clip();ctx.fillStyle='rgba(0,0,0,.65)';ctx.beginPath();ctx.moveTo(x+s/2,by+s/2);ctx.arc(x+s/2,by+s/2,s,-Math.PI/2,-Math.PI/2+Math.PI*2*(cd/sk.cd));ctx.closePath();ctx.fill();ctx.restore();
   ctx.fillStyle='#fff';ctx.font='bold 20px sans-serif';ctx.textAlign='center';ctx.fillText(cd>=1?Math.ceil(cd):cd.toFixed(1),x+s/2,by+s/2+7);}
  if(p.mana<sk.cost){ctx.fillStyle='rgba(30,30,90,.6)';ctx.fillRect(x,by,s,s);}
  const interK=i===2&&(b.cast&&b.cast.inter);
  ctx.strokeStyle=interK&&Math.sin(G.time*14)>0?'#ff0':(p.cast&&p.cast.i===i||p.channel&&p.channel.i===i?'#ff0':'#c9a45a');ctx.lineWidth=interK?4:2;ctx.strokeRect(x,by,s,s);
  ctx.fillStyle='#fff';ctx.font='bold 12px sans-serif';ctx.textAlign='left';ctx.fillText(sk.k,x+3,by+13);
  if(sk.cost){ctx.textAlign='right';ctx.fillStyle=p.mana<sk.cost?'#f66':'#8cf';ctx.fillText(sk.cost,x+s-3,by+s-4);}
  ctx.textAlign='center';ctx.fillStyle='#ccc';ctx.font='11px sans-serif';ctx.fillText(sk.n,x+s/2,by+s+14);
  if(mouse.x>x&&mouse.x<x+s&&mouse.y>by&&mouse.y<by+s)hover=sk;
 }
 if(hover){const t=`${hover.n}  （冷卻 ${hover.cd}s${hover.cost?'，消耗 '+hover.cost:''}）`,t2=hover.d;ctx.font='13px sans-serif';const w=Math.max(ctx.measureText(t).width,ctx.measureText(t2).width)+20;const x=clamp(mouse.x-w/2,5,W-w-5);ctx.fillStyle='rgba(0,0,0,.9)';rr(x,by-100,w,48,6);ctx.fill();ctx.strokeStyle='#c9a45a';ctx.stroke();ctx.fillStyle='#ffd';ctx.textAlign='left';ctx.fillText(t,x+10,by-80);ctx.fillStyle='#ccc';ctx.fillText(t2,x+10,by-62);}
 G.rangeSkill=hover||(G.rangeSkillUntil>G.time?G.rangeSkill:null);
 // stats
 const win=Math.max(1,G.time),sum=(a,f)=>a.reduce((s,x)=>s+(f(x)?x.a:0),0);
 const my=sum(G.dmgLog,x=>x.src===0&&x.t>G.time-10)/Math.min(10,win),ally=sum(G.dmgLog,x=>x.src===1&&x.t>G.time-10)/Math.min(10,win),hl=sum(G.healLog,x=>x.t>G.time-10)/Math.min(10,win);
 ctx.fillStyle='rgba(0,0,0,.65)';rr(bx+tw+20,by-30,220,96,8);ctx.fill();
 ctx.textAlign='left';ctx.fillStyle='#fc6';ctx.font='bold 13px sans-serif';const tt=Math.floor(G.time);ctx.fillText(`戰鬥 ${Math.floor(tt/60)}:${String(tt%60).padStart(2,'0')}`,bx+tw+30,by-12);
 ctx.font='12.5px sans-serif';ctx.fillStyle='#fff';ctx.fillText(`你的 DPS（10秒）：${Math.round(my)}`,bx+tw+30,by+6);
 if(G.allies.length)ctx.fillText(`隊友 DPS：${Math.round(ally)}`,bx+tw+30,by+24);
 ctx.fillStyle='#8f8';ctx.fillText(`你的 HPS：${Math.round(hl)}`,bx+tw+30,by+42);
 ctx.fillStyle='#f9a';ctx.fillText(`Boss 怒氣：${Math.floor(b.rage)} / 100`,bx+tw+30,by+60);
 // target frame
 const t=G.target;if(t&&!t.orb){const fx=20,fy=20;ctx.fillStyle='rgba(0,0,0,.7)';rr(fx,fy,300,t.boss?92:70,8);ctx.fill();ctx.strokeStyle=t.team===0?'#3a3':'#a33';ctx.stroke();
  ctx.fillStyle=t.team===0?'#8f8':'#f88';ctx.font='bold 15px sans-serif';ctx.textAlign='left';ctx.fillText(t.name,fx+10,fy+20);
  bar(fx+10,fy+28,280,16,t.dead?0:t.hp/maxHp(t),'#2b2');ctx.fillStyle='#fff';ctx.font='12px sans-serif';ctx.textAlign='center';ctx.fillText(t.dead?'陣亡':`${Math.ceil(t.hp)} / ${Math.round(maxHp(t))} (${(t.hp/maxHp(t)*100).toFixed(1)}%)`,fx+150,fy+41);
  drawBuffRow(t,fx+10,fy+48,20);
  if(t.boss){const at=aggroTarget();ctx.textAlign='left';ctx.fillStyle='#ccc';ctx.fillText('仇恨目標：'+(at?at.name:'無'),fx+10,fy+84);}}
 // top boss bar
 {const w=Math.min(520,W-760),x=W/2-w/2;if(w>150){bar(x,30,w,14,b.hp/b.maxhp,'#b22');ctx.fillStyle=G.B.color;ctx.font='bold 13px sans-serif';ctx.textAlign='center';ctx.fillText(`${G.B.name}  ${Math.ceil(b.hp).toLocaleString()} / ${b.maxhp.toLocaleString()}`,W/2,24);}}
 const pc=p.cast||p.channel;if(pc){const w=240,x=W/2-w/2,y=by-70;bar(x,y,w,16,p.channel?1-pc.t/pc.dur:pc.t/pc.dur,p.channel?'#6c6':'#fb3','#220');ctx.fillStyle='#000';ctx.font='bold 12px sans-serif';ctx.textAlign='center';ctx.fillText(`${pc.name} ${(pc.dur-pc.t).toFixed(1)}s`,W/2,y+12);}
 if(G.allies.length){let y=130;for(const u of [p,...G.allies]){ctx.fillStyle=G.target===u?'rgba(60,120,60,.8)':'rgba(0,0,0,.6)';rr(20,y,220,40,6);ctx.fill();ctx.fillStyle=u.color;ctx.font='bold 12px sans-serif';ctx.textAlign='left';ctx.fillText(u.name,28,y+14);bar(28,y+19,204,12,u.dead?0:u.hp/maxHp(u),'#2b2');drawBuffRow(u,110,y+2,15);u._frame={x:20,y,w:220,h:40};y+=46;}}
 if(G.msg){ctx.globalAlpha=Math.min(1,G.msg.life*2);ctx.fillStyle='#f33';ctx.font='bold 20px sans-serif';ctx.textAlign='center';ctx.fillText(G.msg.t,W/2,H/2-200);ctx.globalAlpha=1;}
 if(G.flashI&&G.flashI.txt){const f=G.flashI.t/.5;ctx.globalAlpha=Math.min(1,f*1.5);ctx.font=`bold ${Math.round(40+(1-f)*20)}px sans-serif`;ctx.textAlign='center';ctx.lineWidth=5;ctx.strokeStyle='#000';ctx.strokeText(G.flashI.txt,W/2,110);ctx.fillStyle='#ffef5a';ctx.fillText(G.flashI.txt,W/2,110);ctx.globalAlpha=1;}
 if(hasBuff(p,'frozen')){ctx.fillStyle='rgba(150,220,255,.12)';ctx.fillRect(0,0,W,H);ctx.fillStyle='#bff';ctx.font='bold 28px sans-serif';ctx.textAlign='center';ctx.fillText('冰凍中！'+(G.cls==='priest'?'（E 驅散自己）':''),W/2,H/2-160);}
 if(G.tutorial)drawTutorialGuide();
 ctx.fillStyle='#889';ctx.font='12px sans-serif';ctx.textAlign='right';ctx.fillText('右鍵移動 · 左鍵選取 · Q W E R 空白鍵 · 黃條可打斷 / 紅條請閃避',W-12,H-8);
}
function drawTutorialGuide(){
 const t=G.tutorial;
 if(t.complete){
  const w=Math.min(500,W-32),h=112,x=(W-w)/2,y=H*.37;
  ctx.fillStyle='rgba(7,10,16,.94)';rr(x,y,w,h,12);ctx.fill();ctx.strokeStyle='#f4c542';ctx.lineWidth=2;ctx.stroke();
  ctx.fillStyle='#f4c542';ctx.textAlign='center';ctx.font='bold 25px sans-serif';ctx.fillText('完成實戰訓練！',W/2,y+43);
  ctx.fillStyle='#e2d9c5';ctx.font='14px sans-serif';ctx.fillText('做得好，冒險者。即將返回遊戲大廳…',W/2,y+75);
  return;
 }
 const steps=['移動走位','鎖定與施法','打斷黃色讀條','抵禦紅色大招'];
 const instructions=[
  '使用滑鼠右鍵，移動到場地上的綠色光圈。',
  t.message||'左鍵鎖定教官，再按 Q 施放職業技能。',
  '讀條結束前按 E 打斷黃色施法；錯過則重播。',
  '紅色讀條結束前按 Space 開啟 5 秒無敵。'
 ];
 const w=Math.min(600,W-28),h=84,x=(W-w)/2,y=68;
 ctx.fillStyle='rgba(7,10,16,.88)';rr(x,y,w,h,9);ctx.fill();ctx.strokeStyle=t.step===3?'#f5c518':t.step===4?'#e34242':'#8c7544';ctx.lineWidth=1.5;ctx.stroke();
 ctx.textAlign='left';ctx.fillStyle='#f4c542';ctx.font='bold 13px sans-serif';ctx.fillText('新手實戰教學 · '+String(t.step).padStart(2,'0')+' / 04　'+steps[t.step-1],x+16,y+24);
 ctx.fillStyle='#eee6d4';ctx.font='13px sans-serif';ctx.fillText(instructions[t.step-1],x+16,y+51);
 ctx.fillStyle='#8790a0';ctx.font='10px sans-serif';ctx.fillText('使用目前選定職業：'+G.C.name,x+16,y+70);
}
function drawBuffRow(u,x,y,s){let i=0;for(const bf of u.buffs){const xx=x+i*(s+3);drawIcon(bf.icon,xx,y,s);ctx.strokeStyle=bf.debuff?'#f33':'#3f3';ctx.lineWidth=1.5;ctx.strokeRect(xx,y,s,s);ctx.fillStyle='#fff';ctx.font=`bold ${Math.max(9,s*.45)}px sans-serif`;ctx.textAlign='center';ctx.strokeStyle='#000';ctx.lineWidth=3;const tx=bf.stacks?'×'+bf.stacks:Math.ceil(bf.t);ctx.strokeText(tx,xx+s/2,y+s-2);ctx.fillText(tx,xx+s/2,y+s-2);i++;}}
function draw(dt){
 ctx.clearRect(0,0,W,H);ctx.save();if(shake>0){ctx.translate(rnd(-shake,shake),rnd(-shake,shake));shake=Math.max(0,shake-dt*40);}
 if(!window.IBBattle3D||!window.IBBattle3D.ready)drawArena();drawZones();
 if(G.tutorial&&G.tutorial.step===1){const s=G.tutorial.spot,pulse=1+Math.sin(G.time*4)*.08;ctx.save();ctx.fillStyle='rgba(80,255,110,.14)';ctx.strokeStyle='rgba(110,255,135,.95)';ctx.lineWidth=3;ctx.shadowColor='#65ff81';ctx.shadowBlur=22;ctx.beginPath();ctx.ellipse(s.x,s.y,52*pulse,27*pulse,0,0,7);ctx.fill();ctx.stroke();ctx.restore();}
 if(G.marker){const m=G.marker,f=m.t/.6;ctx.strokeStyle=`rgba(80,255,80,${1-f})`;ctx.lineWidth=2;ctx.beginPath();ctx.ellipse(m.x,m.y,18*(1-f)+4,9*(1-f)+2,0,0,7);ctx.stroke();}
 const sorted=[...G.units].sort((a,b)=>a.y-b.y);for(const u of sorted)if(!u.boss)drawUnit(u);if(!G.boss.dead)drawUnit(G.boss);
 for(const q of projs.concat(G.remoteProjs||[]))drawProjectile(q);
 for(let i=slashes.length-1;i>=0;i--){const slash=slashes[i];slash.t-=dt;if(slash.t<=0){slashes.splice(i,1);continue;}ctx.save();ctx.translate(slash.x,slash.y);ctx.rotate(slash.angle);ctx.globalAlpha=slash.t/.22;ctx.strokeStyle=slash.color;ctx.shadowColor=slash.color;ctx.shadowBlur=12;ctx.lineWidth=slash.type==='claw'?4:6;
  for(let n=0;n<(slash.type==='claw'?2:1);n++){ctx.beginPath();if(slash.type==='claw')ctx.arc(0,0,25+n*9,-.85+n*.55,.85+n*.55);else ctx.arc(0,0,31,-1.05,.8);ctx.stroke();}ctx.restore();}
 for(let i=beams.length-1;i>=0;i--){const bm=beams[i];bm.t-=dt;if(bm.t<=0){beams.splice(i,1);continue;}ctx.strokeStyle=bm.col;ctx.globalAlpha=bm.t/.3;ctx.lineWidth=6;ctx.beginPath();ctx.moveTo(bm.a.x,bm.a.y);ctx.lineTo(bm.b.x,bm.b.y);ctx.stroke();ctx.globalAlpha=1;}
 for(let i=rings.length-1;i>=0;i--){const r=rings[i];r.t+=dt;if(r.t>.4){rings.splice(i,1);continue;}ctx.strokeStyle=r.col;ctx.globalAlpha=1-r.t/.4;ctx.lineWidth=5;ctx.beginPath();ctx.arc(r.x,r.y,r.r*Math.min(1,r.t/.25),0,7);ctx.stroke();ctx.globalAlpha=1;}
 ctx.globalCompositeOperation='lighter';
 for(let i=parts.length-1;i>=0;i--){const q=parts[i];q.life-=dt;if(q.life<=0){parts[i]=parts[parts.length-1];parts.pop();continue;}q.x+=q.vx*dt;q.y+=q.vy*dt;q.vx*=.96;q.vy*=.96;ctx.globalAlpha=q.life/q.ml;ctx.fillStyle=q.col;ctx.fillRect(q.x-q.size/2,q.y-q.size/2,q.size,q.size);}
 ctx.globalCompositeOperation='source-over';ctx.globalAlpha=1;
 ctx.textAlign='center';for(let i=floats.length-1;i>=0;i--){const f=floats[i];f.t+=dt;if(f.t>1.1){floats.splice(i,1);continue;}const sc=f.big?1+Math.max(0,.3-f.t)*3:1;ctx.globalAlpha=Math.min(1,(1.1-f.t)*2);ctx.font=`bold ${Math.round((f.big?26:16)*sc)}px sans-serif`;ctx.lineWidth=3;ctx.strokeStyle='#000';const y=f.y-f.t*50;ctx.strokeText(f.txt,f.x,y);ctx.fillStyle=f.col;ctx.fillText(f.txt,f.x,y);}
 ctx.globalAlpha=1;ctx.restore();
 if(!window.IBBattle3D||!window.IBBattle3D.ready)drawRangePreview();
 drawUI();
 if(window.IBBattle3D&&window.IBBattle3D.ready){
  try{window.IBBattle3D.update(G,dt);}catch(err){console.error(err);}
  try{window.IBBattle3D.render();}catch(err){console.error(err);}
 }
}
function drawRangePreview(){
 if(!rangeEnabled||!G||G.p.dead)return;
 const p=G.p;
 function circle(radius,color,fill){
  ctx.beginPath();ctx.arc(p.x,p.y,radius,0,Math.PI*2);ctx.fillStyle=fill;ctx.fill();ctx.strokeStyle=color;ctx.lineWidth=2;ctx.stroke();
 }
 circle(p.range||80,'rgba(125,228,255,.55)','rgba(80,190,255,.08)');
 const skill=G.rangeSkill;if(!skill)return;
 const range=Math.max(70,Number(skill.range)||(skill.n==='冰霜爆擊'?200:180));
 if(skill.n==='龍息術'){
  ctx.beginPath();ctx.moveTo(p.x,p.y);ctx.arc(p.x,p.y,range,p.face-.46,p.face+.46);ctx.closePath();
  ctx.fillStyle='rgba(255,100,42,.2)';ctx.fill();ctx.strokeStyle='rgba(255,180,80,.8)';ctx.stroke();
 }else circle(range,'rgba(255,212,92,.65)','rgba(255,190,60,.08)');
}
let last=performance.now(),speedMul=1;
function loop(now){const dt=Math.min(.05,(now-last)/1000);last=now;
 if(G){for(let k=0;k<speedMul;k++)update(dt);draw(dt);}else if(window.IBBattle3D&&window.IBBattle3D.ready&&document.body.classList.contains('in-battle')){ctx.clearRect(0,0,W,H);}else{ctx.fillStyle='#000';ctx.fillRect(0,0,W,H);}
 requestAnimationFrame(loop);}
requestAnimationFrame(loop);
// 測試用掛鉤
window.__startGame=startGame;window.__useSkill=useSkill;window.__G=()=>G;window.__speed=v=>speedMul=v;
window.__projectiles=()=>projs;
window.__attackVisual=remoteAttackVisual;
window.__setClass=key=>{if(CLASSES[key])selCls=key;};
window.IBGame={classes:CLASSES,bosses:BOSSES,space:SPACE,getProgress:getProg,getBestTimes:getBestTimes,recordBestTime:recordBestTime,startGame:startGame,startTutorial:startTutorial,setClass:key=>{if(CLASSES[key])selCls=key;}};
