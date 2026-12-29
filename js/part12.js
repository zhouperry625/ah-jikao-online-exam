function persistAIResult(ctx){
  var hkey='ahjikao_hist_'+ctx.username+'_'+ctx.pid;
  try{
    var arr=JSON.parse(store.get(hkey)||'[]');
    var found=-1;
    for(var i=arr.length-1;i>=0;i--){
      if(ctx.attemptId && arr[i].id===ctx.attemptId){ found=i; break; }
      if(!ctx.attemptId && ctx.submitAt && arr[i].submittedAt===ctx.submitAt){ found=i; break; }
    }
    if(found<0 && !ctx.review && arr.length) found=arr.length-1;
    if(found>=0){ arr[found].result=ctx.result; store.set(hkey,JSON.stringify(arr)); }
  }catch(e){}
  if(!ctx.review && ctx.submitAt){
    var pk=K_PROG+ctx.username+'_'+ctx.pid;
    try{
      var prog=JSON.parse(store.get(pk)||'null');
      if(prog && prog.submitted && prog.submitAt===ctx.submitAt){ prog.result=ctx.result; store.set(pk,JSON.stringify(prog)); }
    }catch(e){}
  }
}

/* ================= 渲染 ================= */
function render(){
  var app = document.getElementById('app');
  var y = window.scrollY;
  var html = '';
  if(S.route==='login') html = viewLogin();
  else if(S.route==='papers') html = viewPapers();
  else if(S.route==='history') html = viewHistory();
  else if(S.route==='attempts') html = viewAttempts();
  else if(S.route==='exam') html = viewExam();
  else if(S.route==='result') html = viewResult();
  else if(S.route==='admin') html = viewAdmin();
  if(S.modal) html += modalHTML();
  if(S.toast) html += '<div class="toast">'+esc(S.toast)+'</div>';
  app.innerHTML = html;
  if(S.route==='exam' && S.prog){
    S.left = Math.max(0, Math.round((S.prog.deadline - Date.now())/1000));
    var el = $('#timer');
    if(el){ el.textContent = fmtTime(S.left); if(S.left<=300) el.classList.add('low'); }
  }
  window.scrollTo(0, y);
}
function modalHTML(){
  var m = S.modal || {};
  return '<div class="modal-wrap"><div class="modal">'
    + '<h3 style="font-size:16px">'+esc(m.title||'提示')+'</h3>'
    + '<p>'+esc(m.msg||'')+'</p>'
    + '<div class="modal-btns"><button class="btn" data-act="modal-cancel">取消</button>'
    + '<button class="btn primary" data-act="modal-ok">'+esc(m.okText||'确定')+'</button></div>'
    + '</div></div>';
}
function toast(msg){
  S.toast = msg;
  render();
  clearTimeout(toastTimer);
  toastTimer = setTimeout(function(){ S.toast=''; render(); }, 1800);
}

/* ================= 事件 ================= */
document.addEventListener('click', function(e){
  var el = e.target.closest('[data-act]');
  if(!el) return;
  var act = el.getAttribute('data-act');
  var id = el.getAttribute('data-id');
  var i = parseInt(el.getAttribute('data-i'),10);

  switch(act){
    case 'role':
      S.loginRole = el.getAttribute('data-role');
      render();
      break;
    case 'login': doLogin(); break;
    case 'logout':
      S.modal = { title:'退出登录', msg:'确定退出当前账号吗？未交卷的答题进度会自动保存。', okText:'退出', onOk:function(){ logout(); } };
      render();
      break;
    case 'open': openPaper(id); break;
    case 'back-papers': S.route='papers'; S.prog=null; render(); break;
    case 'go-home': clearInterval(timerId); S.route = S.role==='admin' ? 'admin' : 'papers'; S.prog=null; S.drawer=false; render(); break;
    case 'go-history': S.route='history'; S.prog=null; S.aiError=''; render(); break;
    case 'back-attempts': S.route='attempts'; render(); break;
    case 'attempts': S.attemptPid=id; S.route='attempts'; render(); break;
    case 'ai-grade': runAIGrading(); break;
    case 'ai-save': aiSave(); break;
    case 'ai-clear': aiClear(); break;
    case 'view-attempt': viewAttempt(S.attemptPid, i); break;
    case 'view-latest': viewLatest(id); break;
    case 'resume': openPaper(id); break;
    case 'redo': redoPaper(id); break;
    case 'retry':
      redoPaper(id);
      break;
    case 'pick':
      if(S.route==='exam') pick(el.getAttribute('data-k'));
      break;
    case 'jump':
      S.qIndex = i; S.drawer = false; render(); break;
    case 'prev': S.qIndex = Math.max(0, S.qIndex-1); render(); break;
    case 'next':
      var p0 = curPaper();
      S.qIndex = Math.min((p0?p0.questions.length:1)-1, S.qIndex+1); render(); break;
    case 'flag':
      var p1 = curPaper();
      if(p1 && S.prog){
        var q1 = p1.questions[S.qIndex];
        S.prog.flags[q1.id] = !S.prog.flags[q1.id];
        saveProg(); render();
      }
      break;
    case 'drawer': S.drawer = true; render(); break;
    case 'drawer-close': S.drawer = false; render(); break;
    case 'ask-submit': askSubmit(); break;
    case 'ask-leave':
      clearInterval(timerId);
      S.modal = { title:'离开考场', msg:'已作答内容会自动保存，下次可以继续。\n确定要离开吗？', okText:'离开', onOk:function(){
        S.route = S.role==='user' ? 'papers' : 'papers';
        S.drawer = false; render();
      }};
      render(); break;
    case 'modal-ok':
      var cb = (S.modal||{}).onOk; S.modal = null;
      if(cb) cb(); else render();
      break;
    case 'modal-cancel': S.modal = null; render(); break;
    case 'atab': S.adminTab = el.getAttribute('data-tab'); S.manageId=null; S.forms.pf={}; S.forms.qf={}; S.forms.uf={}; S.forms.admf={}; render(); break;
    case 'papers-back': S.manageId = null; S.forms.qf = {}; render(); break;
    case 'p-new': pNew(); break;
    case 'p-edit': pEdit(id); break;
    case 'p-save': pSave(); break;
    case 'p-cancel': S.forms.pf = {}; render(); break;
    case 'p-del': pDel(id); break;
    case 'p-manage': S.manageId = id; S.forms.qf = {}; render(); break;
    case 'q-new': qNew(); break;
    case 'q-edit': qEdit(i); break;
    case 'q-save': qSave(); break;
    case 'q-cancel': S.forms.qf = {}; render(); break;
    case 'q-del':
      var p2 = findPaper(S.manageId);
      if(p2){
        var qq = p2.questions[i];
        S.modal = { title:'删除题目', msg:'确定删除第 '+(i+1)+' 题吗？', okText:'删除', onOk:function(){
          p2.questions.splice(i,1); saveDB(); toast('已删除'); render();
        }};
        render();
      }
      break;
    case 'u-new': S.forms.uf = { open:true, username:'', password:'', name:'' }; render(); break;
    case 'u-edit':
      var u = DB.users.filter(function(x){ return x.id===id; })[0];
      if(u) S.forms.uf = { open:true, id:u.id, username:u.username, password:u.password, name:u.name };
      render(); break;
    case 'uf-save': uSave('uf'); break;
    case 'uf-cancel': S.forms.uf = {}; render(); break;
    case 'u-del': uDel('uf', id); break;
    case 'admf-new': S.forms.admf = { open:true, username:'', password:'', name:'' }; render(); break;
    case 'admf-edit':
      var a = DB.admins.filter(function(x){ return x.id===id; })[0];
      if(a) S.forms.admf = { open:true, id:a.id, username:a.username, password:a.password, name:a.name };
      render(); break;
    case 'admf-save': uSave('admf'); break;
    case 'admf-cancel': S.forms.admf = {}; render(); break;
    case 'admf-del': uDel('admf', id); break;
    case 'bk-copy':
      var ta = $('#bk-out');
      if(ta){ ta.select(); try{ document.execCommand('copy'); toast('已复制到剪贴板'); }catch(err){ toast('请长按文本框手动复制'); } }
      break;
    case 'bk-reset':
      S.modal = { title:'恢复默认', msg:'将清除现有全部试卷和账号，恢复成初始示例数据。确定继续吗？', okText:'恢复', onOk:function(){
        DB = defaultDB(); saveDB(); toast('已恢复默认数据'); render();
      }};
      render(); break;
    case 'bk-import':
      var txt = (S.forms.bk&&S.forms.bk.text||'').trim();
      if(!txt) return toast('请先粘贴备份内容');
      try{
        var d = JSON.parse(txt);
        if(!d.papers || !d.users || !d.admins) throw new Error('格式不对');
        DB = d; saveDB(); S.forms.bk = {}; toast('导入成功'); render();
      }catch(err){ toast('导入失败：备份内容格式不正确'); }
      break;
  }
});