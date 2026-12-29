/* ================= 存储层 ================= */
var K_DB = 'ahjikao_db_v1', K_SESSION = 'ahjikao_session_v1', K_PROG = 'ahjikao_prog_';
var hasLS = (function(){ try{ localStorage.setItem('__t','1'); localStorage.removeItem('__t'); return true; }catch(e){ return false; } })();
var memStore = {};
var store = {
  get: function(k){ if(hasLS){ try{ return localStorage.getItem(k); }catch(e){} } return (k in memStore)? memStore[k] : null; },
  set: function(k,v){ if(hasLS){ try{ localStorage.setItem(k,v); return; }catch(e){} } memStore[k]=v; },
  del: function(k){ if(hasLS){ try{ localStorage.removeItem(k); }catch(e){} } delete memStore[k]; }
};

/* ================= 工具 ================= */
function $(s, r){ return (r||document).querySelector(s); }
function esc(s){ return String(s==null?'':s).replace(/[&<>"']/g, function(c){ return {'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]; }); }
function uid(p){ return p + Math.random().toString(36).slice(2,8) + Date.now().toString(36).slice(-3); }
function fmtTime(sec){
  sec = Math.max(0, Math.floor(sec));
  var h = Math.floor(sec/3600), m = Math.floor(sec%3600/60), s = sec%60;
  var mm = (m<10?'0':'')+m, ss = (s<10?'0':'')+s;
  return h>0 ? (h + ':' + mm + ':' + ss) : (mm + ':' + ss);
}
function nowStr(ts){
  var d = new Date(ts);
  var p = function(n){ return (n<10?'0':'')+n; };
  return d.getFullYear()+'-'+p(d.getMonth()+1)+'-'+p(d.getDate())+' '+p(d.getHours())+':'+p(d.getMinutes());
}
var TYPE_NAME = { single:'单选题', multi:'多选题', judge:'判断题', fill:'填空题', essay:'解答题' };
var TYPE_TIP = { single:'选出唯一正确答案', multi:'选出所有正确答案，漏选或多选均不得分', judge:'判断正误', fill:'在输入框中填写答案', essay:'在输入框中作答，本题不自动评分' };

/* ================= 默认数据 ================= */
