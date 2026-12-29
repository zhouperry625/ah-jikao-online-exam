/* ===== v5 升级：新增生物、思想政治预测卷各两套（自编模拟） ===== */
function v5PaperSet(){
  return [v5Bio1(), v5Bio2(), v5Pol1(), v5Pol2()];
}
(function v5Boot(){
  var V5_VER = 5;
  function inject(d){
    if(!d || !d.papers) return d;
    v5PaperSet().forEach(function(np){
      var exists = d.papers.some(function(p){
        return p && (p.id === np.id || p.title === np.title);
      });
      if(!exists) d.papers.push(np);
    });
    d.version = V5_VER;
    return d;
  }
  // “恢复默认数据”时也包含新试卷
  try{
    var __v5DefaultDB = defaultDB;
    defaultDB = function(){ return inject(__v5DefaultDB()); };
  }catch(e){ if(window && window.console) console.error('v5 wrap defaultDB failed', e); }
  // 老版本浏览器本地数据：启动后自动补齐，不覆盖已有试卷与账号
  try{
    if(typeof DB !== 'undefined' && DB && DB.papers){
      var before = DB.papers.length;
      inject(DB);
      if(DB.papers.length !== before || DB.version !== V5_VER){
        if(typeof saveDB === 'function') saveDB();
      }
    }
  }catch(e){ if(window && window.console) console.error('v5 inject failed', e); }
})();
