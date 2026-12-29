function pick(k){
  var p = curPaper(); if(!p) return;
  var q = p.questions[S.qIndex]; if(!q) return;
  if(q.type==='multi'){
    var arr = Array.isArray(S.prog.answers[q.id]) ? S.prog.answers[q.id].slice() : [];
    var i = arr.indexOf(k);
    if(i>=0) arr.splice(i,1); else arr.push(k);
    arr.sort();
    S.prog.answers[q.id] = arr;
  }else{
    S.prog.answers[q.id] = k;
  }
  saveProg(); render();
}
function grade(p, answers){
  var score=0, objTotal=0, total=0, detail=[];
  (p.questions||[]).forEach(function(q){
    total += Number(q.score)||0;
    if(q.type==='essay'){
      detail.push({ q:q, got:null, ok:null, ua: answers[q.id]||'' });
      return;
    }
    objTotal += Number(q.score)||0;
    var ua = answers[q.id], ok=false;
    if(q.type==='multi'){
      var corr = String(q.answer||'').split('').filter(Boolean).sort();
      var mine = Array.isArray(ua)? ua.slice().sort() : [];
      ok = corr.length>0 && corr.length===mine.length && corr.every(function(x,i){ return x===mine[i]; });
    }else if(q.type==='fill'){
      var acc = String(q.answer||'').split('|').map(function(s){ return s.trim(); });
      ok = String(ua||'').trim()!=='' && acc.indexOf(String(ua||'').trim())>=0;
    }else{
      ok = String(ua||'')===String(q.answer||'');
    }
    if(ok) score += Number(q.score)||0;
    detail.push({ q:q, got: ok? (Number(q.score)||0) : 0, ok:ok, ua: ua });
  });
  return { score:score, objTotal:objTotal, total:total, detail:detail, at: Date.now(),
           used: Math.max(0, ((curPaper()? curPaper().duration*60000:0) - Math.max(0, S.prog? (S.prog.deadline-Date.now()) : 0))) };
}
function askSubmit(){
  var p = curPaper(); if(!p) return;
  var qs = p.questions;
  var un = qs.filter(function(q){ return !answered(q, S.prog.answers[q.id]); }).length;
  var msg = un>0 ? ('还有 '+un+' 题未作答，确定要交卷吗？\n交卷后不能再修改答案。') : '确定要交卷吗？交卷后不能再修改答案。';
  S.modal = { title:'确认交卷', msg: msg, okText:'确认交卷', onOk:function(){ doSubmit(false); } };
  render();
}
function doSubmit(auto){
  var p = curPaper(); if(!p) return;
  clearInterval(timerId);
  var r = grade(p, S.prog.answers || {});
  S.prog.submitted = true;
  S.prog.submitAt = Date.now();
  S.prog.result = r;
  S.prog.paperTitle = p.title;
  saveProg();
  pushAttempt(p.id, {
    id: uid('at_'),
    submittedAt: S.prog.submitAt,
    used: Math.max(0, Math.min(p.duration*60000, S.prog.submitAt - (S.prog.startAt||S.prog.submitAt))),
    answers: S.prog.answers,
    flags: S.prog.flags,
    result: r,
    paper: snapshotPaper(p)
  });
  S.result = r;
  S.resultFrom = 'papers';
  S.modal = null; S.drawer = false;
  S.route = 'result';
  render();
  if(auto) toast('考试时间到，已自动交卷');
}

/* ================= 成绩 ================= */
function viewResult(){
  var review = S.resultFrom==='attempts';
  var p = review ? S.reviewPaper : curPaper();
  var r = S.result;
  if(!r) return viewPapers();
  var ait = aiTotals(r);
  var shownScore = r.score + ait.got;
  var pct = r.total? Math.round(shownScore / r.total * 100) : 0;
  var html = viewTopbar(review? '历史成绩回看' : '成绩详情', p? p.subject : '');
  html += '<div class="page">';
  html += '<div class="score-hero">'
    + '<div class="ring" style="--p:'+pct+'%"><b>'+shownScore+'</b><span>/ '+r.total+' 分</span></div>'
    + '<div class="hero-info">'
    + '<div><span>试卷</span><b>'+esc(p? p.title : '已删除的试卷')+'</b></div>'
    + '<div><span>客观题得分</span><b>'+r.score+' / '+r.objTotal+'</b></div>'
    + (ait.count? '<div><span>AI 主观题得分</span><b>'+ait.got+' / '+ait.max+'</b></div>' : '')
    + '<div><span>交卷时间</span><b>'+nowStr((review && S.reviewAttempt && S.reviewAttempt.submittedAt) || r.at || Date.now())+'</b></div>'
    + '</div></div>';

  if(r.objTotal < r.total){
    html += aiPanelHTML(r);
    if(!ait.count) html += '<div class="sec" style="margin-top:12px;background:#fffbf0;border-color:#f2e0b5;font-size:13px;color:#8a6d1f">当前总分仅统计客观题。可点击上方按钮调用 DeepSeek 批改主观题；也可以对照下方参考答案自行核对。</div>';
  }

  html += '<div style="margin-top:14px">';
  (r.detail||[]).forEach(function(d, i){
    var q = d.q;
    var mine = Array.isArray(d.ua)? d.ua.join('') : (d.ua||'');
    var blank = !String(mine).trim();
    var badge = d.ok===null ? (d.ai? '<span class="badge b-ok">AI '+d.ai.score+' / '+d.ai.max+' 分</span>' : '<span class="badge b-wait">参考答案</span>')
              : (d.ok ? '<span class="badge b-ok">答对 +'+d.got+'分</span>'
                      : '<span class="badge b-bad">'+(blank?'未作答':'答错')+' 0分</span>');
    var corr = Array.isArray(q.answer)? q.answer.join('') : (q.answer||'');
    html += '<div class="res-item">'
      + '<div class="res-top"><span class="q-no">第 '+(i+1)+' 题</span><span class="q-type">'+TYPE_NAME[q.type]+'</span>'+badge
      + '<span class="q-score" style="margin-left:auto">'+q.score+' 分</span></div>'
      + '<div class="res-stem">'+esc(q.stem)+'</div>';
    if(q.options && q.options.length && q.type!=='fill' && q.type!=='essay'){
      html += '<div class="res-kv" style="flex-direction:column;gap:2px;margin-top:6px">'
        + q.options.map(function(o){ return '<span style="font-size:13px;color:#5a6b85">'+esc(o.k)+'. '+esc(o.t)+'</span>'; }).join('')
        + '</div>';
    }
    html += '<div class="res-kv">'
      + '<span>你的答案：<b>'+(mine? esc(mine) : '未作答')+'</b></span>'
      + '<span>正确答案：<b style="color:#0f8a4d">'+esc(corr||'见解析')+'</b></span></div>';
    if(d.ua && (q.type==='essay')) html += '<div class="an">你的作答：\n'+esc(Array.isArray(d.ua)? d.ua.join('') : d.ua)+'</div>';
    if(q.analysis) html += '<div class="an">解析：'+esc(q.analysis)+'</div>';
    if(q.type==='essay' && d.ai) html += aiFeedbackHTML(d.ai);
    html += '</div>';
  });
  html += '</div>';

  html += '<div style="display:flex;gap:10px;margin-top:16px;flex-wrap:wrap">'
    + (review
        ? '<button class="btn primary" data-act="back-attempts">返回历次成绩</button>'
          + '<button class="btn" data-act="redo" data-id="'+S.paperId+'">重做本卷</button>'
        : '<button class="btn primary" data-act="go-home">返回主页</button>'
          + (S.role==='user'? '<button class="btn" data-act="go-history">我的历史</button>' : '')
          + '<button class="btn" data-act="retry" data-id="'+S.paperId+'">重做本卷</button>')
    + '</div>';
  html += '</div>';
  return html;
}

/* ================= 管理后台 ================= */
function viewAdmin(){
  var html = viewTopbar('管理后台', '管理员');
  html += '<div class="admin-wrap">';
  var tabs = [['papers','试卷管理'],['users','考生账号'],['admins','管理员'],['ai','AI 批改'],['backup','数据备份']];
  html += '<div class="admin-tabs">' + tabs.map(function(t){
    return '<button class="atab '+(S.adminTab===t[0]?'on':'')+'" data-act="atab" data-tab="'+t[0]+'">'+t[1]+'</button>';
  }).join('') + '</div>';

  // 仪表
  html += '<div class="sec" style="display:flex;gap:24px;flex-wrap:wrap">'
    + statBox('试卷', DB.papers.length) + statBox('题目', DB.papers.reduce(function(s,p){ return s+p.questions.length; },0))
    + statBox('考生账号', DB.users.length) + statBox('管理员', DB.admins.length)
    + '</div>';

  if(S.adminTab==='papers') html += viewAdminPapers();
  else if(S.adminTab==='users') html += viewAdminUsers();
  else if(S.adminTab==='admins') html += viewAdminAdmins();
  else if(S.adminTab==='ai') html += viewAdminAI();
  else html += viewAdminBackup();

  html += '</div>';
  return html;
}
function statBox(label, v){
  return '<div style="min-width:90px"><div class="muted" style="font-size:12px">'+label+'</div><div style="font-size:22px;font-weight:700;color:#12315f">'+v+'</div></div>';
}