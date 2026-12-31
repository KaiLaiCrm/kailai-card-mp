/* ============================================================
 * 报告详情 · 报告正文渲染
 * ------------------------------------------------------------
 * 不再展示「文件信息」表，直接渲染报告正文：
 *   封面（标题/学生/元信息/编制单位）→ 目录 → 章节（段落/表格/备注）→ 页脚
 *
 * 数据：utils/report-content.js（选科分析报告为真实内容，8 章）
 * 非选科类报告 → fallbackReport（提示可打开原件）
 *
 * 入参：name / ext / tag / date / size / mode
 * ============================================================ */

var content = require('../../../utils/report-content.js');
var careerScan = require('../../../utils/career-scan-pages.js');
var moreMod = require('../../../utils/report-contents-more.js');
var ui = require('../../../utils/ui.js');
var config = require('../../../utils/config.js');
var platform = require('../../../utils/platform.js');
var mpLive = require('../../../utils/mp-live.js');
var realMod = require('../../../utils/students-real-468.js');

/* 表格规范化：二维数组 → 带稳定 key 的对象，避免 wx:for 警告 */
function normTable(t) {
  if (!t || !t.head || !t.rows) return null;
  return {
    wide: t.head.length > 3,
    head: t.head.map(function (h, i) { return { k: i, t: h }; }),
    rows: t.rows.map(function (r, ri) {
      return {
        k: ri,
        cells: r.map(function (c, ci) { return { k: ci, t: c }; })
      };
    })
  };
}

/* 文档规范化 */
function normDoc(doc) {
  var out = {};
  for (var k in doc) { if (doc.hasOwnProperty(k)) out[k] = doc[k]; }
  /* MORE_REPORTS 用 sections → 转成 chapters 结构（与 H5 renderReport 一致） */
  if (!doc.chapters && doc.sections && doc.sections.length) {
    out.chapters = [{
      no: '01', title: '', intro: '',
      sections: doc.sections.map(function (x, i) {
        return {
          no: i + 1,
          title: x.h || x.title || '',
          paras: x.paras || [],
          items: x.items || [],
          note: x.text || x.note || '',
          table: normTable(x.table)
        };
      })
    }];
    out.toc = out.toc || doc.sections.map(function (x) { return x.h || x.title || ''; });
    out.title = out.title || doc.source || (out.kind + '报告');
    out.student = out.student || '';
    out.metaLine = out.metaLine || doc.meta || '';
    out.org = out.org || doc.source || '凯莱集团 · 学业规划中心';
    out.footer = out.footer || doc.footer || '';
    return out;
  }
  out.chapters = (doc.chapters || []).map(function (ch) {
    return {
      no: ch.no,
      title: ch.title,
      intro: ch.intro,
      sections: (ch.sections || []).map(function (sec) {
        return {
          no: sec.no,
          title: sec.title,
          paras: sec.paras || [],
          items: sec.items || [],
          note: sec.note || '',
          table: normTable(sec.table)
        };
      })
    };
  });
  return out;
}

Page({
  data: {
    mode: 'parent',
    isScan: false,
    scanPages: [],
    scanTotal: 22,
    doc: null,
    file: null,
    chCount: 0
  },

  onLoad: function (options) {
    var mode = options.mode === 'staff' ? 'staff' : 'parent';
    var name = decodeURIComponent(options.name || '');
    var tag = decodeURIComponent(options.tag || '');
    var ext = options.ext || 'pdf';
    var demo = mode === 'parent' && !!config.mockSnapshot && platform.envVersion() === 'develop';
    var that = this;
    if (mode === 'parent' && !demo) {
      mpLive.ensureSession(false).then(function (sess) {
        var sid = Number(sess && sess.student_id);
        if (!sess || sess.role !== 'parent' || !sid) throw new Error('student binding unavailable');
        return mpLive.getArchiveRecords(sid).then(function (records) {
          var match = (records || []).filter(function (r) {
            return String(r.name || r.file_name || '') === name && String(r.category || r.tag || '') === tag;
          })[0];
          if (!match || !match.url) throw new Error('report source unavailable');
          that.openAuthorizedFile(match);
        });
      }).catch(function () {
        that.setData({ mode: mode, unavailable: true, doc: null, file: null, isScan: false });
        wx.setNavigationBarTitle({ title: '报告暂不可用' });
      });
      return;
    }
    if (mode === 'parent') {
      var allowedNames = (realMod.getRealStudent(468).reports || []).map(function (r) { return r.name; });
      if (allowedNames.indexOf(name) < 0) {
        this.setData({ mode: mode, unavailable: true, doc: null, file: null, isScan: false });
        wx.setNavigationBarTitle({ title: '报告暂不可用' });
        return;
      }
    }

    /* ★ 扫描版全链条档案 → 逐页原件图片（与 H5 一致） */
    if (name.indexOf('全链条学业规划档案') > -1 || tag.indexOf('生涯规划') > -1) {
      this.setData({
        mode: mode,
        isScan: true,
        scanPages: careerScan.CAREER_PAGES,
        scanTotal: 22,
        file: { name: name, ext: ext, tag: tag || '生涯规划', date: options.date || '', size: decodeURIComponent(options.size || '') }
      });
      wx.setNavigationBarTitle({ title: '全链条学业规划档案 · 原件' });
      return;
    }

    /* ★ 学科学习规划报告 → 18 页扫描原件图片（与生涯规划一致，来自 CRM 学员档案原件） */
    if (name.indexOf('学科学习规划') > -1 || tag.indexOf('学科规划') > -1) {
      this.setData({
        mode: mode,
        isScan: true,
        scanPages: careerScan.STUDY_PAGES,
        scanTotal: 18,
        file: { name: name, ext: ext, tag: tag || '学科规划', date: options.date || '', size: decodeURIComponent(options.size || '') }
      });
      wx.setNavigationBarTitle({ title: '学科学习规划报告 · 原件' });
      return;
    }

    /* ★ 统一真实正文：优先 MORE_REPORTS（11 份）→ 选科全文 → 兜底 */
    var raw = moreMod.getMoreReport(name);
    if (!raw && (tag.indexOf('选科') > -1 || name.indexOf('选科分析') > -1)) {
      raw = content.XUANKE;
    }
    if (!raw) raw = content.fallbackReport(name, tag);

    var doc = normDoc(raw);

    wx.setNavigationBarTitle({ title: doc.kind || '报告' });

    this.setData({
      mode: mode,
      unavailable: false,
      doc: doc,
      chCount: (doc.chapters || []).length,
      file: {
        name: name || doc.title,
        ext: ext,
        tag: tag || doc.kind,
        date: options.date || '',
        size: decodeURIComponent(options.size || '')
      }
    });
  },

  openAuthorizedFile: function (record) {
    this.setData({ mode: 'parent', unavailable: false, doc: null, isScan: false, file: record });
    wx.setNavigationBarTitle({ title: record.name || '报告原件' });
  },

  /* 打开原件（转 PDF 后 openDocument） */
  onOpenFile: function () {
    var f = this.data.file || {};
    if (f.url) {
      platform.download(f.url).then(function (path) {
        return platform.previewDocument(path, f.ext || 'pdf');
      }).catch(function () { wx.showToast({ title: '原件暂无法打开', icon: 'none' }); });
      return;
    }
    wx.showModal({
      title: '打开原件',
      content: '当前报告未提供可预览的原件地址。',
      showCancel: false,
      confirmText: '知道了'
    });
  },

  /* 转发给家长（员工端） */
  onForward: function () {
    ui.toast('已生成分享卡片，可转发给家长');
  },

  /* 家长端：联系咨询师 / 联系规划师 / 转发报告 */
  onContactConsultant: function () {
    wx.showModal({
      title: '联系咨询师',
      content: '咨询师：杨守信\n电话：138****8000\n\n正式版将唤起拨号或企业微信会话。',
      confirmText: '知道了', showCancel: false
    });
  },
  onContactPlanner: function () {
    wx.showModal({
      title: '联系规划师',
      content: '规划师：夏大勇\n电话：138****8000\n\n正式版将唤起拨号或企业微信会话。',
      confirmText: '知道了', showCancel: false
    });
  },
  onForwardReport: function () {
    ui.toast('已生成报告分享卡片，可转发');
  },

  onShareAppMessage: function () {
    var d = this.data.doc || {};
    return {
      title: d.title || '报告',
      path: '/pages/student/report/index?name=' + encodeURIComponent(d.title || '') +
            '&tag=' + encodeURIComponent(d.kind || '') + '&ext=pdf'
    };
  }
});
