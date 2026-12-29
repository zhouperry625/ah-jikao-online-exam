document.addEventListener('input', function(e){
  var el = e.target;
  if(el.hasAttribute && el.hasAttribute('data-ans')){
    var qid = el.getAttribute('data-ans');
    if(S.prog){ S.prog.answers[qid] = el.value; saveProg(); }
    // 同步答题卡状态，不重绘，避免输入中断
    var p = curPaper();
    if(p){
      var idx = -1;
      p.questions.forEach(function(q,ii){ if(q.id===qid) idx = ii; });
      if(idx>=0){
        var btn = document.querySelector('.sheet-grid .qn[data-i="'+idx+'"]');
        if(btn){
          var q = p.questions[idx];
          if(answered(q, el.value)) btn.classList.add('ans'); else btn.classList.remove('ans');
        }
      }
    }
    return;
  }
  if(el.hasAttribute && el.hasAttribute('data-in')){
    var path = el.getAttribute('data-in').split('.');
    var scope = path[0], key = path[1];
    if(!S.forms[scope]) S.forms[scope] = {};
    S.forms[scope][key] = el.value;
  }
});
document.addEventListener('change', function(e){
  var el = e.target;
  if(el.hasAttribute && el.hasAttribute('data-in')){
    var path = el.getAttribute('data-in').split('.');
    var scope = path[0], key = path[1];
    if(!S.forms[scope]) S.forms[scope] = {};
    S.forms[scope][key] = el.value;
    if(scope==='qf' && key==='type'){ render(); }
  }
});
document.addEventListener('keydown', function(e){
  if(e.key==='Enter' && S.route==='login'){ e.preventDefault(); doLogin(); }
});

/* ================= 启动 ================= */
(function boot(){
  DB = loadDB();
  var raw = store.get(K_SESSION);
  if(raw){
    try{
      var s = JSON.parse(raw);
      if(s && s.role==='admin'){
        var a = DB.admins.filter(function(x){ return x.username===s.username; })[0];
        if(a){ S.role='admin'; S.user={username:a.username, name:a.name||a.username}; S.route='admin'; }
      }else if(s && s.role==='user'){
        var u = DB.users.filter(function(x){ return x.username===s.username; })[0];
        if(u){ S.role='user'; S.user={username:u.username, name:u.name||u.username}; S.route='papers'; }
      }
    }catch(e){}
  }
  render();
})();