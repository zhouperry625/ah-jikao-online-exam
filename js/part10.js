function uFormHTML(f, kind){
  var isAdmin = kind==='admf';
  return '<div class="sec" style="border-color:#cddcf6;background:#fbfdff">'
    + '<div class="sec-h"><h3>'+((f.id?'修改':'新增')+(isAdmin?'管理员':'考生'))+'</h3></div>'
    + '<div class="form-grid">'
    + '  <div><label class="muted" style="font-size:13px">用户名（登录用）</label><input class="inp" data-in="'+kind+'.username" value="'+esc(f.username||'')+'" placeholder="英文或数字"></div>'
    + '  <div><label class="muted" style="font-size:13px">密码</label><input class="inp" data-in="'+kind+'.password" value="'+esc(f.password||'')+'" placeholder="登录密码"></div>'
    + '  <div class="full"><label class="muted" style="font-size:13px">显示名称（可留空）</label><input class="inp" data-in="'+kind+'.name" value="'+esc(f.name||'')+'"></div>'
    + '</div>'
    + '<div style="display:flex;gap:10px;margin-top:14px"><button class="btn primary" data-act="'+kind+'-save">保存</button>'
    + '<button class="btn" data-act="'+kind+'-cancel">取消</button></div></div>';
}
function viewAdminBackup(){
  var json = JSON.stringify(DB, null, 2);
  return '<div class="sec"><div class="sec-h"><h3>数据备份与恢复</h3></div>'
    + '<div class="hintline" style="margin-bottom:10px">所有试卷、考生和管理员数据都保存在当前浏览器里。换设备或清理浏览器数据前，建议先复制下面的 JSON 备份。</div>'
    + '<textarea class="inp code" rows="8" id="bk-out" readonly>'+esc(json)+'</textarea>'
    + '<div style="display:flex;gap:10px;margin-top:10px;flex-wrap:wrap">'
    + '<button class="btn sm primary" data-act="bk-copy">复制备份</button>'
    + '<button class="btn sm danger" data-act="bk-reset">恢复默认数据</button></div></div>'
    + '<div class="sec"><div class="sec-h"><h3>从备份导入</h3></div>'
    + '<textarea class="inp code" rows="6" data-in="bk.text" placeholder="把之前备份的 JSON 全部粘贴到这里">'+esc((S.forms.bk&&S.forms.bk.text)||'')+'</textarea>'
    + '<button class="btn primary sm" style="margin-top:10px" data-act="bk-import">导入并覆盖当前数据</button></div>';
}

/* ================= 后台操作 ================= */
function findPaper(id){ return DB.papers.filter(function(x){ return x.id===id; })[0]; }
function parseOptions(text){
  return String(text||'').split(/\n/).map(function(line){
    line = line.trim();
    if(!line) return null;
    var m = line.match(/^([A-Ha-h])[\.、．\)\s]+(.*)$/);
    if(m) return { k: m[1].toUpperCase(), t: m[2] };
    return { k: '', t: line };
  }).filter(Boolean).map(function(o, i){ if(!o.k) o.k = String.fromCharCode(65+i); return o; });
}
function optionsToText(opts){
  return (opts||[]).map(function(o){ return o.k + '. ' + o.t; }).join('\n');
}
function pNew(){
  S.forms.pf = { open:true, id:'', title:'', subject:'', duration:60, desc:'' };
  render();
}
function pEdit(id){
  var p = findPaper(id); if(!p) return;
  S.forms.pf = { open:true, id:p.id, title:p.title, subject:p.subject||'', duration:p.duration, desc:p.desc||'' };
  render();
}
function pSave(){
  var f = S.forms.pf; if(!f) return;
  var title = (f.title||'').trim();
  if(!title) return toast('请填写试卷名称');
  var dur = parseInt(f.duration,10); if(!dur || dur<1) dur = 60;
  if(f.id){
    var p = findPaper(f.id);
    if(p){ p.title=title; p.subject=(f.subject||'').trim(); p.duration=dur; p.desc=f.desc||''; }
  }else{
    DB.papers.push({ id: uid('p_'), title:title, subject:(f.subject||'').trim(), duration:dur, desc:f.desc||'', questions:[] });
  }
  saveDB(); S.forms.pf = {}; toast('已保存'); render();
}
function pDel(id){
  var p = findPaper(id); if(!p) return;
  S.modal = { title:'删除试卷', msg:'确定删除《'+p.title+'》及其中全部题目吗？该操作不可撤销。', okText:'删除', onOk:function(){
    DB.papers = DB.papers.filter(function(x){ return x.id!==id; });
    saveDB(); toast('已删除'); render();
  }};
  render();
}
function qNew(){
  var p = findPaper(S.manageId); if(!p) return;
  S.forms.qf = { paperId:p.id, open:true, type:'single', stem:'', optionsText:'A. \nB. \nC. \nD. ', answer:'', score:10, analysis:'' };
  render();
}
function qEdit(i){
  var p = findPaper(S.manageId); if(!p) return;
  var q = p.questions[i]; if(!q) return;
  S.forms.qf = { paperId:p.id, open:true, id:q.id, editIndex:i, type:q.type, stem:q.stem,
    optionsText: optionsToText(q.options), answer: Array.isArray(q.answer)? q.answer.join(''):q.answer,
    score:q.score, analysis:q.analysis||'' };
  render();
}
function qSave(){
  var f = S.forms.qf; if(!f) return;
  var p = findPaper(f.paperId); if(!p) return;
  var stem = (f.stem||'').trim();
  if(!stem) return toast('请填写题干');
  var type = f.type||'single';
  var answer = (f.answer||'').trim();
  if(!answer) return toast('请填写正确答案');
  var opts = [];
  if(type==='single'||type==='multi') opts = parseOptions(f.optionsText);
  if(type==='judge') opts = [{k:'对',t:'正确'},{k:'错',t:'错误'}];
  if((type==='single'||type==='multi') && opts.length<2) return toast('至少需要两个选项');
  if(type==='single' && !opts.some(function(o){ return o.k===answer.toUpperCase(); })) return toast('答案应为一个选项字母，如 B');
  if(type==='multi') answer = answer.replace(/[^A-Ha-h]/g,'').toUpperCase().split('').sort().join('');
  if(type==='judge' && answer!=='对' && answer!=='错') return toast('判断题答案请填「对」或「错」');
  if(type==='single') answer = answer.toUpperCase();
  var q = { id: f.id||uid('q_'), type:type, stem:stem, options:opts, answer:answer,
            score: Number(f.score)||0, analysis: f.analysis||'' };
  if(f.editIndex!=null && p.questions[f.editIndex] && p.questions[f.editIndex].id===f.id){
    p.questions[f.editIndex] = q;
  }else{
    p.questions.push(q);
  }
  saveDB(); S.forms.qf = {}; toast('题目已保存'); render();
}
function userList(kind){ return kind==='admf' ? DB.admins : DB.users; }
function uSave(kind){
  var f = S.forms[kind]; if(!f) return;
  var list = userList(kind);
  var username = (f.username||'').trim(), password = (f.password||'').trim();
  if(!username || !password) return toast('用户名和密码都要填写');
  var dup = list.filter(function(x){ return x.username===username && x.id!==f.id; })[0];
  if(dup) return toast('该用户名已存在');
  if(f.id){
    var it = list.filter(function(x){ return x.id===f.id; })[0];
    if(it){ it.username=username; it.password=password; it.name=(f.name||'').trim() || username; }
  }else{
    list.push({ id: uid(kind==='admf'?'a_':'u_'), username:username, password:password, name:(f.name||'').trim() || username });
  }
  saveDB();
  S.forms[kind] = {}; toast('已保存'); render();
}
function uDel(kind, id){
  var list = userList(kind);
  var it = list.filter(function(x){ return x.id===id; })[0];
  if(!it) return;
  if(kind==='admf'){
    if(DB.admins.length<=1) return toast('至少要保留一个管理员');
    if(S.user && S.user.username===it.username) return toast('不能删除当前登录的账号');
  }
  S.modal = { title:'删除账号', msg:'确定删除账号「'+it.username+'」吗？', okText:'删除', onOk:function(){
    if(kind==='admf') DB.admins = DB.admins.filter(function(x){ return x.id!==id; });
    else DB.users = DB.users.filter(function(x){ return x.id!==id; });
    saveDB(); toast('已删除'); render();
  }};
  render();
}

/* ================= DeepSeek 主观题批改 ================= */
var AI_CFG_KEY = 'ahjikao_ai_cfg_v1';
function aiCfg(){
  var d = { endpoint:'https://api.deepseek.com/chat/completions', model:'deepseek-chat', apiKey:'' };
  try{
    var v = JSON.parse(store.get(AI_CFG_KEY) || '{}');
    if(v.endpoint) d.endpoint = v.endpoint;
    if(v.model) d.model = v.model;
    if(v.apiKey) d.apiKey = v.apiKey;
  }catch(e){}
  return d;
}
function saveAICfg(c){ store.set(AI_CFG_KEY, JSON.stringify(c)); }