function viewAdminPapers(){
  var h = '';
  if(S.manageId){
    var p = DB.papers.filter(function(x){ return x.id===S.manageId; })[0];
    if(!p){ S.manageId=null; return viewAdminPapers(); }
    h += '<div class="sec"><div class="sec-h"><h3>题目管理 · '+esc(p.title)+'</h3><span class="sp"></span>'
      + '<button class="btn sm" data-act="papers-back">返回试卷列表</button>'
      + '<button class="btn sm primary" data-act="q-new">添加题目</button></div>';
    if(!p.questions.length) h += '<div class="empty">这套试卷还没有题目</div>';
    p.questions.forEach(function(q,i){
      h += '<div class="row"><div class="row-main"><div class="row-t">'+(i+1)+'. '+esc(String(q.stem).slice(0,60))+(String(q.stem).length>60?'…':'')+'</div>'
        + '<div class="row-s">'+TYPE_NAME[q.type]+' · '+q.score+' 分 · 答案：'+esc(Array.isArray(q.answer)? q.answer.join(''):q.answer)+'</div></div>'
        + '<div class="row-btns"><button class="btn sm" data-act="q-edit" data-i="'+i+'">编辑</button>'
        + '<button class="btn sm danger" data-act="q-del" data-i="'+i+'">删除</button></div></div>';
    });
    h += '</div>';
    if(S.forms.qf && S.forms.qf.paperId===p.id) h += qFormHTML(S.forms.qf);
    return h;
  }

  h += '<div class="sec"><div class="sec-h"><h3>试卷列表</h3><span class="sp"></span>'
    + '<button class="btn sm primary" data-act="p-new">新建试卷</button></div>';
  if(!DB.papers.length) h += '<div class="empty">暂无试卷</div>';
  DB.papers.forEach(function(p){
    h += '<div class="row"><div class="row-main"><div class="row-t">'+esc(p.title)+'</div>'
      + '<div class="row-s">'+esc(p.subject||'综合')+' · '+p.questions.length+' 题 · 满分 '+paperTotal(p)+' 分 · 限时 '+p.duration+' 分钟</div></div>'
      + '<div class="row-btns"><button class="btn sm" data-act="p-manage" data-id="'+p.id+'">题目</button>'
      + '<button class="btn sm" data-act="p-edit" data-id="'+p.id+'">设置</button>'
      + '<button class="btn sm danger" data-act="p-del" data-id="'+p.id+'">删除</button></div></div>';
  });
  h += '</div>';
  if(S.forms.pf && S.forms.pf.open) h += pFormHTML(S.forms.pf);
  return h;
}
function pFormHTML(f){
  var isNew = !f.id;
  return '<div class="sec" style="border-color:#cddcf6;background:#fbfdff">'
    + '<div class="sec-h"><h3>'+(isNew?'新建试卷':'编辑试卷信息')+'</h3></div>'
    + '<div class="form-grid">'
    + '  <div class="full"><label class="muted" style="font-size:13px">试卷名称</label><input class="inp" data-in="pf.title" value="'+esc(f.title||'')+'" placeholder="例：高二物理期末模拟卷"></div>'
    + '  <div><label class="muted" style="font-size:13px">科目</label><input class="inp" data-in="pf.subject" value="'+esc(f.subject||'')+'" placeholder="例：物理"></div>'
    + '  <div><label class="muted" style="font-size:13px">限时（分钟）</label><input class="inp" type="number" min="1" data-in="pf.duration" value="'+esc(f.duration||60)+'"></div>'
    + '  <div class="full"><label class="muted" style="font-size:13px">说明（可留空）</label><input class="inp" data-in="pf.desc" value="'+esc(f.desc||'')+'"></div>'
    + '</div>'
    + '<div style="display:flex;gap:10px;margin-top:14px"><button class="btn primary" data-act="p-save">保存</button>'
    + '<button class="btn" data-act="p-cancel">取消</button></div></div>';
}
function qFormHTML(f){
  var type = f.type||'single';
  return '<div class="sec" style="border-color:#cddcf6;background:#fbfdff">'
    + '<div class="sec-h"><h3>'+(f.id?'编辑题目':'添加题目')+'</h3><span class="sp"></span><span class="pill">'+(f.editIndex!=null?('第 '+(f.editIndex+1)+' 题'):'新题')+'</span></div>'
    + '<div class="form-grid">'
    + '  <div><label class="muted" style="font-size:13px">题型</label><select class="inp" data-in="qf.type">'
    +      ['single','multi','judge','fill','essay'].map(function(t){ return '<option value="'+t+'"'+(type===t?' selected':'')+'>'+TYPE_NAME[t]+'</option>'; }).join('')
    + '  </select></div>'
    + '  <div><label class="muted" style="font-size:13px">分值</label><input class="inp" type="number" min="0" data-in="qf.score" value="'+esc(f.score!=null?f.score:10)+'"></div>'
    + '  <div class="full"><label class="muted" style="font-size:13px">题干</label><textarea class="inp" rows="4" data-in="qf.stem" placeholder="输入题目内容，可换行">'+esc(f.stem||'')+'</textarea></div>'
    + (type==='single'||type==='multi'
        ? '  <div class="full"><label class="muted" style="font-size:13px">选项（每行一个，以 A. B. C. 开头）</label><textarea class="inp" rows="5" data-in="qf.options" placeholder="A. 选项一\nB. 选项二\nC. 选项三">'+esc(f.optionsText||'')+'</textarea></div>'
        : '')
    + (type==='judge' ? '  <div class="full"><div class="hintline">判断题选项固定为「正确 / 错误」。</div></div>' : '')
    + '  <div class="full"><label class="muted" style="font-size:13px">'+(type==='essay'?'参考答案':'正确答案')+'</label><input class="inp" data-in="qf.answer" value="'+esc(f.answer||'')+'" placeholder="'
    +      (type==='single'?'例：B':type==='multi'?'例：ACD':type==='judge'?'填「对」或「错」':type==='fill'?'多个可接受答案用 | 分隔，例：11|11.0':'输入参考答案')
    + '"></div>'
    + '  <div class="full"><label class="muted" style="font-size:13px">解析（可留空）</label><textarea class="inp" rows="3" data-in="qf.analysis">'+esc(f.analysis||'')+'</textarea></div>'
    + '</div>'
    + '<div style="display:flex;gap:10px;margin-top:14px"><button class="btn primary" data-act="q-save">保存题目</button>'
    + '<button class="btn" data-act="q-cancel">取消</button></div>'
    + '</div>';
}
function viewAdminUsers(){
  var h = '<div class="sec"><div class="sec-h"><h3>考生账号</h3><span class="sp"></span>'
    + '<button class="btn sm primary" data-act="u-new">新增考生</button></div>';
  if(!DB.users.length) h += '<div class="empty">暂无考生账号</div>';
  DB.users.forEach(function(u){
    h += '<div class="row"><div class="row-main"><div class="row-t">'+esc(u.name||u.username)+'</div>'
      + '<div class="row-s">用户名：<span class="code">'+esc(u.username)+'</span> · 密码：<span class="code">'+esc(u.password)+'</span></div></div>'
      + '<div class="row-btns"><button class="btn sm" data-act="u-edit" data-id="'+u.id+'">修改</button>'
      + '<button class="btn sm danger" data-act="u-del" data-id="'+u.id+'">删除</button></div></div>';
  });
  h += '</div>';
  if(S.forms.uf && S.forms.uf.open) h += uFormHTML(S.forms.uf, 'uf');
  return h;
}
function viewAdminAdmins(){
  var h = '<div class="sec"><div class="sec-h"><h3>管理员账号</h3><span class="sp"></span>'
    + '<button class="btn sm primary" data-act="admf-new">新增管理员</button></div>'
    + '<div class="hintline" style="margin-bottom:10px">可设置多组管理员账号，每组账号都能独立登录后台。</div>';
  DB.admins.forEach(function(a){
    var self = S.user && S.user.username===a.username;
    h += '<div class="row"><div class="row-main"><div class="row-t">'+esc(a.name||a.username)+(self?' <span class="pill">当前账号</span>':'')+'</div>'
      + '<div class="row-s">用户名：<span class="code">'+esc(a.username)+'</span> · 密码：<span class="code">'+esc(a.password)+'</span></div></div>'
      + '<div class="row-btns"><button class="btn sm" data-act="admf-edit" data-id="'+a.id+'">修改</button>'
      + (DB.admins.length>1 ? '<button class="btn sm danger" data-act="admf-del" data-id="'+a.id+'">删除</button>' : '<button class="btn sm" disabled>至少保留一个</button>')
      + '</div></div>';
  });
  h += '</div>';
  if(S.forms.admf && S.forms.admf.open) h += uFormHTML(S.forms.admf, 'admf');
  return h;
}