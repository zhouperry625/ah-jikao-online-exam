function loadDB(){
  var raw = store.get(K_DB);
  if(raw){
    try{
      var d = JSON.parse(raw);
      if(d && d.papers && d.users && d.admins){
        if((d.version||1) < 2){ d = migrateV2(d); store.set(K_DB, JSON.stringify(d)); }
        if((d.version||1) < 3){ d = migrateV3(d); store.set(K_DB, JSON.stringify(d)); }
        if((d.version||1) < 4){ d = migrateV4(d); store.set(K_DB, JSON.stringify(d)); }
        return d;
      }
    }catch(e){}
  }
  var nd = defaultDB();
  store.set(K_DB, JSON.stringify(nd));
  return nd;
}
function migrateV2(d){
  d.papers = (d.papers||[]).filter(function(p){ return String(p.title||'').indexOf('示例试卷') < 0; });
  var has = (d.papers||[]).some(function(p){ return String(p.title||'').indexOf('政治（十七）') >= 0; });
  if(!has) d.papers.unshift(officialPaper());
  d.version = 2;
  return d;
}
function migrateV3(d){
  d.papers = d.papers || [];
  var add = [
    { key:'预测卷（一）', fn: mockChem1 },
    { key:'预测卷（二）', fn: mockChem2 }
  ];
  add.forEach(function(item){
    var has = d.papers.some(function(p){ return String(p.title||'').indexOf(item.key) >= 0; });
    if(!has) d.papers.push(item.fn());
  });
  d.version = 3;
  return d;
}
function migrateV4(d){
  d.users = d.users || [];
  var add = [
    { username:'stu01', password:'123456', name:'学生一' },
    { username:'stu02', password:'123456', name:'学生二' },
    { username:'stu03', password:'123456', name:'学生三' }
  ];
  add.forEach(function(u){
    var has = d.users.some(function(x){ return x.username === u.username; });
    if(!has) d.users.push({ id: uid('u_'), username:u.username, password:u.password, name:u.name });
  });
  d.version = 4;
  return d;
}
function saveDB(){ store.set(K_DB, JSON.stringify(DB)); }

/* ================= 全局状态 ================= */
var S = {
  route:'login', role:null, user:null, loginRole:'user',
  paperId:null, qIndex:0, prog:null, left:0, result:null,
  adminTab:'papers', manageId:null, editPaperId:null,
  attemptPid:null, reviewAttempt:null, reviewFrom:'', resultFrom:'', resultTitle:'',
  forms:{ pf:{}, qf:{}, uf:{}, admf:{}, bk:{}, ai:{} },
  modal:null, drawer:false, toast:'', aiBusy:false, aiError:''
};
var timerId = null, toastTimer = null, pendingCb = null;

/* ================= 进度存取 ================= */
function progKey(pid){ return K_PROG + (S.user? S.user.username : 'anon') + '_' + pid; }
function loadProg(pid){
  try{
    var raw = store.get(progKey(pid));
    if(!raw) return null;
    var p = JSON.parse(raw);
    if(p && p.answers) return p;
  }catch(e){}
  return null;
}
function saveProg(pid, p){
  store.set(progKey(pid || S.paperId), JSON.stringify(p || S.prog));
}

/* ================= 历史记录（按考生隔离） ================= */
var MAX_ATTEMPTS = 30;
function histKey(){ return 'ahjikao_hist_' + (S.user? S.user.username : 'anon'); }
function getHistory(){
  try{
    var raw = store.get(histKey());
    var arr = raw ? JSON.parse(raw) : [];
    if(!Array.isArray(arr)) arr = [];
  }catch(e){ arr = []; }
  var got = [];
  var prefix = K_PROG + (S.user? S.user.username : 'anon') + '_';
  try{
    if(hasLS){
      for(var i=0;i<localStorage.length;i++){
        var k = localStorage.key(i);
        if(k && k.indexOf(prefix)===0){
          var pid = k.slice(prefix.length);
          try{
            var v = JSON.parse(localStorage.getItem(k));
            if(v && v.answers) got.push({ paperId:pid, prog:v });
          }catch(err){}
        }
      }
    }else{
      Object.keys(memStore).forEach(function(k){
        if(k.indexOf(prefix)===0){
          try{ var v = JSON.parse(memStore[k]); if(v && v.answers) got.push({ paperId:k.slice(prefix.length), prog:v }); }catch(err){}
        }
      });
    }
  }catch(e){}
  if(got.length){
    var map = {};
    arr.forEach(function(r){ map[r.paperId] = r; });
    got.forEach(function(g){ map[g.paperId] = g; });
    arr = Object.keys(map).map(function(k){ return map[k]; });
    store.set(histKey(), JSON.stringify(arr));
  }
  arr.sort(function(a,b){
    return (b.prog.submitAt||b.prog.startAt||0) - (a.prog.submitAt||a.prog.startAt||0);
  });
  return arr;
}
function getAttempts(paperId){
  try{
    var raw = store.get(histKey() + '_' + paperId);
    var a = raw ? JSON.parse(raw) : [];
    return Array.isArray(a) ? a : [];
  }catch(e){ return []; }
}
function pushAttempt(paperId, entry){
  var key = histKey() + '_' + paperId;
  var arr = getAttempts(paperId);
  arr.push(entry);
  while(arr.length > MAX_ATTEMPTS){
    arr.shift();
  }
  store.set(key, JSON.stringify(arr));
}
function attemptCount(paperId){ return getAttempts(paperId).length; }
function resultShownScore(r){ return r ? (Number(r.score)||0) + aiTotals(r).got : 0; }
function attemptSummary(entry){
  var qs = (entry.paper && entry.paper.questions) || [];
  var total = qs.reduce(function(s,q){ return s + (Number(q.score)||0); }, 0);
  var objTotal = 0;
  qs.forEach(function(q){ if(q.type!=='essay') objTotal += Number(q.score)||0; });
  return { total:total, objTotal:objTotal, score:(entry.result? resultShownScore(entry.result) : null) };
}
function startAttempt(p, forceNew){
  var prog = !forceNew ? loadProg(p.id) : null;
  if(prog && !prog.submitted && prog.deadline > Date.now()){
    return prog; // 继续未完成的这次考试
  }
  prog = { answers:{}, flags:{}, deadline: Date.now() + p.duration*60000, submitted:false, startAt: Date.now() };
  saveProg(p.id, prog);
  var h = getHistory().filter(function(x){ return x.paperId!==p.id; });
  h.push({ paperId:p.id, prog:prog });
  store.set(histKey(), JSON.stringify(h));
  return prog;
}
function snapshotPaper(p){
  return { id:p.id, title:p.title, subject:p.subject||'', duration:p.duration, desc:p.desc||'', questions:p.questions||[] };
}
function curPaper(){ return DB.papers.filter(function(x){ return x.id===S.paperId; })[0] || null; }
function paperTotal(p){ return (p.questions||[]).reduce(function(s,q){ return s + (Number(q.score)||0); }, 0); }

/* ================= 登录 ================= */
function viewLogin(){
  return '<div class="login-wrap"><div class="login-card">'
    + '<div class="brand"><div class="brand-mark">机考</div><div><div class="brand-t">在线机考系统</div><div class="brand-s">EXAM SYSTEM</div></div></div>'
    + '<div class="tabs">'
    +   '<button class="tab '+(S.loginRole==='user'?'on':'')+'" data-act="role" data-role="user">考生登录</button>'
    +   '<button class="tab '+(S.loginRole==='admin'?'on':'')+'" data-act="role" data-role="admin">管理员登录</button>'
    + '</div>'
    + '<div class="field"><label>用户名</label><input class="inp" id="lg-user" autocomplete="username" placeholder="请输入用户名"></div>'
    + '<div class="field"><label>密码</label><input class="inp" id="lg-pass" type="password" autocomplete="current-password" placeholder="请输入密码"></div>'
    + '<button class="btn primary block" data-act="login" style="margin-top:6px">登 录</button>'
    + (hasLS ? '' : '<div class="login-hint" style="border-color:#f2d0d0;background:#fff8f7;color:#c0392b">当前浏览器禁用了本地存储，数据只在本次打开期间有效，请勿关闭页面。</div>')
    + '</div></div>';
}
function doLogin(){
  var u = ($('#lg-user')||{}).value || '', p = ($('#lg-pass')||{}).value || '';
  u = u.trim();
  if(!u || !p) return toast('请输入用户名和密码');
  if(S.loginRole === 'admin'){
    var a = DB.admins.filter(function(x){ return x.username===u && x.password===p; })[0];
    if(!a) return toast('管理员账号或密码错误');
    S.role='admin'; S.user={username:a.username, name:a.name||a.username};
  }else{
    var b = DB.users.filter(function(x){ return x.username===u && x.password===p; })[0];
    if(!b) return toast('用户名或密码错误');
    S.role='user'; S.user={username:b.username, name:b.name||b.username};
  }
  store.set(K_SESSION, JSON.stringify({ role:S.role, username:S.user.username }));
  S.route = S.role==='admin' ? 'admin' : 'papers';
  S.adminTab='papers';
  render();
}