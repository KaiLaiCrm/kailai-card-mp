/* ============================================================
 * 生成专属海报页 · pages/poster（2026-09-19 新增）
 * ------------------------------------------------------------
 * ★★ 与「分享海报」的本质区别（务必分清，别再把两者合并）★★
 *   · 分享海报（pages/promote 的 poster 抽屉）
 *       = 转发【公司已做好的现成通用海报】，产出是一条小程序卡片消息，
 *         内容原样不变，客户点开落到 publiccard?poster=id。
 *   · 生成海报（本页）
 *       = 现场【合成一张带咨询师自己二维码的专属海报】，产出是一张图片，
 *         可保存到相册 / 发朋友圈，谁扫加谁（扫码带 sid 归因）。
 * ------------------------------------------------------------
 * 技术要点（都是踩过的坑）：
 *   ① 用 canvas 2d（type="2d"）而不是废弃的 <canvas canvas-id>：
 *      旧接口真机上尺寸/清晰度都不可控，2d 接口用 dpr 缩放一次到位。
 *   ② 画布尺寸分「逻辑像素」与「实际像素」：
 *      canvas.width  = 逻辑宽 × dpr
 *      ctx.scale(dpr, dpr)  之后，所有绘制坐标都按逻辑像素写，
 *      换机型（dpr 2 / 2.5 / 3）排版不会漂移。
 *   ③ 字体必须在 ctx.font 里显式写 px，小程序不认 rpx；字重只给 normal / bold。
 *   ④ canvasToTempFilePath 要在 draw 回调之后延迟一点调用：
 *      真机上 2d canvas 的最后一帧还没合成完就取图，会拿到空白图。
 *   ⑤ 保存相册要申请作用域：拒绝后不能再弹，必须引导去 wx.openSetting。
 *   ⑥ 二维码位置：测试版画「示意码」（带三个定位角的方块阵）；
 *      正式版走云函数 wxacode.getUnlimited 拿真码 → 上传云存储 → drawImage 贴上。
 *      —— 切换只需把 drawQrcode() 里那一段换成 drawImage(imgUrl, ...)。
 * ============================================================ */
var dataMod = require('../../utils/data.js');
var ui = require('../../utils/ui.js');
var track = require('../../utils/track.js');
var DB = dataMod.DB;

/* 主题色：canvas 不认 CSS 渐变字符串，必须用 RGB 数组自己 createLinearGradient */
var PALETTE = DB.posterPalette || {};
var SIZES = DB.posterSize || [];

function themeOf(name) {
  return PALETTE[name] || PALETTE.blue || { from: [43, 127, 255], to: [91, 140, 255] };
}

function sizeOf(key) {
  for (var i = 0; i < SIZES.length; i++) {
    if (SIZES[i].key === key) return SIZES[i];
  }
  return SIZES[0];
}

Page({
  data: {
    /* 画布与版式 */
    sizeKey: 'chat',
    sizes: [],
    canvasW: 300,          /* 屏幕上的展示尺寸（px），按画布比例算 */
    canvasH: 300,
    /* 画布展示尺寸：预拼成整串内联样式（避免 wxml「字面 CSS + 绑定」混写红线） */
    canvasStyle: 'width:300px;height:300px',
    drawing: false,
    drawn: false,
    /* 模板 */
    tpl: null,
    tplId: '',
    kind: 'act',
    /* 咨询师信息（只取可公开字段） */
    me: {},
    /* 保存结果 */
    tempPath: ''
  },

  onLoad: function (options) {
    var opt = options || {};
    var tplId = opt.tpl || 'po54';

    /* 找模板：活动模板 + 通用名片模板都在 DB.posters 里，用 kind 区分 */
    var tpl = null;
    (DB.posters || []).forEach(function (p) { if (p.id === tplId) tpl = p; });
    /* 非法 id → 退回通用名片模板（一定存在），不报错 */
    if (!tpl) {
      (DB.posters || []).forEach(function (p) { if (!tpl && p.kind === 'card') tpl = p; });
    }

    var me = DB.me || {};
    this.setData({
      tplId: tpl ? tpl.id : '',
      tpl: tpl,
      kind: tpl && tpl.kind === 'card' ? 'card' : 'act',
      sizes: SIZES.map(function (s) { return { key: s.key, name: s.name, desc: s.desc, ratio: s.ratio }; }),
      me: {
        staff_realname: me.staff_realname,
        post: me.post,
        company: me.company,
        phone: me.phone,
        wechat: me.wechat
      }
    });

    /* 埋点：用自定义事件记录「谁生成了哪张海报」 */
    track.start({
      sid: (opt.sid) || '',
      channel: (opt.ch) || '',
      level: (opt.lvl) || 0,
      page: 'poster'
    });
    track.section('poster');
    track.action('make_open', { id: tpl ? tpl.id : '', name: tpl ? tpl.name : '' });
  },

  onReady: function () {
    this.syncCanvasSize();
    /* 首次绘制等一帧，避免节点还没布局完就拿不到 canvas */
    var self = this;
    setTimeout(function () { self.draw(); }, 60);
  },
  onShow: function () { track.show(); },
  onHide: function () { track.hide('hide'); },
  onUnload: function () { track.hide('unload'); },

  /* ---------- 版式切换（聊天版 1:1 / 朋友圈版 3:4） ---------- */
  onSize: function (e) {
    var key = e.currentTarget.dataset.key;
    if (!key || key === this.data.sizeKey) return;
    track.action('poster_layout', { id: key, name: key });
    this.setData({ sizeKey: key, drawn: false, tempPath: '' });
    this.syncCanvasSize();
    var self = this;
    setTimeout(function () { self.draw(); }, 60);
  },

  /* 按画布宽高比算出「屏幕展示尺寸」（屏幕宽 750rpx 对应 375px，左右各留 24px） */
  syncCanvasSize: function () {
    var s = sizeOf(this.data.sizeKey);
    var maxW = 327;                             /* 375 - 24*2 */
    var maxH = s.height / s.width * maxW;       /* 等比 */
    var capH = 420;                             /* 屏幕内可用的最大高度，避免封面顶到按钮区 */
    var w, h;
    if (maxH > capH) { h = capH; w = capH * s.width / s.height; }
    else { w = maxW; h = maxH; }
    this._cssW = Math.round(w);
    this._cssH = Math.round(h);
    this.setData({
      canvasW: this._cssW,
      canvasH: this._cssH,
      /* 展示尺寸同样预拼成整串（canvas 的宽高用 px 写死，避免 rpx 换算误差） */
      canvasStyle: 'width:' + this._cssW + 'px;height:' + this._cssH + 'px'
    });
  },

  /* ============================================================
   * 核心：canvas 2d 绘制专属海报
   * 图层顺序（从下往上）：渐变底 → 装饰圆 → 品牌行 → 角标 → 主标题 →
   *   副标题 → 活动信息 → 代言人区 → 二维码 → 落款
   * ============================================================ */
  draw: function () {
    var self = this;
    var s = sizeOf(this.data.sizeKey);
    var tpl = this.data.tpl || {};
    var me = this.data.me || {};
    /* ⚠️ kind 必须在回调外先取好：
       exec(cb) 的回调里 this 已不是页面实例（真机同样如此），
       回调内一律用 self，不要写 this.data.xxx —— 否则活动模板会画不出活动信息。 */
    var kind = this.data.kind;

    this.setData({ drawing: true });

    wx.createSelectorQuery()
      .select('#posterCanvas')
      .fields({ node: true, size: true })
      .exec(function (res) {
        var item = res && res[0];
        if (!item || !item.node) {
          self.setData({ drawing: false });
          ui.toast('画布初始化失败，请重试');
          return;
        }
        var canvas = item.node;
        var ctx = canvas.getContext('2d');
        var dpr = 2;
        try { dpr = (wx.getWindowInfo && wx.getWindowInfo().pixelRatio) || 2; } catch (e) { dpr = 2; }

        /* ② 实际像素 = 逻辑 × dpr；scale 后坐标全按逻辑写 */
        canvas.width = s.width * dpr;
        canvas.height = s.height * dpr;
        ctx.scale(dpr, dpr);

        var W = s.width, H = s.height;
        var pal = themeOf(tpl.theme);
        var L = s.layout || {};

        /* --- 1) 渐变底 --- */
        var g = ctx.createLinearGradient(0, 0, W, H);
        g.addColorStop(0, 'rgb(' + pal.from.join(',') + ')');
        g.addColorStop(1, 'rgb(' + pal.to.join(',') + ')');
        ctx.fillStyle = g;
        ctx.fillRect(0, 0, W, H);

        /* --- 2) 装饰圆（右上淡光斑，纯装饰；不用阴影/模糊，真机性能友好） --- */
        ctx.globalAlpha = 0.12;
        ctx.fillStyle = '#FFFFFF';
        ctx.beginPath();
        ctx.arc(W * 0.86, H * 0.14, W * 0.24, 0, Math.PI * 2);
        ctx.fill();
        ctx.beginPath();
        ctx.arc(W * 0.12, H * 0.92, W * 0.18, 0, Math.PI * 2);
        ctx.fill();
        ctx.globalAlpha = 1;

        /* --- 3) 品牌行：logo 方块 + 品牌名 --- */
        var by = L.brandY || 64;
        ctx.fillStyle = 'rgba(255,255,255,0.92)';
        roundRect(ctx, 48, by - 22, 34, 34, 9);
        ctx.fill();
        ctx.fillStyle = 'rgb(' + pal.from.join(',') + ')';
        ctx.font = 'bold 20px sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText('莱', 48 + 17, by - 4);
        ctx.textAlign = 'left';
        ctx.fillStyle = 'rgba(255,255,255,0.95)';
        ctx.font = 'bold 22px sans-serif';
        ctx.fillText('凯莱教育 · 莱名校', 94, by - 4);

        /* --- 4) 右上角标（活动模板才有） --- */
        if (tpl.tag) {
          ctx.font = '20px sans-serif';
          var tagW = ctx.measureText(tpl.tag).width + 28;
          ctx.fillStyle = 'rgba(255,255,255,0.94)';
          roundRect(ctx, W - 48 - tagW, by - 26, tagW, 38, 19);
          ctx.fill();
          ctx.fillStyle = '#1F2733';
          ctx.textAlign = 'center';
          ctx.fillText(tpl.tag, W - 48 - tagW / 2, by - 6);
          ctx.textAlign = 'left';
        }

        /* --- 5) 主标题（长标题自动折行，最多 2 行） ---
           ⚠️ wrapText 返回实际行数：标题占 2 行时，下面的副标题/信息/白卡必须
              整体下推「多出来那一行」的高度，否则第二行标题会压住副标题
              （曾出现：po47「哈三中专场 · 名校升学规划沙龙」第二行压在副标题上）。 --- */
        var ty = L.titleY || 250;
        var titleLineH = 62;
        ctx.fillStyle = '#FFFFFF';
        ctx.font = 'bold 52px sans-serif';
        var titleLines = wrapText(ctx, tpl.title || '', 48, ty, W - 96, titleLineH, 2);
        var push = Math.max(0, titleLines - 1) * titleLineH;    /* 标题多占的行 → 整体下推量 */

        /* --- 6) 副标题（1 行，超出省略） --- */
        var sy = (L.subY || 320) + push;
        ctx.fillStyle = 'rgba(255,255,255,0.88)';
        ctx.font = '26px sans-serif';
        ctx.fillText(ellipsis(ctx, tpl.sub || '', W - 96), 48, sy);

        /* --- 7) 活动信息（时间 · 地点 / 期次） --- */
        var my = (L.metaY || 392) + push;
        ctx.fillStyle = 'rgba(255,255,255,0.92)';
        ctx.font = '24px sans-serif';
        if (kind === 'act') {
          ctx.fillText('🕒 ' + (tpl.date || '') + '  ' + (tpl.timeText || ''), 48, my);
          ctx.fillText('📍 ' + ellipsis(ctx, tpl.place || '', W - 150), 48, my + 36);
        } else {
          /* 通用名片版：放「差异化的信任点」，不要与副标题重复
             （副标题已写「8 年一线经验 · 服务 400+ 家庭 · 转介绍率 43%」，这里换维度） */
          ctx.fillText('🏆 2025 年度金牌规划师 · 团队转介绍率第一', 48, my);
          ctx.fillText('🎯 哈三中 / 德强 / 中实 等省重点校情熟悉', 48, my + 36);
        }

        /* --- 8) 代言人区（白底圆角卡：姓名 + 职位 + 电话）
           ⚠️ 白卡只占左侧，右边留给二维码（两者并排，避免原来二维码压住职位/电话）。
           间隙要够：二维码还有 12px 白色内边距，cardR 必须再往左让，否则白卡直角会插进二维码圆角。 --- */
        var ny = (L.nameY || 470) + push;
        var cardH = L.cardH || 116;
        var qs = L.qrSize || Math.round(W * 0.18);      /* 二维码边长（独立锚点） */
        var qx = W - (L.qrRight || 48) - qs;            /* 二维码左边界 */
        var qPad = 12;                                  /* 二维码白色底的内边距 */
        /* 白卡右边界 = 二维码白底左沿 - 间隙，避免视觉相撞 */
        var cardR = qx - qPad - 28;
        var cardW = cardR - 48;
        ctx.fillStyle = 'rgba(255,255,255,0.96)';
        roundRect(ctx, 48, ny, cardW, cardH, 18);
        ctx.fill();

        /* 头像圆 */
        var avR = Math.round(cardH * 0.33);
        ctx.fillStyle = 'rgb(' + pal.from.join(',') + ')';
        ctx.beginPath();
        ctx.arc(48 + avR + 16, ny + cardH / 2, avR, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#FFFFFF';
        ctx.font = 'bold ' + Math.round(avR * 0.9) + 'px sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(me.staff_realname ? me.staff_realname.charAt(0) : '莱', 48 + avR + 16, ny + cardH / 2 + 1);
        ctx.textAlign = 'left';
        ctx.textBaseline = 'alphabetic';

        /* 姓名 + 职位（按收窄后的卡片宽度省略，不会顶到二维码） */
        var tx = 48 + avR * 2 + 32;
        var tW = cardR - 20 - tx;
        ctx.fillStyle = '#1F2733';
        ctx.font = 'bold 34px sans-serif';
        ctx.fillText(ellipsis(ctx, me.staff_realname || '凯莱咨询师', tW), tx, ny + 48);
        ctx.fillStyle = '#6B7686';
        ctx.font = '22px sans-serif';
        ctx.fillText(ellipsis(ctx, (me.post || '') + ' · ' + (me.company || ''), tW), tx, ny + 86);

        /* 电话（贴在卡片右下角） */
        ctx.fillStyle = '#2B7FFF';
        ctx.font = 'bold 24px sans-serif';
        ctx.textAlign = 'right';
        ctx.fillText(me.phone || '', cardR - 20, ny + 48);
        ctx.textAlign = 'left';

        /* --- 9) 二维码区（右侧圆角白底 + 示意码 / 正式版贴真码）
           垂直位置与白卡对齐（并排），不再从画布底部往上顶 --- */
        var qy = ny + Math.round((cardH - qs) / 2);
        ctx.fillStyle = '#FFFFFF';
        roundRect(ctx, qx - qPad, qy - qPad, qs + qPad * 2, qs + qPad * 2, 14);
        ctx.fill();
        self.drawQrcode(ctx, qx, qy, qs, pal);

        /* 码下提示：以「白卡 + 二维码」整块的中线居中，
           并按可用宽度省略 —— 否则长文案会冲出画布右边缘被切掉。
           注意文案是居中绘制，省略时按等宽估算（半角/全角各算一半），
           这里直接用 measureText 迭代收缩，保证真正不溢出。 */
        var tipTxt = tpl.qrHint || '扫码查看我的名片';
        ctx.font = 'bold 20px sans-serif';
        var tipCx = (48 + (qx + qs + qPad)) / 2;        /* 白卡左沿 → 二维码白底右沿 的中点 */
        var tipMaxW = (qx + qs + qPad) - 48 + 80;       /* 允许略微超出到画布边，但不越界 */
        var tipRight = W - 20;
        var tipAvail = (tipRight - tipCx) * 2;          /* 居中绘制，单侧可用 = 两侧同时受限 */
        var tipW = Math.min(tipMaxW, tipAvail);
        ctx.fillStyle = 'rgba(255,255,255,0.95)';
        ctx.textAlign = 'center';
        ctx.fillText(ellipsis(ctx, tipTxt, tipW), tipCx, qy + qs + (L.tipGap || 30));
        ctx.textAlign = 'left';

        /* --- 10) 落款（贴画布底部，与二维码提示分处上下，不再重叠）
           宽度上限 = 二维码块左沿 - 间隔，避免长 slogan 顶到二维码下方 --- */
        var slgW = (L.footerW || 0) || (qx - qPad - 48 - 24);
        ctx.fillStyle = 'rgba(255,255,255,0.82)';
        ctx.font = '20px sans-serif';
        ctx.fillText(ellipsis(ctx, tpl.slogan || '凯莱教育 · 莱名校', slgW), 48, H - (L.sloganY || 40));

        self.setData({ drawing: false, drawn: true });
        track.action('poster_drawn', { id: tpl.id || '', name: (tpl.name || '') + '#' + s.key });
      });
  },

  /* 二维码绘制 —— 测试版画「示意码」（三个定位角 + 随机点阵，不扫得出来但视觉完整）
     ★★ 正式版替换点：把本函数体换成
        ctx.drawImage(qrImage, qx, qy, qs, qs)
        —— qrImage 由云函数 wxacode.getUnlimited 生成后上传云存储、再 createImage 加载。
        其余绘制代码不用动。 */
  drawQrcode: function (ctx, x, y, size, pal) {
    var cell = size / 21;      /* 21×21 标准二维码模块数 */
    var dark = '#1F2733';

    function locator(ox, oy) {
      ctx.fillStyle = dark;
      ctx.fillRect(x + ox, y + oy, cell * 7, cell * 7);
      ctx.fillStyle = '#FFFFFF';
      ctx.fillRect(x + ox + cell, y + oy + cell, cell * 5, cell * 5);
      ctx.fillStyle = dark;
      ctx.fillRect(x + ox + cell * 2, y + oy + cell * 2, cell * 3, cell * 3);
    }
    locator(0, 0);
    locator(size - cell * 7, 0);
    locator(0, size - cell * 7);

    /* 数据区：用固定种子的伪随机点阵（每次绘制结果一致，不出「闪动的码」） */
    ctx.fillStyle = dark;
    var seed = 20260919;
    function rnd() { seed = (seed * 9301 + 49297) % 233280; return seed / 233280; }
    for (var r = 0; r < 21; r++) {
      for (var c = 0; c < 21; c++) {
        /* 跳过三个定位角区域 */
        if ((r < 8 && c < 8) || (r < 8 && c > 12) || (r > 12 && c < 8)) continue;
        if (rnd() > 0.52) ctx.fillRect(x + c * cell, y + r * cell, cell, cell);
      }
    }
    /* 中心叠一个品牌色小方块，让「示意码」一眼看出是自家的 */
    ctx.fillStyle = 'rgb(' + pal.from.join(',') + ')';
    var cs = Math.round(cell * 5);
    ctx.fillRect(x + (size - cs) / 2, y + (size - cs) / 2, cs, cs);
    ctx.fillStyle = '#FFFFFF';
    ctx.font = 'bold ' + Math.round(cell * 3.4) + 'px sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('莱', x + size / 2, y + size / 2 + 1);
    ctx.textAlign = 'left';
    ctx.textBaseline = 'alphabetic';
  },

  /* ---------- 保存到相册 ---------- */
  onSave: function () {
    var self = this;
    if (!this.data.drawn) { ui.toast('海报还在生成中，请稍候'); return; }
    track.action('poster_save', { id: this.data.tplId, name: this.data.sizeKey });

    this.toTempFile(function (path) {
      wx.saveImageToPhotosAlbum({
        filePath: path,
        success: function () {
          self.setData({ tempPath: path });
          track.action('poster_saved_ok', { id: self.data.tplId, name: self.data.sizeKey });
          ui.toast('已保存到相册，可发朋友圈啦');
        },
        fail: function (err) {
          var msg = (err && err.errMsg) || '';
          /* ⑤ 用户拒绝授权：不能再弹，必须引导去设置页开启 */
          if (msg.indexOf('auth deny') > -1 || msg.indexOf('authorize') > -1 || msg.indexOf('denied') > -1) {
            self.askSetting();
          } else if (msg.indexOf('cancel') > -1) {
            /* 用户自己取消，静默处理 */
          } else {
            ui.toast('保存失败，请重试');
          }
        }
      });
    });
  },

  /* 引导去设置页开启相册权限 */
  askSetting: function () {
    wx.showModal({
      title: '需要相册权限',
      content: '保存海报需要你允许「保存到相册」，去设置里开启一下？',
      confirmText: '去设置',
      success: function (r) {
        if (r.confirm) {
          wx.openSetting({
            success: function (s) {
              if (s && s.authSetting && s.authSetting['scope.writePhotosAlbum']) {
                ui.toast('已开启，再点一次保存即可');
              }
            }
          });
        }
      }
    });
  },

  /* ---------- 发送给好友（图片分享菜单） ---------- */
  onShareImage: function () {
    var self = this;
    if (!this.data.drawn) { ui.toast('海报还在生成中，请稍候'); return; }
    track.action('poster_share_img', { id: this.data.tplId, name: this.data.sizeKey });
    this.toTempFile(function (path) {
      if (!wx.showShareImageMenu) {
        /* 低版本微信没有这个 API → 降级提示保存后再手动发 */
        ui.toast('当前微信版本不支持，请先保存到相册再发送');
        return;
      }
      wx.showShareImageMenu({
        path: path,
        fail: function () { /* 用户取消，无需提示 */ }
      });
    });
  },

  /* canvas → 本地临时文件（④ 延迟一帧再取，避免真机拿到空白图） */
  toTempFile: function (cb) {
    var self = this;
    ui.toast('正在生成图片…');
    setTimeout(function () {
      wx.createSelectorQuery()
        .select('#posterCanvas')
        .fields({ node: true })
        .exec(function (res) {
          var item = res && res[0];
          if (!item || !item.node) { ui.toast('生成失败，请重试'); return; }
          wx.canvasToTempFilePath({
            canvas: item.node,
            fileType: 'png',
            success: function (r) { cb(r.tempFilePath); },
            fail: function () { ui.toast('生成失败，请重试'); }
          });
        });
    }, 240);
  },

  /* 换模板 */
  onSwitchTpl: function () { wx.navigateBack(); },

  /* 右上角转发：本页是"生成图片"页，转发仍是名片本身 */
  onShareAppMessage: function () {
    return {
      title: ((DB.me && DB.me.staff_realname) || '凯莱咨询师') + ' · 黑龙江升学规划咨询',
      path: '/pages/publiccard/index'
    };
  }
});

/* ============================================================
 * canvas 绘制工具函数
 * ============================================================ */

/* 圆角矩形路径（小程序 canvas 2d 没有内置 roundRect，需手绘） */
function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.lineTo(x + w - r, y);
  ctx.arc(x + w - r, y + r, r, -Math.PI / 2, 0);
  ctx.lineTo(x + w, y + h - r);
  ctx.arc(x + w - r, y + h - r, r, 0, Math.PI / 2);
  ctx.lineTo(x + r, y + h);
  ctx.arc(x + r, y + h - r, r, Math.PI / 2, Math.PI);
  ctx.lineTo(x, y + r);
  ctx.arc(x + r, y + r, r, Math.PI, Math.PI * 1.5);
  ctx.closePath();
}

/* 按最大宽度折行绘制（中文按字符切；最多 maxLines 行，末行加省略号）
   ★ 返回实际绘制行数 —— 调用方靠它判断是否需要把后续元素整体下推。 */
function wrapText(ctx, text, x, y, maxW, lineH, maxLines) {
  var chars = String(text || '').split('');
  var line = '';
  var lines = [];
  for (var i = 0; i < chars.length; i++) {
    var test = line + chars[i];
    if (ctx.measureText(test).width > maxW && line) {
      lines.push(line);
      line = chars[i];
      if (lines.length >= maxLines) break;
    } else {
      line = test;
    }
  }
  if (lines.length < maxLines && line) lines.push(line);
  for (var j = 0; j < lines.length; j++) {
    var t = lines[j];
    if (j === maxLines - 1 && j < lines.length - 1) t = t + '…';
    ctx.fillText(t, x, y + j * lineH);
  }
  return lines.length;
}

/* 单行超出宽度则截断加省略号 */
function ellipsis(ctx, text, maxW) {
  var s = String(text || '');
  if (ctx.measureText(s).width <= maxW) return s;
  while (s.length > 1 && ctx.measureText(s + '…').width > maxW) {
    s = s.slice(0, -1);
  }
  return s + '…';
}
