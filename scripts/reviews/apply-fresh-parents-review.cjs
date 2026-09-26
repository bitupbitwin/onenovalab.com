const fs = require('node:fs'), path = require('node:path'), vm = require('node:vm');
const root = path.resolve(__dirname, '../..');
const ts = require(path.join(root, 'apps/portal-web/node_modules/typescript'));
const target = path.join(root, 'apps/portal-web/src/features/tools/fresh-parents/questions.ts');
const audit = JSON.parse(fs.readFileSync(path.join(__dirname,'fresh-parents-2026-09-26.json'),'utf8'));
let text = fs.readFileSync(target,'utf8');
const context = {exports:{}};
vm.runInNewContext(ts.transpile(text,{module:ts.ModuleKind.CommonJS}),context);
const before = context.exports.QUESTIONS;
const baselineContext = {exports:{}};
const baseline = require('node:child_process').execFileSync('git', ['show','4e16d8c:apps/portal-web/src/features/tools/fresh-parents/questions.ts'], {cwd:root,encoding:'utf8'});
vm.runInNewContext(ts.transpile(baseline,{module:ts.ModuleKind.CommonJS}),baselineContext);
if (before.length !== 167) throw new Error('题库数量已变化，需重新核对');
for(const [id, entry] of Object.entries(audit.amendments)){
  const fields={...entry.fields};
  if(entry.ref){const ref=audit.sources[entry.ref]; fields.source=ref[0]+'：'+ref[1]+'（2026-09-26 编辑核对；不代表专业审核）';}
  const start=text.indexOf("    id: '"+id+"',");
  const end=text.indexOf('\n  },',start);
  if(start<0||end<0) throw new Error('未找到题目 '+id);
  let block=text.slice(start,end);
  for(const [key,value] of Object.entries(fields)){
    const re=new RegExp('    '+key+': .*');
    if(!re.test(block))throw new Error('未找到字段 '+id+':'+key);
    block=block.replace(re,()=> '    '+key+': '+JSON.stringify(value)+',');
  }
  text=text.slice(0,start)+block+text.slice(end);
}
text=text.replace('167 道题原样保留，未改动任何题干、选项、答案或解析。','保留 167 个题目 ID；2026-09-26 已做逐题编辑初核与纠错，记录见 docs/reviews/fresh-parents-2026-09-26.md。');
fs.writeFileSync(target,text);
let report='# 新手父母题库逐题初核（2026-09-26）\n\n';
report+='范围：网站题库的编辑与证据初核，不代表临床专家审核或法律合规认证；手机 App 题库未同步。\n\n';
report+='已读取 167 题的题干、全部选项、答案和解析，本轮修订 '+Object.keys(audit.amendments).length+' 题。原有 12 题已发布、155 题待审核的状态不升级，PUBLISH_UNREVIEWED 继续为 false。产品卡片不再把总题数宣传为可练题数。\n\n';
report+='## 结论和边界\n\n不能认定所有题目科学或全部合规。明确纠正答案矛盾、过时做法、缺失条件及无依据的固定天数；未修改不表示已获证据验证。高风险急救、疾病、用药和孕产内容仍需合格人员逐题确认。既有“已发布”是历史发布状态，不代表本次取得专家认证。\n\n';
report+='手机 App 的 seed_questions.json 属于另一产品源码，本次没有自动回写；后续发布 APK 前需同步纠错。医保和接种等属地政策需按地区及适用日期复核。免责声明不能代替内容准确性和审核。当前未做完整法律审查。\n\n';
report+='## 已查阅资料\n\n访问日期：2026-09-26。未取得明确发布日期的页面不推定发布日期；标题中的年份是版本年份。\n\n';
for(const [key,[label,url]]of Object.entries(audit.sources))report+='- '+key+'：['+label+']('+url+')\n';
report+='\n## 逐题记录\n\n| ID | 原题主题 | 处理 | 依据与待办 |\n|---|---|---|---|\n';
for(const q of baselineContext.exports.QUESTIONS){
const item=audit.amendments[q.id];
const note=item?item.note+(item.ref?' 参照 '+item.ref+'；改写后仍需专业复核。':' 删除不可靠硬性结论；具体来源和适用条件仍需专业复核。'):'已逐项阅读，初筛未发现需立即改写的明确矛盾；原来源多为泛称，尚不足以认定已科学验证。'+(['高风险','紧急'].includes(q.riskLevel)?' 高风险内容需专业复核。':'');
report+='| '+q.id+' | '+q.question.replaceAll('|','／')+' | '+(item?'已修订；保持原发布状态':'保留；证据待补')+' | '+note+' |\n';
}
fs.mkdirSync(path.join(root,'docs/reviews'),{recursive:true});
const reportPath=path.join(root,'docs/reviews/fresh-parents-2026-09-26.md');
if (fs.existsSync(reportPath)) {
  const existing = fs.readFileSync(reportPath, 'utf8');
  const marker = '\n## 健康科普发布规范核查';
  const offset = existing.indexOf(marker);
  if (offset >= 0) report += existing.slice(offset);
}
fs.writeFileSync(reportPath,report);
console.log('修订 '+Object.keys(audit.amendments).length+' 题，初核 '+before.length+' 题。');
