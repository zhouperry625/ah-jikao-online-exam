function openPaper(id){
  S.aiError='';
  var p = DB.papers.filter(function(x){ return x.id===id; })[0];
  if(!p) return toast('试卷不存在');
  var prog = loadProg(id);
  if(prog && prog.submitted){
    S.paperId=id; S.result = prog.result || grade(p, prog.answers||{});
    S.resultFrom='papers'; S.route='result'; render(); return;
  }
  prog = startAttempt(p, false);
  S.paperId = id; S.prog = prog; S.qIndex = 0; S.drawer = false;
  if(prog.deadline <= Date.now()){
    S.route='exam'; S.left=0; return doSubmit(true);
  }
  S.route = 'exam';
  startTimer(); render();
}
function redoPaper(id){
  S.aiError='';
  var p = DB.papers.filter(function(x){ return x.id===id; })[0];
  if(!p) return toast('试卷不存在');
  var prog = loadProg(id);
  if(prog && !prog.submitted && prog.deadline > Date.now()){
    S.paperId = id; S.prog = prog; S.qIndex = 0; S.drawer = false;
    S.route='exam'; startTimer(); render();
    toast('上一次还没做完，已为你继续');
    return;
  }
  prog = startAttempt(p, true);
  S.paperId=id; S.prog=prog; S.qIndex=0; S.drawer=false;
  S.route='exam'; startTimer(); render();
}
function viewAttempt(pid, idx){
  var arr = getAttempts(pid);
  var a = arr[idx];
  if(!a) return toast('记录不存在');
  var live = DB.papers.filter(function(x){ return x.id===pid; })[0];
  var snap = a.paper || snapshotPaper(live || { id:pid, title:'历史试卷', subject:'', duration:0, questions:[] });
  S.reviewAttempt = a;
  S.reviewPaper = snap;
  S.paperId = pid;
  S.result = a.result;
  S.resultFrom = 'attempts';
  S.attemptPid = pid;
  S.route='result'; render();
}
function viewLatest(pid){
  var prog = loadProg(pid);
  var arr = getAttempts(pid);
  var last = arr[arr.length-1];
  if(prog && prog.submitted && prog.result){
    S.paperId = pid; S.result = prog.result;
  }else if(last && last.result){
    S.paperId = pid; S.result = last.result;
  }else{
    return toast('还没有交卷记录');
  }
  S.resultFrom='history'; S.route='result'; render();
}
function answered(q, ans){
  if(q.type==='multi') return Array.isArray(ans) && ans.length>0;
  return ans!=null && String(ans).trim()!=='';
}
function viewExam(){
  var p = curPaper();
  if(!p) return viewPapers();
  var qs = p.questions, prog = S.prog, total = paperTotal(p);
  var idx = Math.min(Math.max(S.qIndex,0), Math.max(qs.length-1,0));
  if(idx !== S.qIndex) S.qIndex = idx;
  var done = qs.filter(function(q){ return answered(q, prog.answers[q.id]); }).length;

  var sheetBtns = qs.map(function(q,i){
    var cls = 'qn' + (answered(q, prog.answers[q.id])?' ans':'') + (i===idx?' cur':'') + (prog.flags[q.id]?' flag':'');
    return '<button class="'+cls+'" data-act="jump" data-i="'+i+'">'+(i+1)+'</button>';
  }).join('');

  var sheetInner = '<div class="sheet-h"><span>答题卡</span><span class="muted" style="font-weight:400">已答 '+done+' / '+qs.length+'</span></div>'
    + '<div class="sheet-grid">'+sheetBtns+'</div>'
    + '<div class="progress-line"><b style="width:'+(qs.length? Math.round(done/qs.length*100):0)+'%"></b></div>'
    + '<div class="legend"><span><i style="background:#eaf1ff;border:1px solid #b9cffb"></i>已答</span>'
    + '<span><i style="background:#fbfcfe;border:1px solid #dde4f0"></i>未答</span>'
    + '<span><i style="background:#e6a23c"></i>标记</span></div>'
    + '<button class="btn primary block sm" style="margin-top:12px;height:36px" data-act="ask-submit">交 卷</button>';

  var html = '<div class="exam-top"><div class="exam-top-in">'
    + '<button class="mini-btn" data-act="ask-leave" style="background:rgba(255,255,255,.1);border-color:rgba(255,255,255,.2);color:#dfe8f8;flex:0 0 auto">主页</button>'
    + '<div class="et-name"><span>'+esc(p.title)+'</span><span class="et-sub">'+esc(p.subject||'')+' · 共 '+qs.length+' 题 · 满分 '+total+' 分 · 考生 '+esc(S.user? S.user.name:'')+'</span></div>'
    + '<div class="timer" id="timer">'+fmtTime(S.left||0)+'</div>'
    + '<button class="btn primary sm" data-act="ask-submit">交卷</button>'
    + '</div></div>';

  html += '<div class="exam-wrap">';
  html += '<aside class="sheet">'+sheetInner+'</aside>';
  html += '<main class="q-main">'+questionHTML(p, qs[idx], idx, qs.length)+'</main>';
  html += '</div>';

  html += '<button class="btn drawer-btn" data-act="drawer" style="position:fixed;right:14px;bottom:18px;z-index:60;height:44px;border-radius:22px;box-shadow:0 8px 22px rgba(20,50,100,.25);background:#12315f;color:#fff;border-color:#12315f">答题卡 '+done+'/'+qs.length+'</button>';
  if(S.drawer){
    html += '<div class="mask" data-act="drawer-close"></div>'
      + '<div class="sheet-mobile"><div class="sheet-h"><span>答题卡</span><span class="muted" style="font-weight:400">已答 '+done+' / '+qs.length+'</span></div>'
      + '<div class="sheet-grid">'+sheetBtns+'</div>'
      + '<div class="legend"><span><i style="background:#eaf1ff;border:1px solid #b9cffb"></i>已答</span><span><i style="background:#fbfcfe;border:1px solid #dde4f0"></i>未答</span><span><i style="background:#e6a23c"></i>标记</span></div>'
      + '<button class="btn primary block" style="margin-top:12px" data-act="ask-submit">交 卷</button>'
      + '</div>';
  }
  return html;
}
function questionHTML(p, q, i, n){
  if(!q) return '<div class="empty">该试卷暂无题目</div>';
  var ans = S.prog.answers[q.id];
  var h = '<div class="q-head"><span class="q-no">第 '+(i+1)+' 题</span><span class="q-type">'+TYPE_NAME[q.type]+' · '+TYPE_TIP[q.type]+'</span>'
        + '<span class="q-score">'+q.score+' 分</span></div>';
  h += '<div class="q-stem">'+esc(q.stem)+'</div>';

  if(q.type==='single' || q.type==='judge'){
    h += '<div class="opts">' + (q.options||[]).map(function(o){
      var on = ans === o.k;
      var mark = q.type==='judge' ? (o.k==='对'?'√':'×') : o.k;
      return '<div class="opt'+(on?' on':'')+'" data-act="pick" data-k="'+esc(o.k)+'"><span class="opt-k">'+esc(mark)+'</span><span class="opt-txt">'+esc(o.t)+'</span></div>';
    }).join('') + '</div>';
  }else if(q.type==='multi'){
    var arr = Array.isArray(ans)? ans : [];
    h += '<div class="opts">' + (q.options||[]).map(function(o){
      var on = arr.indexOf(o.k) >= 0;
      return '<div class="opt'+(on?' on':'')+'" data-act="pick" data-k="'+esc(o.k)+'"><span class="opt-k">'+esc(on?'✓':o.k)+'</span><span class="opt-txt">'+esc(o.t)+'</span></div>';
    }).join('') + '</div>';
  }else if(q.type==='fill'){
    h += '<input class="inp" data-ans="'+q.id+'" value="'+esc(ans||'')+'" placeholder="请填写答案" style="max-width:340px">';
  }else{
    h += '<textarea class="inp" data-ans="'+q.id+'" rows="9" placeholder="请在此作答，可分点书写解题过程">'+esc(ans||'')+'</textarea>';
  }

  h += '<div class="q-foot">'
    + '<button class="mini-btn'+(S.prog.flags[q.id]?' flag-on':'')+'" data-act="flag">'+(S.prog.flags[q.id]?'已标记':'标记本题')+'</button>'
    + '<span class="sp"></span>'
    + '<button class="btn sm" data-act="prev" '+(i===0?'disabled':'')+'>上一题</button>'
    + (i<n-1 ? '<button class="btn primary sm" data-act="next">下一题</button>'
             : '<button class="btn primary sm" data-act="ask-submit">交卷</button>')
    + '</div>';
  return h;
}
function startTimer(){
  clearInterval(timerId);
  tick();
  timerId = setInterval(tick, 1000);
}
function tick(){
  if(S.route!=='exam' || !S.prog){ clearInterval(timerId); return; }
  S.left = Math.max(0, Math.round((S.prog.deadline - Date.now())/1000));
  var el = $('#timer');
  if(el){
    el.textContent = fmtTime(S.left);
    if(S.left <= 300) el.classList.add('low'); else el.classList.remove('low');
  }
  if(S.left <= 0){ clearInterval(timerId); doSubmit(true); }
}