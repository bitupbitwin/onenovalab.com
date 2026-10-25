// Read-only probes of actual source. No network, credentials, production writes or app changes.
// Run from the repository: node docs/audit/product-logic-probes-2026-10-24.cjs
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const { createRequire } = require('node:module');
const root = path.resolve(__dirname, '../..');
const web = path.join(root, 'apps/portal-web');
const req = createRequire(path.join(web, 'package.json'));
const ts = req('typescript');
const results = [];
const read = p => fs.readFileSync(path.isAbsolute(p) ? p : path.join(root, p), 'utf8');
function check(name, ok, details) {
  results.push({ name, status: ok ? 'PASS' : 'FAIL', details });
}
function bug(name, reproduced, details) {
  results.push({ name, status: reproduced ? 'BUG_REPRODUCED' : 'NOT_REPRODUCED', details });
}
function loadTs(p, stubs = {}, transform = x => x) {
  const file = path.isAbsolute(p) ? p : path.join(root, p);
  const output = ts.transpileModule(transform(read(file)), {
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022, jsx: ts.JsxEmit.ReactJSX },
    fileName: file,
  }).outputText;
  const context = { exports: {}, require: id => id in stubs ? stubs[id] : id.startsWith('@/') ? loadTs(path.join(web,'src',id.slice(2)+'.ts')).exports : createRequire(file)(id), console, setTimeout, clearTimeout, Blob };
  vm.runInNewContext(output, context, { filename: file });
  return context;
}
function scripts(p) { return [...read(p).matchAll(/<script\b[^>]*>([\s\S]*?)<\/script>/g)].map(m => m[1]).filter(s => s.trim()); }
function domContext() {
  const elements = new Map(), listeners = {}, timers = [], store = new Map();
  const element = id => {
    if (!elements.has(id)) elements.set(id, { innerHTML: '', textContent: '', style: { setProperty() {} }, setAttribute() {}, querySelectorAll: () => [], querySelector: () => null, addEventListener() {}, scrollIntoView() {}, classList: {add(){},remove(){}} });
    return elements.get(id);
  };
  return {
    document: { getElementById: element, querySelectorAll: () => [], addEventListener: (n, f) => listeners[n] = f, documentElement: element('html'), body: element('body') },
    window: { scrollTo() {}, scrollY: 0 },
    localStorage: { getItem: k => store.get(k) ?? null, setItem: (k,v) => store.set(k,v), removeItem: k => store.delete(k) },
    setTimeout: f => (timers.push(f), timers.length), clearTimeout() {}, setInterval: () => 1, clearInterval() {},
    console, timers, elements, listeners, store,
  };
}
function component(p, injected, stubs) {
  const values = [], effects = []; let cursor = 0;
  const react = { createContext:()=>({Provider(){}}),useState(init) { const i = cursor++; if (!(i in values)) values[i] = typeof init === 'function' ? init() : init; return [values[i], v => values[i] = typeof v === 'function' ? v(values[i]) : v]; }, useEffect(fn) { effects.push(fn); }, useCallback: f => f, useMemo: f => f(), useRef: v => ({current:v}) };
  const messages = loadTs('apps/portal-web/src/messages/zh-CN.ts').exports;
  const c = loadTs(p, { react, 'react/jsx-runtime': {jsx(){},jsxs(){}}, '@/messages/zh-CN': messages, ...stubs }, s => s.replace(injected.marker, `${injected.code}\n${injected.marker}`));
  return { c, values, effects, render(name, props) { cursor = 0; effects.length = 0; c.exports[name](props); return c.__probe; } };
}
async function main() {
  const mortgage = loadTs('apps/portal-web/src/features/tools/mortgage-planner/calculator.ts').exports;
  const input = {principal:200000, annualRate:0.0395,termMonths:360,type:'equalPayment'};
  const bad = mortgage.compareFlushModes(input,-3000);
  const annual = mortgage.simulate({...input,prepaymentMode:'shortenTerm',prepayments:Array.from({length:30},(_,i)=>({atMonth:(i+1)*12,amount:-36000}))});
  bug('房贷：负公积金月缴存额变成增加贷款本金', annual.schedule[11].prepayment < 0 && annual.schedule.at(-1).balance > 0, {comparison:bad,lastBalance:annual.schedule.at(-1).balance,month12Prepayment:annual.schedule[11].prepayment});
  check('房贷：无提前还款等额本金封闭公式', Math.abs(mortgage.simulate({...input,type:'equalPrincipal'}).totalInterest - input.principal*(input.annualRate/12)*361/2)<1e-7);

  const dqPending=[];
  const dq=component('apps/portal-web/src/features/tools/deep-question/DeepQuestionTool.tsx', {marker:'  const active = categories.find',code:'globalThis.__probe={load};'}, {'./actions':{generateQuestions: args=>new Promise(resolve=>dqPending.push({args,resolve}))}});
  const dqApi=dq.render('DeepQuestionTool',{categories:[{id:'A',name:'A'},{id:'B',name:'B'}]});
  const pA=dqApi.load('A',[]), pB=dqApi.load('B',[]);
  dqPending[1].resolve({questions:['B result'],source:'local'}); await pB;
  dqPending[0].resolve({questions:['A result'],source:'local'}); await pA;
  bug('深度提问：后返回的旧分类请求覆盖新分类',dq.values[1][0]==='A result',{finalQuestions:dq.values[1]});

  const fpPending=[];
  const fp=component('apps/portal-web/src/features/tools/fresh-parents/FreshParentsTool.tsx',{marker:'  const current = questions[index];',code:'globalThis.__probe={begin,setCategory};'}, {'./actions':{startSession:args=>new Promise(resolve=>fpPending.push({args,resolve}))},'./checklists':{},'./PrepChecklist':{}});
  const props={categories:[],total:0,pending:0};
  let fpApi=fp.render('FreshParentsTool',props); const old=fpApi.begin(); fpApi.setCategory('B');
  fpApi=fp.render('FreshParentsTool',props); const newer=fpApi.begin();
  fpPending[1].resolve([{id:'B'}]); await newer; fpPending[0].resolve([{id:'A'}]); await old;
  bug('新手父母：后返回的旧题组覆盖新分类',fp.values[2][0].id==='A',{category:fp.values[1],question:fp.values[2][0].id});

  const petPending=[];
  const pet=component('apps/portal-web/src/features/tools/pet-forge/PetForgeTool.tsx',{marker:"  if (availability !== 'ready')",code:'globalThis.__probe={run,reset};'},{'./actions':{generatePetImage:()=>new Promise(resolve=>petPending.push(resolve))}});
  pet.values[0]='ready';pet.values[1]={photo:'old-photo',canonical:'old-canonical',cartoon:'old-cartoon',tries:{canonical:1,cartoon:1}};
  let petApi=pet.render('PetForgeTool');let pendingPet=petApi.run('canonical');
  petPending.shift()({ok:true,imageDataUrl:'new-canonical',triesLeft:1});await pendingPet;
  bug('宠物工坊：重生成定妆图未失效旧卡通图',pet.values[1].canonical==='new-canonical'&&pet.values[1].cartoon==='old-cartoon',pet.values[1]);
  petApi=pet.render('PetForgeTool');pendingPet=petApi.run('canonical');petApi.reset();
  petPending.shift()({ok:true,imageDataUrl:'late-result',triesLeft:0});await pendingPet;
  bug('宠物工坊：重置后旧生成请求恢复已清空草稿',pet.values[1].photo==='old-photo',pet.values[1]);

  const syncLogic=loadTs('apps/portal-web/src/features/owner/progress-sync.ts').exports;
  class OwnerApiError extends Error {constructor(){super('conflict');this.status=409;this.current={version:2,modifiedAt:'2026-10-24T10:01:00Z',data:{progress:'server-middle'}};}}
  let rejectPush;
  const sync=component('apps/portal-web/src/features/owner/ProgressSync.tsx',{marker:'  // 打开模块前',code:'globalThis.__probe={push,authed};'},{'next/link':{},'./progress-sync':syncLogic,'./api':{OwnerApiError,putProgress:()=>new Promise((_,reject)=>rejectPush=reject)}});
  const syncStore=domContext().localStorage;sync.c.window={localStorage:syncStore};
  syncStore.setItem('progress','initial');syncLogic.writeMeta(syncStore,'probe',{dirty:true,modifiedAt:'2026-10-24T10:00:00Z'});
  const syncApi=sync.render('ProgressSync',{slug:'probe',keys:['progress']});syncApi.authed.current=true;
  const pendingSync=syncApi.push();syncStore.setItem('progress','newest-local');syncLogic.writeMeta(syncStore,'probe',{dirty:true,modifiedAt:'2026-10-24T10:02:00Z'});
  rejectPush(new OwnerApiError());await pendingSync;
  bug('学习同步：409 旧请求覆盖请求期间更新的本地进度',syncStore.getItem('progress')==='server-middle'&&!syncLogic.readMeta(syncStore,'probe').dirty,{active:syncStore.getItem('progress'),meta:syncLogic.readMeta(syncStore,'probe'),backupExists:!!syncStore.getItem('onenova-sync-backup:probe')});

  const lp='apps/portal-web/public/learn-modules/lianlian/index.html';
  const l=domContext(); vm.createContext(l);
  scripts(lp).forEach(s=>vm.runInContext(s.replace(/\}\)\(\);\s*$/, 'globalThis.__probe={startGame,findMove,clickTile,connect,getG:()=>G};})();'),l));
  l.__probe.startGame(); const move=l.__probe.findMove();
  l.__probe.clickTile(move[0].r,move[0].c); l.__probe.clickTile(move[1].r,move[1].c);
  l.listeners.click({target:{closest:()=>({getAttribute:n=>n==='data-a'?'quit':null})}});
  let quitError;try{l.timers.shift()();}catch(e){quitError=e.message;}
  bug('连连看：消除动画内退出导致旧回调访问空棋盘',!!quitError,{error:quitError});
  l.__probe.startGame(); const move2=l.__probe.findMove();
  l.__probe.clickTile(move2[0].r,move2[0].c);l.__probe.clickTile(move2[1].r,move2[1].c);
  l.listeners.click({target:{closest:()=>({getAttribute:n=>n==='data-a'?'quit':null})}});
  l.__probe.startGame();l.timers.shift()();
  bug('连连看：旧消除回调污染重开的游戏',l.__probe.getG().done.length===1,{newGameDone:l.__probe.getG().done.length});
  // Compare <=2-turn reachability with an independent direction-state search.
  function reachable(g,a,b) {
    const dirs=[[1,0],[-1,0],[0,1],[0,-1]], queue=[], seen=new Map();
    dirs.forEach((_,d)=>queue.push([a.r,a.c,d,0]));
    while(queue.length) {
      const [r,c,d,t]=queue.shift();
      for(let nd=0;nd<4;nd++) {const nt=t+(nd!==d),nr=r+dirs[nd][0],nc=c+dirs[nd][1];
        if(nt>2||nr<0||nc<0||nr>=g.length||nc>=g[0].length)continue;
        if(nr===b.r&&nc===b.c)return true;
        if(g[nr][nc])continue;
        const key=`${nr},${nc},${nd}`;if((seen.get(key)??3)<=nt)continue;seen.set(key,nt);queue.push([nr,nc,nd,nt]);
      }
    }return false;
  }
  let seed=71;const random=()=>((seed=(seed*16807)%2147483647)/2147483647);
  let pathsOk=true;
  for(let n=0;n<1000;n++) {const g=Array.from({length:6},(_,r)=>Array.from({length:6},(_,c)=>(r===0||r===5||c===0||c===5)?null:random()<0.5?1:null));const a={r:1,c:1},b={r:4,c:4};g[1][1]=g[4][4]=1;if(!!l.__probe.connect(g,6,6,a,b)!==reachable(g,a,b))pathsOk=false;}
  check('连连看：1000 个棋盘两拐弯路径与独立搜索一致',pathsOk);

  for(const slug of ['geo-trainer','brand-trainer']) {
    const c=domContext();vm.createContext(c);
    const dataset=slug==='geo-trainer'?'ALLITEMS':'ALL';
    scripts(`apps/portal-web/public/learn-modules/${slug}/index.html`).forEach(s=>vm.runInContext(s.replace(/\}\)\(\);\s*$/, `globalThis.__probe={makeQ,ALLITEMS:${dataset}};})();`),c));
    let generated=0,invalid=[];
    const modes=slug==='geo-trainer'?['mix','prov','city','why2name','name2why']:['mix','b2p','p2b','b2prov'];
    for(const item of c.__probe.ALLITEMS) for(const mode of modes) {const q=c.__probe.makeQ(item,mode);if(!q)continue;generated++; const vals=q.opts.map(o=>o.v); if(!vals.includes(q.answer)||new Set(vals).size!==vals.length)invalid.push({item:item.name,mode,q});}
    check(`${slug}：所有条目的选项去重、正确答案可选`,invalid.length===0,{generated,invalid:invalid.slice(0,2)});
  }

  const dopadir=path.join(web,'public/learn-modules/dopa-drill/js');
  const skills=await import(require('node:url').pathToFileURL(path.join(dopadir,'skills.js')));
  const problems=await import(require('node:url').pathToFileURL(path.join(dopadir,'problems.js')));
  let dopaCount=0,dopaAnswers=0,dopaBad=[],dopaUnparsed=new Set();
  const evalSafe=s=>{if(!/^[\d. +\-*/()]+$/.test(s))throw Error('unsupported expression');return vm.runInNewContext(s,{}, {timeout:100});};
  const frac=s=>s.includes('と')?s.split('と').map(x=>evalSafe(x)).reduce((a,b)=>a+b,0):evalSafe(s);
  for(const skill of skills.SKILLS)for(let n=1;n<=200;n++) {
    const p=problems.makeProblem(skill.id,problems.makeRng(n));dopaCount++;
    const cellIds=new Set(p.cells.map(c=>c.id));
    if(!p.steps.length||p.steps.some(s=>!/^\d$/.test(s.digit)||!cellIds.has(s.cell)))dopaBad.push({skill:skill.id,problem:p.text,issue:'invalid digit/cell'});
    let expected,actual;
    const s=p.text.replace(/(\d+)と(\d+\/\d+)/g,'($1+$2)').replace(/(\d+\/\d+)/g,'($1)').replaceAll('＋','+').replaceAll('−','-').replaceAll('×','*').replaceAll('÷','/');
    if(/^[\d. +\-*/()]+$/.test(s)) {
      dopaAnswers++;
      expected=evalSafe(s);
      if(p.answer.includes('あまり')) {const [q,r]=p.answer.split('あまり').map(Number);actual=q+r/p.b;if(!p.b){const divisor=Number(s.split('/')[1]);actual=q+r/divisor;}}
      else actual=frac(p.answer);
      if(Math.abs(expected-actual)>1e-8)dopaBad.push({skill:skill.id,text:p.text,answer:p.answer,expected,actual});
    } else {
      let match;
      if((match=p.text.match(/^(\d+)は(\d+)と$/))) expected=+match[1]-+match[2];
      else if((match=p.text.match(/^(\d+)の(\d+)\/(\d+)$/))) expected=+match[1]*+match[2]/+match[3];
      else if((match=p.text.match(/^(\d+)を(十|百|千)の位/))) {const unit={十:10,百:100,千:1000}[match[2]];expected=Math.floor((+match[1]+unit/2)/unit)*unit;}
      else if((match=p.text.match(/^(\d+)と(\d+)の(最大公約数|最小公倍数)$/))) {
        const a=+match[1],b=+match[2];
        if(match[3]==='最大公約数') {for(let i=1;i<=Math.min(a,b);i++)if(a%i===0&&b%i===0)expected=i;}
        else {for(let i=Math.max(a,b);i<=a*b;i++)if(i%a===0&&i%b===0){expected=i;break;}}
      } else if((match=p.text.match(/^(\d+)の(\d+)%$/))) expected=+match[1]*+match[2]/100;
      else if(skill.id==='g6-ratio') {
        const equation=p.cells.filter(c=>c.r===0).sort((a,b)=>a.c-b.c).map(c=>c.text).join('');
        const [a,b,c,d]=equation.split(/[：＝]/).map(Number);expected=a*d;actual=b*c;
      } else if(skill.id==='g6-letter') {
        const [left,right]=s.replaceAll('x',`(${p.answer})`).split('＝');expected=evalSafe(left);actual=evalSafe(right);
      }
      if(expected!==undefined) {dopaAnswers++;actual??=frac(p.answer);if(Math.abs(expected-actual)>1e-8)dopaBad.push({skill:skill.id,text:p.text,answer:p.answer,expected,actual});}
      else dopaUnparsed.add(skill.id);
    }
  }
  check('多帕速算：58 技能各 200 题，输入格及独立答案校验',!dopaBad.length&&dopaAnswers===dopaCount,{generated:dopaCount,independentlyEvaluatedAnswers:dopaAnswers,skillsWithUnparsedExpressions:[...dopaUnparsed],errors:dopaBad.slice(0,5)});
  const scoring=await import(require('node:url').pathToFileURL(path.join(dopadir,'scoring.js')));
  check('多帕速算：奖励累计等于逐项求和',Array.from({length:101},(_,n)=>scoring.extraTotal(n)===Array.from({length:n},(_,i)=>scoring.extraPoints(i)).reduce((a,b)=>a+b,0)).every(Boolean));

  const map=scripts('apps/portal-web/public/tools-static/shanghai-map/index.html').join('\n');
  const mapFns=map.split('\n').filter(s=>/^function (bearing|dirName|hav)\(/.test(s)).join('\n');
  const maps=vm.runInNewContext(mapFns+';({hav,bearing,dirName})');
  check('上海地图：零距离、对称性、赤道一度距离及正东朝向', maps.hav([0,0],[0,0])===0&&Math.abs(maps.hav([0,0],[0,1])-111.19492664455873)<1e-8&&maps.bearing([0,0],[0,1])===90&&maps.dirName(90)==='东'&&Math.abs(maps.hav([31,121],[32,122])-maps.hav([32,122],[31,121]))<1e-9);

  const fraScript=scripts('apps/portal-web/public/learn-modules/fra/anim4_pid_bode.html')[0];
  const fra=vm.runInNewContext('const prm={kp:40,ki:25,kd:30,fn:95,zeta:.08};const FMIN=1,FMAX=10000,NPT=400;'+fraScript.slice(fraScript.indexOf('function cmul'),fraScript.indexOf('/* ---- drawing'))+';({sweep,stepSim})');
  const fr=fra.sweep(),step=fra.stepSim();
  check('FRA：默认 Bode/阶跃输出均为有限值',fr.pts.every(p=>[p.f,p.g,p.ph,p.tg].every(Number.isFinite))&&step.out.every(Number.isFinite));
  check('FRA：源码确认频域与时域延迟模型不一致',fraScript.includes('tau=120e-6')&&!/tau|delay|120e-6/.test(fraScript.slice(fraScript.indexOf('function stepSim'),fraScript.indexOf('/* ---- drawing'))),{finding:'BUG_CONFIRMED_BY_SOURCE',frequencyDomainDelaySeconds:.00012,timeDomainDelaySeconds:0});

  // Actual module data, executed against an isolated minimal DOM.
  for (const [slug,expression] of [['mingzhu-stories','({count:S.length,unique:new Set(S.map(x=>x.id)).size})'],['baihuapu','({count:F.length,unique:new Set(F.map(x=>x[0])).size})']]) {
    const c=domContext();vm.createContext(c);scripts(`apps/portal-web/public/learn-modules/${slug}/index.html`).forEach(s=>vm.runInContext(s,c));
    const data=vm.runInContext(expression,c);check(`${slug}：数据数量及唯一标识`,data.count===data.unique,{...data});
  }
  const norms=require(path.join(root,'source/AIUsage/server/lib/normalize.js'));
  check('AIUsage：已用和剩余相加为 100%',Array.from({length:101},(_,i)=>{const w=norms.fromUtilization(i,null,'x','x');return w.usedPercent+w.remainingPercent===100;}).every(Boolean));
  const grabber=read('source/ImageHarvester/ImageHarvester/grabber.js');
  const zip=vm.runInNewContext(grabber.slice(grabber.indexOf('  const CRC_TABLE'),grabber.indexOf('  async function downloadAsZip'))+';({crc32,buildZip})',{TextEncoder});
  const zipBytes=zip.buildZip([{name:'目录/测试.txt',data:Buffer.from('123456789')},{name:'empty.txt',data:Buffer.alloc(0)}]);
  const unzipCode="import io,zipfile,sys,json;z=zipfile.ZipFile(io.BytesIO(sys.stdin.buffer.read()));print(json.dumps({'names':z.namelist(),'content':z.read('目录/测试.txt').decode(),'bad':z.testzip(),'empty':len(z.read('empty.txt'))}))";
  const unzip=require('node:child_process').spawnSync('python',['-B','-c',unzipCode],{input:Buffer.from(zipBytes),encoding:'utf8'});
  const zipResult=unzip.status===0?JSON.parse(unzip.stdout):{error:unzip.stderr};
  check('ImageHarvester：CRC 标准向量及 Python 独立解包中文名/空文件',zip.crc32(Buffer.from('123456789'))===0xcbf43926&&zipResult.content==='123456789'&&zipResult.bad===null&&zipResult.empty===0,zipResult);
  const fetal=read('source/MobilePhoneTools/BumpGuide/lib/screens/fetal_movement_screen.dart');
  check('BumpGuide：源码确认保存分支排除零次胎动记录',fetal.includes('start != null && count > 0'),{finding:'BUG_CONFIRMED_BY_SOURCE',guard:'start != null && count > 0'});
  const normalExpr=fetal.match(/final normal = (.*);/)[1];
  const normal=(count,minutes)=>vm.runInNewContext(normalExpr,{s:{count,duration:{inMinutes:minutes}}});
  bug('BumpGuide：不足观察时间或超过两小时均可得到正常标记',normal(1,59)&&normal(6,180),{oneMovement59Minutes:normal(1,59),sixMovements180Minutes:normal(6,180)});
  console.log(JSON.stringify({baseCommit:'b7c3533',checks:results.length,results},null,2));
  if(results.some(r=>r.status==='FAIL'))process.exitCode=1;
}
main().catch(e=>{console.error(e);process.exitCode=2;});
