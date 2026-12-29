function logout(){
  store.del(K_SESSION);
  clearInterval(timerId);
  S.role=null; S.user=null; S.prog=null; S.result=null; S.route='login'; S.drawer=false;
  render();
}

/* ================= 试卷列表 ================= */
function viewTopbar(title, sub){
  return '<div class="topbar"><div class="topbar-in">'
    + '<button class="logo" data-act="go-home" title="返回主页" style="border:0;cursor:pointer">机考</button>'
    + '<div class="topbar-t">'+(title||'在线机考系统')+'</div>'
    + (sub? '<span class="tag">'+esc(sub)+'</span>' : '')
    + '<button class="btn sm" data-act="go-home">主页</button>'
    + '<div class="who"><div class="avatar">'+esc((S.user&&S.user.name||'?').slice(0,1))+'</div>'
    + '<span>'+esc(S.user? S.user.name : '')+'</span>'
    + '<button class="btn sm" data-act="logout">退出</button></div>'
    + '</div></div>';
}
function viewPapers(){
  var papers = DB.papers || [];
  var hist = S.role==='user' ? getHistory() : [];
  var html = viewTopbar('在线机考系统', S.role==='admin'?'管理员':'考生');
  html += '<div class="page">';
  html += '<div class="page-h"><div><h2>考试列表</h2><div class="muted">共 '+papers.length+' 套试卷，点击试卷进入答题</div></div>';
  if(S.role==='user'){
    html += '<button class="btn sm" data-act="go-history">我的历史'+(hist.length?'（'+hist.length+'）':'')+'</button>';
  }
  html += '</div>';
  if(!papers.length){
    html += '<div class="card empty">还没有试卷。<br>请用管理员账号登录后台创建试卷。</div>';
  }else{
    html += '<div class="grid">';
    papers.forEach(function(p){
      var prog = loadProg(p.id);
      var total = paperTotal(p);
      var doneCount = attemptCount(p.id);
      var st='未开始', stc='st-new', btn='开始答题';
      if(prog && prog.submitted){
        st='已完成'; stc='st-done'; btn='查看成绩';
      }else if(prog && prog.deadline > Date.now()){
        st='进行中'; stc='st-doing'; btn='继续答题';
      }else if(prog){
        st='已超时'; stc='st-done'; btn='查看成绩';
      }
      var scoreLine = (prog && prog.submitted && prog.result)
        ? '<div class="paper-meta"><span>最近成绩：<b style="color:#0f8a4d">'+resultShownScore(prog.result)+'</b> / '+prog.result.total+' 分</span>'
          + (doneCount? '<span>已做 '+doneCount+' 次</span>' : '')
          + '</div>' : '';
      html += '<div class="paper">'
        + '<div class="paper-h"><div class="paper-t">'+esc(p.title)+'</div><span class="st '+stc+'">'+st+'</span></div>'
        + '<div class="paper-meta"><span class="tag">'+esc(p.subject||'综合')+'</span><span>'+p.questions.length+' 题</span><span>满分 '+total+' 分</span><span>限时 '+p.duration+' 分钟</span></div>'
        + scoreLine
        + (p.desc? '<div class="paper-desc">'+esc(p.desc)+'</div>' : '')
        + '<div class="paper-foot"><span class="muted" style="font-size:12px">'+(S.role==='admin'?'管理员可进入答题预览':'答题过程中答案自动保存')+'</span>'
        + '<button class="btn primary sm" data-act="open" data-id="'+p.id+'">'+btn+'</button></div>'
        + '</div>';
    });
    html += '</div>';
  }
  html += '</div>';
  return html;
}

/* ================= 学生端：历史记录 ================= */
function viewHistory(){
  var hist = getHistory();
  var html = viewTopbar('我的历史', '考生');
  html += '<div class="page">';
  html += '<div class="page-h"><div><h2>我的历史</h2><div class="muted">你做过、做了一半的试卷都在这里，可以随时回看或重做</div></div>'
    + '<button class="btn sm" data-act="go-home">返回主页</button></div>';
  if(!hist.length){
    html += '<div class="card empty">还没有任何记录。<br>到「考试列表」里打开一套试卷开始答题吧。</div>';
  }else{
    html += '<div class="grid">';
    hist.forEach(function(rec){
      var pid = rec.paperId, prog = rec.prog||{};
      var p = DB.papers.filter(function(x){ return x.id===pid; })[0];
      var gone = !p;
      var title = p? p.title : ((prog.paperTitle)||'（该试卷已被管理员删除）');
      var subject = p? (p.subject||'综合') : '已删除';
      var n = p? p.questions.length : 0;
      var total = p? paperTotal(p) : (prog.result? prog.result.total : 0);
      var dur = p? p.duration : '—';
      var doing = !prog.submitted && prog.deadline > Date.now() && !gone;
      var att = getAttempts(pid);
      var last = att.length? att[att.length-1] : null;
      var best = att.reduce(function(m,a){ return (a.result && (m==null || resultShownScore(a.result)>m))? resultShownScore(a.result) : m; }, null);
      var mainLabel, mainAct;
      if(gone){ mainLabel=''; mainAct=''; }
      else if(doing){ mainLabel='继续答题'; mainAct='resume'; }
      else if(prog.submitted || prog.deadline<=Date.now()){ mainLabel='查看成绩'; mainAct='view-latest'; }
      else { mainLabel='继续'; mainAct='resume'; }
      html += '<div class="paper">'
        + '<div class="paper-h"><div class="paper-t">'+esc(title)+'</div>'
        + '<span class="st '+(gone?'st-new':(doing?'st-doing':'st-done'))+'">'+(gone?'已删除':(doing?'进行中':'已完成'))+'</span></div>'
        + '<div class="paper-meta"><span class="tag">'+esc(subject)+'</span>'
        + '<span>'+(n? n+' 题':'')+'</span>'+(total? '<span>满分 '+total+' 分</span>':'')+
        + '<span>限时 '+dur+' 分钟</span></div>'
        + '<div class="paper-meta">'
        + (last && last.result ? '<span>最近成绩：<b style="color:#0f8a4d">'+resultShownScore(last.result)+'</b> / '+last.result.total+' 分</span>' : '')
        + (best!=null ? '<span>最好成绩：<b style="color:#1f5fd6">'+best+'</b> 分</span>' : '')
        + '<span>已做 '+att.length+' 次</span></div>'
        + '<div class="paper-foot" style="flex-direction:column;align-items:flex-start;gap:10px"><span class="muted" style="font-size:12px">'+(prog.submitAt? ('最近交卷 '+nowStr(prog.submitAt)) : (prog.startAt? ('开始于 '+nowStr(prog.startAt)) : ''))+'</span>'
        + '<div class="row-btns" style="width:100%;justify-content:flex-end">'
        + (att.length? '<button class="btn sm" data-act="attempts" data-id="'+pid+'">全部 '+att.length+' 次</button>' : '')
        + (mainAct? '<button class="btn primary sm" data-act="'+mainAct+'" data-id="'+pid+'">'+mainLabel+'</button>' : '')
        + '<button class="btn sm" data-act="redo" data-id="'+pid+'">重做</button>'
        + '</div></div>'
        + '</div>';
    });
    html += '</div>';
  }
  html += '</div>';
  return html;
}
function viewAttempts(){
  var pid = S.attemptPid;
  var p = DB.papers.filter(function(x){ return x.id===pid; })[0];
  var arr = getAttempts(pid).slice().reverse();
  var title = p? p.title : ((arr[0] && arr[0].paper && arr[0].paper.title) || '历史试卷');
  var html = viewTopbar('历次成绩', p? p.subject : '');
  html += '<div class="page">';
  html += '<div class="page-h"><div><h2>'+esc(title)+'</h2><div class="muted">共 '+arr.length+' 次记录</div></div>'
    + '<button class="btn sm" data-act="go-history">返回我的历史</button></div>';
  if(!arr.length){
    html += '<div class="card empty">还没有完成的考试记录</div>';
  }else{
    html += '<div class="grid">';
    arr.forEach(function(a, i){
      var realIndex = arr.length-1-i;
      var summ = attemptSummary(a);
      html += '<div class="paper">'
        + '<div class="paper-h"><div class="paper-t">第 '+(realIndex+1)+' 次</div><span class="st st-done">已完成</span></div>'
        + '<div class="paper-meta"><span>得分：<b style="color:#0f8a4d">'+(a.result? resultShownScore(a.result) : '—')+'</b> / '+summ.total+' 分</span>'
        + '<span>客观题 '+summ.objTotal+' 分</span></div>'
        + '<div class="paper-meta"><span>交卷：'+nowStr(a.submittedAt||0)+'</span>'
        + (a.used!=null? '<span>用时 '+fmtTime((a.used||0)/1000)+'</span>':'')+'</div>'
        + '<div class="paper-foot"><span class="muted" style="font-size:12px">查看这次作答与解析</span>'
        + '<div class="row-btns"><button class="btn primary sm" data-act="view-attempt" data-i="'+realIndex+'">查看</button>'
        + '<button class="btn sm" data-act="redo" data-id="'+pid+'">重做</button></div></div>'
        + '</div>';
    });
    html += '</div>';
  }
  html += '</div>';
  return html;
}

/* ================= 考试 ================= */