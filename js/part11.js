function viewAdminAI(){
  var c = aiCfg();
  if(!S.forms.ai) S.forms.ai = {};
  var f = S.forms.ai;
  if(f.endpoint==null) f.endpoint = c.endpoint;
  if(f.model==null) f.model = c.model;
  return '<div class="sec"><div class="sec-h"><h3>DeepSeek 主观题批改</h3>'
    + '<span class="st '+(c.apiKey?'st-done':'st-doing')+'">'+(c.apiKey?'已配置':'未配置')+'</span></div>'
    + '<div class="hintline" style="margin-bottom:12px">保存后，学生交卷可在成绩页点击「DeepSeek 批改主观题」，得到每题得分、评语和修改建议。API 密钥只保存在当前浏览器，不会写入网页源码或数据备份。</div>'
    + '<div class="form-grid">'
    + '  <div class="full"><label class="muted" style="font-size:13px">API Key</label><input class="inp" type="password" autocomplete="off" data-in="ai.apiKey" value="" placeholder="'+(c.apiKey?'已保存，输入新 Key 可替换':'粘贴你的 DeepSeek API Key')+'"></div>'
    + '  <div class="full"><label class="muted" style="font-size:13px">接口地址</label><input class="inp code" data-in="ai.endpoint" value="'+esc(f.endpoint)+'"></div>'
    + '  <div><label class="muted" style="font-size:13px">模型</label><input class="inp code" data-in="ai.model" value="'+esc(f.model)+'"></div>'
    + '</div>'
    + '<div style="display:flex;gap:10px;margin-top:14px;flex-wrap:wrap"><button class="btn primary" data-act="ai-save">保存设置</button>'
    + (c.apiKey? '<button class="btn danger" data-act="ai-clear">清除本机密钥</button>' : '')
    + '</div><div class="hintline" style="margin-top:10px">请只在个人设备上保存密钥；公共电脑使用后请清除。调用 API 产生的费用由你的 DeepSeek 账户承担。AI 评分仅供学习参考，不能替代教师正式阅卷。</div></div>';
}
function aiSave(){
  var c = aiCfg(), f = S.forms.ai||{};
  var endpoint = String(f.endpoint||c.endpoint).trim();
  var model = String(f.model||c.model).trim();
  var key = String(f.apiKey||'').trim() || c.apiKey;
  if(!/^https:\/\/api\.deepseek\.com(\/|$)/.test(endpoint)) return toast('请使用 DeepSeek 官方 HTTPS 接口地址');
  if(!model) return toast('请填写模型名称');
  if(!key) return toast('请先粘贴 API Key');
  saveAICfg({ endpoint:endpoint, model:model, apiKey:key });
  S.forms.ai = { endpoint:endpoint, model:model, apiKey:'' };
  toast('DeepSeek 设置已保存'); render();
}
function aiClear(){
  S.modal = { title:'清除 API Key', msg:'只会删除当前浏览器保存的 DeepSeek 密钥，不影响试卷和历史成绩。', okText:'清除', onOk:function(){
    var c=aiCfg(); c.apiKey=''; saveAICfg(c); S.forms.ai={}; toast('已清除'); render();
  }}; render();
}
function resultPaper(){
  return S.resultFrom==='attempts' ? S.reviewPaper : curPaper();
}
function aiTotals(r){
  var got=0, count=0;
  (r.detail||[]).forEach(function(d){
    if(d.q && d.q.type==='essay' && d.ai){ got += Number(d.ai.score)||0; count++; }
  });
  return { got:got, count:count, max:Math.max(0,(r.total||0)-(r.objTotal||0)) };
}
function aiPanelHTML(r){
  var t = aiTotals(r), c=aiCfg();
  var btn = S.aiBusy
    ? '<button class="btn sm" disabled>AI 批改中，请稍候…</button>'
    : '<button class="btn primary sm" data-act="ai-grade">'+(t.count? '重新批改主观题' : 'DeepSeek 批改主观题')+'</button>';
  return '<div class="ai-panel"><div><b>主观题智能批改</b><div class="muted" style="font-size:12.5px">'
    + (t.count? ('已完成 '+t.count+' 题 AI 批改，得分仅供参考') : (c.apiKey? '已配置 DeepSeek，可批改得分与评语' : '需先由管理员在后台「AI 批改」中保存 API Key'))
    + '</div></div><div class="row-btns">'+btn+'</div>'
    + (S.aiError? '<div class="ai-error">'+esc(S.aiError)+'</div>' : '')
    + '</div>';
}
function aiFeedbackHTML(ai){
  if(!ai) return '';
  return '<div class="ai-feedback"><div class="ai-feedback-h"><b>DeepSeek 批改</b><span>'+esc(ai.score)+' / '+esc(ai.max)+' 分</span></div>'
    + '<div><b>评语：</b>'+esc(ai.feedback||'—')+'</div>'
    + (ai.strengths? '<div><b>优点：</b>'+esc(ai.strengths)+'</div>' : '')
    + (ai.improvements? '<div><b>修改建议：</b>'+esc(ai.improvements)+'</div>' : '')
    + '<div class="muted" style="font-size:11.5px">AI 评分仅供学习参考，请以教师评阅为准。</div></div>';
}
function buildAIPrompt(p, items){
  var data = items.map(function(x){
    return { id:x.d.q.id, questionNumber:x.index+1, maxScore:Number(x.d.q.score)||0,
      stem:x.d.q.stem, referenceAnswer:x.d.q.answer||'', analysis:x.d.q.analysis||'',
      studentAnswer:String(x.d.ua||'').trim() };
  });
  return '请批改试卷《'+String(p&&p.title||'未命名试卷')+'》的下列主观题。'
    + '要求：以参考答案和评分说明为主要依据，允许意思相近的合理表述；按要点给分，不得超出该题满分；未作答或完全无关给 0 分；'
    + '评语要具体指出得分依据，优点和修改建议要简洁、可操作。'
    + '只返回一个 JSON 对象，不要 Markdown 代码块，格式为：'
    + '{"grades":[{"id":"题目id","score":0,"feedback":"评语","strengths":"优点","improvements":"修改建议"}]}。'
    + 'grades 必须覆盖每道题，id 原样返回，score 为数字。\n题目数据：\n'+JSON.stringify(data);
}
function parseAIContent(content){
  var text = String(content||'').trim();
  text = text.replace(/^```(?:json)?\s*/i,'').replace(/\s*```$/,'');
  var first=text.indexOf('{'), last=text.lastIndexOf('}');
  if(first>=0 && last>first) text=text.slice(first,last+1);
  var obj=JSON.parse(text);
  if(!obj || !Array.isArray(obj.grades)) throw new Error('返回内容缺少 grades');
  return obj.grades;
}
async function runAIGrading(){
  if(S.aiBusy) return;
  var r=S.result, p=resultPaper();
  if(!r || !p) return;
  var c=aiCfg();
  if(!c.apiKey){ S.aiError='尚未配置 API Key。请使用管理员账号进入后台「AI 批改」保存后再试。'; render(); return; }
  var items=[];
  (r.detail||[]).forEach(function(d,i){ if(d.q && d.q.type==='essay') items.push({d:d,index:i}); });
  if(!items.length){ S.aiError='这套试卷没有需要批改的主观题。'; render(); return; }
  if(!items.some(function(x){ return String(x.d.ua||'').trim(); })){ S.aiError='主观题均未作答，本次无需调用 AI。'; render(); return; }
  S.aiBusy=true; S.aiError=''; render();
  var ctx={ username:S.user?S.user.username:'anon', pid:S.paperId, result:r,
            review:S.resultFrom==='attempts', attemptId:S.resultFrom==='attempts'&&S.reviewAttempt?S.reviewAttempt.id:null,
            submitAt:S.prog?S.prog.submitAt:null };
  var controller = new AbortController();
  var timeout = setTimeout(function(){ controller.abort(); }, 90000);
  try{
    var resp = await fetch(c.endpoint, {
      method:'POST',
      headers:{ 'Content-Type':'application/json', 'Authorization':'Bearer '+c.apiKey },
      body:JSON.stringify({ model:c.model, messages:[
        {role:'system',content:'你是严谨、公正的主观题阅卷老师，只输出符合要求的 JSON。'},
        {role:'user',content:buildAIPrompt(p,items)}
      ], temperature:0.2, max_tokens:3500, stream:false, response_format:{type:'json_object'} }),
      signal:controller.signal
    });
    var raw = await resp.text();
    var data;
    try{ data=JSON.parse(raw); }catch(e){ data=null; }
    if(!resp.ok){
      var msg = data && data.error && data.error.message ? data.error.message : ('HTTP '+resp.status);
      throw new Error('DeepSeek 接口返回错误：'+msg);
    }
    var content = data && data.choices && data.choices[0] && data.choices[0].message && data.choices[0].message.content;
    var grades=parseAIContent(content), used=0;
    items.forEach(function(x){
      var g=grades.filter(function(v){ return v && v.id===x.d.q.id; })[0];
      if(!g) return;
      var max=Number(x.d.q.score)||0;
      var score=Number(g.score);
      if(!isFinite(score)) score=0;
      score=Math.max(0,Math.min(max,score));
      score=Math.round(score*2)/2;
      x.d.ai={ score:score, max:max, feedback:String(g.feedback||''), strengths:String(g.strengths||''),
               improvements:String(g.improvements||''), model:c.model, at:Date.now() };
      used++;
    });
    if(!used) throw new Error('AI 返回的题目编号无法匹配，未写入成绩');
    persistAIResult(ctx);
    S.aiError='';
    toast('主观题批改完成');
  }catch(e){
    var msg = e && e.name==='AbortError' ? '请求超时，请检查网络后重试。' : (e && e.message ? e.message : '网络请求失败');
    if(/Failed to fetch|NetworkError|Load failed/i.test(msg)) msg='无法连接 DeepSeek，请检查网络或稍后重试。';
    S.aiError=msg;
  }finally{
    clearTimeout(timeout); S.aiBusy=false; render();
  }
}