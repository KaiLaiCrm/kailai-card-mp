/* ============================================================
 * 公共工具函数（自 app.js 抽取，去掉 DOM 依赖）
 * ============================================================ */

/* 头像底色分组：按首字符取模，与原实现一致 */
function avatarCls(n) {
  var s = String(n || '');
  var c = s.length ? s.charCodeAt(0) : 0;
  return ['', 'g2', 'g3', 'g4', 'g5'][c % 5];
}

/* 手机号脱敏 */
function maskMobile(m) {
  return m ? String(m).replace(/^(\d{3})\d{4}(\d{4})$/, '$1****$2') : '—';
}

/* 金额千分位（统一带 ¥，修正原型里裸数字的问题） */
function yuan(n) {
  if (n === null || n === undefined || n === '') return '—';
  return '¥' + Number(n).toLocaleString();
}

/* 日期：8 位数字 → MM-DD */
function mmdd(v) {
  var s = String(v || '').replace(/[^0-9]/g, '');
  return s.length >= 8 ? s.slice(4, 6) + '-' + s.slice(6, 8) : String(v || '');
}

/* 数组分页 */
function chunks(arr, n) {
  var r = [];
  for (var i = 0; i < (arr || []).length; i += n) r.push(arr.slice(i, i + n));
  return r;
}

module.exports = { avatarCls: avatarCls, maskMobile: maskMobile, yuan: yuan, mmdd: mmdd, chunks: chunks };
