/*!
 * 通知排版 · 本地规则引擎
 * 纯函数、零依赖、不联网。既可在浏览器里用 window.NoticeFormatter，
 * 也可在 Node 里 require 用于测试。
 */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) {
    module.exports = factory();
  } else {
    root.NoticeFormatter = factory();
  }
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';

  var SECTION_DEFS = [
    { key: 'time', name: '时间', emoji: '⏰' },
    { key: 'place', name: '地点', emoji: '📍' },
    { key: 'attendees', name: '参会人员', emoji: '👥' },
    { key: 'agenda', name: '会议议程', emoji: '📋' },
    { key: 'requirements', name: '其他要求', emoji: '💡' },
    { key: 'extra', name: '其他事项', emoji: '📌' }
  ];

  var FIELD_KEYS = ['title', 'greeting', 'intro', 'time', 'place', 'attendees',
    'agenda', 'requirements', 'extra', 'signature', 'date'];

  var LABEL_ALIASES = {
    '主题': 'title', '活动主题': 'title', '会议主题': 'title', '讲座主题': 'title',
    '时间': 'time', '日期': 'time', '活动时间': 'time', '会议时间': 'time',
    '举办时间': 'time', '开展时间': 'time', '时 间': 'time',
    '地点': 'place', '地址': 'place', '活动地点': 'place', '会议地点': 'place',
    '举办地点': 'place', '地 点': 'place',
    '参会人员': 'attendees', '参加人员': 'attendees', '参会对象': 'attendees',
    '参加对象': 'attendees', '出席人员': 'attendees', '参会范围': 'attendees',
    '参加范围': 'attendees', '人员范围': 'attendees', '面向对象': 'attendees',
    '参会人': 'attendees', '参加人': 'attendees',
    '会议议程': 'agenda', '活动议程': 'agenda', '议程': 'agenda', '流程': 'agenda',
    '活动流程': 'agenda', '会议流程': 'agenda', '活动内容': 'agenda',
    '会议内容': 'agenda', '会议安排': 'agenda',
    '其他要求': 'requirements', '注意事项': 'requirements', '有关要求': 'requirements',
    '会议要求': 'requirements', '活动要求': 'requirements', '要求': 'requirements',
    '备注': 'requirements', '温馨提示': 'requirements',
    '其他': 'extra', '其他事项': 'extra', '补充说明': 'extra',
    '联系人': 'extra', '联系方式': 'extra',
    '落款': 'signature', '发文单位': 'signature', '主办单位': 'signature',
    '承办单位': 'signature'
  };

  var LABEL_NAMES = Object.keys(LABEL_ALIASES).sort(function (a, b) {
    return b.length - a.length;
  });

  var DATE_ONLY = /^(?:(?:20\d{2})\s*年\s*)?\d{1,2}\s*月\s*\d{1,2}\s*日(?:\s*[（(][^）)]{1,12}[）)])?$/;
  var DATE_ONLY_DASH = /^(?:20\d{2})\s*[.\/-]\s*\d{1,2}\s*[.\/-]\s*\d{1,2}$/;
  var GREETING_RE = /^(?:尊敬的|亲爱的|各位|全体|所有|各班|各部门|各学院|同志们|同学们|老师们|大家)[^。！？]{0,24}[：:]\s*$/;
  var INTRO_RE = /(具体安排如下|安排如下|有关事项通知如下|通知如下|现将.{0,24}如下)/;
  var TIME_RE = /(?:20\d{2}\s*年\s*)?(?:\d{1,2}\s*月\s*\d{1,2}\s*日?|\d{1,2}\s*[.\/-]\s*\d{1,2}|今天|明天|后天|大后天|本周[一二三四五六日天]|下周[一二三四五六日天]|周[一二三四五六日天]|星期[一二三四五六日天])|(?:\d{1,2}\s*[:：]\s*\d{2})|(?:(?:上午|下午|晚上|中午|早上|傍晚|今晚|明晚)\s*)?\d{1,2}\s*(?:点|时)(?:\s*\d{1,2}\s*分)?/;
  var PLACE_RE = /(会议室|教室|报告厅|礼堂|办公室|图书馆|体育馆|操场|运动场|活动中心|服务中心|大楼|教学楼|实验楼|宿舍楼|食堂|广场|门口|线上|腾讯会议|钉钉|Zoom)/i;
  var ATTENDEE_RE = /(全体|所有|各班|各部门|各学院|各团支部|参会|参加|出席|对象|人员|同学|老师|成员|代表|团委|青协|学生会|志愿者|部长|干事)/;
  var AGENDA_RE = /(议程|流程|环节|汇报|总结|讨论|培训|讲座|分享|部署|审议|表决|安排)/;
  var REQUIRE_RE = /(请|需|须|务必|提前|准时|按时|不得|禁止|注意|携带|带好|带上|自备|报备|请假|签到|着装|纪律|手机|保持|记得|记录|提交|上交)/;
  var STRONG_RE = /(请|需|须|务必|提前|准时|按时|不得|禁止|报备|请假|签到|携带|带好|带上|自备|注意|记得|记录)/;
  var GREETING_LOOSE = /^(?:尊敬的|亲爱的|各位|全体|所有|各班|各部门|各学院|同志们|同学们|老师们|大家)[^。！？]{0,24}$/;
  var ORG_RE = /(团委|团总支|团支部|党委|党支部|学生会|研究生会|青协|青年志愿者协会|志愿者协会|办公室|委员会|组委会|筹备组|工作组|协会|学会|社团|学院|学校|年级|班级|中心|部$|处$)/;

  var TAIL_WIDTH = 40;
  var CN_NUMS = ['一', '二', '三', '四', '五', '六', '七', '八', '九', '十',
    '十一', '十二', '十三', '十四', '十五'];

  function normalizeRaw(raw) {
    return String(raw == null ? '' : raw)
      .replace(/\r\n?/g, '\n')
      .replace(/\u00a0/g, ' ')
      .replace(/[\u200b-\u200f\u202a-\u202e\ufeff]/g, '')
      .replace(/\t/g, '  ')
      .replace(/[ ]+$/gm, '')
      .replace(/\n{3,}/g, '\n\n');
  }

  function splitLines(raw) {
    return normalizeRaw(raw).split('\n').map(function (line) {
      return line.replace(/^[ ]+|[ ]+$/g, '');
    });
  }

  function displayWidth(text) {
    var width = 0;
    Array.from(String(text || '')).forEach(function (ch) {
      var code = ch.codePointAt(0);
      if (code >= 0x1100 && (
        code <= 0x115f ||
        code === 0x2329 || code === 0x232a ||
        (code >= 0x2e80 && code <= 0xa4cf && code !== 0x303f) ||
        (code >= 0xac00 && code <= 0xd7a3) ||
        (code >= 0xf900 && code <= 0xfaff) ||
        (code >= 0xfe10 && code <= 0xfe19) ||
        (code >= 0xfe30 && code <= 0xfe6f) ||
        (code >= 0xff00 && code <= 0xff60) ||
        (code >= 0xffe0 && code <= 0xffe6) ||
        (code >= 0x1f000 && code <= 0x1faff) ||
        (code >= 0x20000 && code <= 0x3fffd)
      )) {
        width += 2;
      } else {
        width += 1;
      }
    });
    return width;
  }

  function padLeft(text, width) {
    var gap = Math.max(2, width - displayWidth(text));
    return new Array(gap + 1).join(' ') + text;
  }

  function cnNum(n) {
    return CN_NUMS[n - 1] || String(n);
  }

  function stripEdgeEmoji(text) {
    return String(text || '')
      .replace(/[\u{1F000}-\u{1FAFF}\u{2190}-\u{21FF}\u{2300}-\u{23FF}\u{25A0}-\u{27BF}\u{2B00}-\u{2BFF}\uFE0F\u20E3]/gu, '')
      .trim();
  }

  function stripLeadingIndex(text) {
    var s = String(text || '').trim();
    s = s.replace(/^[【\[]?\s*[一二三四五六七八九十百]+\s*[、.．)）]\s*/, '');
    s = s.replace(/^\d{1,2}\s*[、.．)）]\s*/, '');
    s = s.replace(/^[（(]\s*\d{1,2}\s*[）)]\s*/, '');
    s = s.replace(/^[•·\-—–*]+\s*/, '');
    return s;
  }

  function detectLabel(line) {
    var s = String(line || '').trim();
    if (!s) return null;
    s = stripLeadingIndex(s);
    s = stripEdgeEmoji(s);
    if (!s) return null;

    var colon = s.match(/^([^：:]{1,8})\s*[：:]\s*(.*)$/);
    if (colon) {
      var name = colon[1].trim().replace(/\s+/g, '');
      var key = LABEL_ALIASES[name];
      if (key) {
        return { key: key, rest: colon[2].trim(), headerOnly: colon[2].trim() === '' };
      }
    }

    var header = s.replace(/[：:]\s*$/, '').trim().replace(/\s+/g, '');
    if (LABEL_ALIASES[header]) {
      return { key: LABEL_ALIASES[header], rest: '', headerOnly: true };
    }

    for (var i = 0; i < LABEL_NAMES.length; i++) {
      var label = LABEL_NAMES[i];
      if (s.indexOf(label) === 0) {
        var rest = s.slice(label.length).replace(/^[\s：:]+/, '').trim();
        if (rest && rest.length >= 2 && !/^(安排|待定|另行通知)$/.test(rest)) {
          return { key: LABEL_ALIASES[label], rest: rest, headerOnly: false };
        }
      }
    }
    return null;
  }

  function isDateOnly(text) {
    var s = String(text || '').trim();
    return DATE_ONLY.test(s) || DATE_ONLY_DASH.test(s);
  }

  function normalizeDate(text) {
    var s = String(text || '').trim();
    if (!s) return '';
    var now = new Date();
    var y = now.getFullYear();
    var m = s.match(/^(?:(\d{4})\s*年\s*)?(\d{1,2})\s*月\s*(\d{1,2})\s*日(\s*[（(][^）)]{1,12}[）)])?$/);
    if (m) {
      return (m[1] || String(y)) + '年' + Number(m[2]) + '月' + Number(m[3]) + '日' + (m[4] || '');
    }
    m = s.match(/^(\d{4})\s*[.\/-]\s*(\d{1,2})\s*[.\/-]\s*(\d{1,2})$/);
    if (m) {
      return m[1] + '年' + Number(m[2]) + '月' + Number(m[3]) + '日';
    }
    return s;
  }

  function todayCN(date) {
    var d = date || new Date();
    return d.getFullYear() + '年' + (d.getMonth() + 1) + '月' + d.getDate() + '日';
  }

  function looksLikeSignature(text) {
    var s = String(text || '').trim();
    if (!s || s.length > 32) return false;
    if (isDateOnly(s)) return false;
    if (/[。！？；;]/.test(s)) return false;
    if (GREETING_RE.test(s)) return false;
    if (detectLabel(s)) return false;
    if (/^(此致|敬礼|谢谢|特此通知|通知|附|附件)/.test(s)) return false;
    return ORG_RE.test(s);
  }

  function cleanTitle(text) {
    var s = String(text || '').trim();
    s = s.replace(/^[【\[]\s*/, '').replace(/\s*[】\]]$/, '').trim();
    s = s.replace(/^#+\s*/, '');
    s = s.replace(/^关于\s*/, '');
    s = s.replace(/\s*的?通知\s*$/, '');
    s = s.replace(/^召开\s*/, function (match, offset, whole) {
      return /(会议|大会|活动|仪式|讲座|培训|例会)$/.test(whole) ? '' : match;
    });
    s = s.replace(/[：:]\s*$/, '').trim();
    return s;
  }

  function looksLikeTitle(text) {
    var s = String(text || '').trim();
    if (!s || s.length > 46) return false;
    if (/[。！？；;，,]/.test(s)) return false;
    if (isDateOnly(s)) return false;
    if (GREETING_RE.test(s)) return false;
    if (INTRO_RE.test(s)) return false;
    if (detectLabel(s)) return false;
    if (/^(通知|公告|正文|特此通知|附|附件)/.test(s) && s.length <= 6) return false;
    return true;
  }

  function normalizeTimeText(text) {
    var s = String(text || '').replace(/\s+/g, ' ').trim();
    if (!s) return '';
    // 晚上 7:00 / 下午 2 点 -> 19:00 / 14:00
    s = s.replace(/(晚上|傍晚|今晚|明晚|下午)\s*(\d{1,2})\s*[:：]\s*(\d{1,2})/g, function (m, pre, h, min) {
      var hour = parseInt(h, 10) < 12 ? parseInt(h, 10) + 12 : parseInt(h, 10);
      return ('0' + hour).slice(-2) + ':' + ('0' + min).slice(-2);
    });
    s = s.replace(/(上午|早上|早晨)\s*(\d{1,2})\s*[:：]\s*(\d{1,2})/g, function (m, pre, h, min) {
      return ('0' + h).slice(-2) + ':' + ('0' + min).slice(-2);
    });
    s = s.replace(/(晚上|傍晚|今晚|明晚|下午)\s*(\d{1,2})\s*点(?:\s*(\d{1,2})\s*分)?/g, function (m, pre, h, min) {
      var hour = parseInt(h, 10) < 12 ? parseInt(h, 10) + 12 : parseInt(h, 10);
      return ('0' + hour).slice(-2) + ':' + (min ? ('0' + min).slice(-2) : '00');
    });
    s = s.replace(/(上午|早上|早晨)\s*(\d{1,2})\s*点(?:\s*(\d{1,2})\s*分)?/g, function (m, pre, h, min) {
      return ('0' + h).slice(-2) + ':' + (min ? ('0' + min).slice(-2) : '00');
    });
    // 没有年份的月日补当前年
    if (!/20\d{2}\s*年/.test(s) && /^\d{1,2}\s*月\s*\d{1,2}\s*日/.test(s)) {
      s = new Date().getFullYear() + '年' + s;
    }
    return s;
  }

  function extractTime(text) {
    var s = String(text || '');
    var m = s.match(/(?:20\d{2}\s*年\s*)?\d{1,2}\s*月\s*\d{1,2}\s*日?(?:\s*[（(][^）)]{1,12}[）)])?(?:\s*(?:上午|下午|晚上|中午|早上|傍晚|今晚|明晚)?\s*\d{1,2}\s*(?:[:：]\s*\d{2}|点(?:\s*\d{1,2}\s*分)?))?/);
    if (m) return normalizeTimeText(m[0]);
    m = s.match(/(?:今天|明天|后天|大后天|本周[一二三四五六日天]|下周[一二三四五六日天]|周[一二三四五六日天]|星期[一二三四五六日天])(?:\s*(?:上午|下午|晚上|中午|早上|傍晚)?\s*\d{1,2}\s*(?:点|时|[:：]\d{2}))?/);
    if (m) return normalizeTimeText(m[0]);
    m = s.match(/(?:上午|下午|晚上|中午|早上|傍晚|今晚|明晚)\s*\d{1,2}\s*(?:[:：]\s*\d{2}|点(?:\s*\d{1,2}\s*分)?)/);
    if (m) return normalizeTimeText(m[0]);
    return '';
  }

  function cleanPlaceName(text) {
    var s = String(text || '').trim()
      .replace(/^[的地得]\s*/, '')
      .replace(/^(?:在|于)\s*/, '')
      .replace(/^(?:我们|大家|同学们|各位|届时|将|会|定|统一)\s*/, '')
      .replace(/[，,。；;]$/, '')
      .trim();
    return s;
  }

  function extractPlace(text) {
    var s = String(text || '');
    var m = s.match(/(?:在|于)\s*([^，。；;,\n]{2,30}?)\s*(?:举行|召开|开展|集合|举办|进行|开(?:会|展|课|班|例会|大会))/);
    if (m) return cleanPlaceName(m[1]);
    m = s.match(/(?:地点|地址)\s*[：:]\s*([^，。；;\n]{2,40})/);
    if (m) return cleanPlaceName(m[1]);
    m = s.match(/([\u4e00-\u9fa5A-Za-z0-9（）()·]{2,24}(?:会议室|教室|报告厅|礼堂|办公室|图书馆|体育馆|操场|运动场|活动中心|服务中心|大楼|教学楼|实验楼|宿舍楼|食堂|广场|门口))/);
    if (m) return cleanPlaceName(m[1]);
    if (/线上|腾讯会议|钉钉|Zoom/i.test(s)) {
      m = s.match(/(线上|腾讯会议|钉钉|Zoom)/i);
      return m ? m[1] : '';
    }
    return '';
  }

  function cleanAttendees(text) {
    var s = stripLeadingIndex(text)
      .replace(/^(?:请|要求|届时)\s*/, '')
      .replace(/[，,。；;]$/, '')
      .replace(/\s*(?:都|均)?\s*(?:要|需|须|请|务必)?\s*(?:准时|按时)?\s*(?:参加|参会|出席|到场)(?:本次|此次)?(?:会议|活动|例会)?[。！!]*$/, '')
      .replace(/[，,。；;]$/, '')
      .trim();
    return s;
  }

  function splitClauses(text) {
    var s = String(text || '').trim();
    if (s.length < 12 || !/[，,。；;]/.test(s)) return [s];
    var parts = s.match(/[^，,。；;]+[，,。；;]?/g) || [s];
    return parts.map(function (p) { return p.trim(); }).filter(Boolean);
  }

  function tidySection(text) {
    var s = String(text == null ? '' : text).replace(/\r\n?/g, '\n').trim();
    if (!s) return '';
    // 把「1. 甲 2. 乙」这种挤在一行的条目拆开
    if (/^\s*1\s*[.、]/.test(s)) {
      s = s.replace(/\s+(?=\d{1,2}\s*[.、]\s*)/g, '\n');
    }
    s = s.replace(/([。；;])\s*(?=\d{1,2}\s*[.、]\s*)/g, '$1\n');
    var lines = s.split('\n').map(function (line) {
      return line.replace(/^[ ]+|[ ]+$/g, '')
        .replace(/^(\d{1,2})\s*[、.．)]\s*/, '$1. ')
        .replace(/^[•·]\s*/, '');
    }).filter(Boolean);
    var out = [];
    lines.forEach(function (line) {
      if (out[out.length - 1] !== line) out.push(line);
    });
    return out.join('\n');
  }

  function normalizeFieldText(text) {
    return String(text == null ? '' : text)
      .replace(/\r\n?/g, '\n')
      .split('\n')
      .map(function (line) {
        return line.replace(/^[ ]+|[ ]+$/g, '')
          .replace(/^(\d{1,2})\s*[、.．)]\s*/, '$1. ');
      })
      .join('\n')
      .replace(/\n{3,}/g, '\n\n')
      .replace(/^\n+|\n+$/g, '');
  }

  function ensureColon(text) {
    var s = String(text || '').trim();
    if (!s) return '';
    return /[：:]$/.test(s) ? s : s + '：';
  }

  function emptyFields() {
    var f = {};
    FIELD_KEYS.forEach(function (key) { f[key] = ''; });
    f.greeting = '各位同学：';
    f.date = todayCN();
    return f;
  }

  function numberSection(text) {
    var s = tidySection(text);
    if (!s) return '';
    return s.split('\n').map(function (line, index) {
      return (index + 1) + '. ' + line.replace(/^\d{1,2}\.\s*/, '');
    }).join('\n');
  }

  function normalizeFields(input) {
    var f = emptyFields();
    FIELD_KEYS.forEach(function (key) {
      if (input && input[key] != null) f[key] = String(input[key]);
    });
    f.title = cleanTitle(f.title);
    f.greeting = ensureColon(f.greeting);
    f.intro = ensureColon(f.intro);
    f.time = normalizeTimeText(normalizeFieldText(f.time).replace(/\n+/g, ' '));
    f.place = normalizeFieldText(f.place).replace(/\n+/g, ' ');
    f.attendees = normalizeFieldText(f.attendees).replace(/\n+/g, ' ');
    f.agenda = numberSection(f.agenda);
    f.requirements = numberSection(f.requirements);
    f.extra = tidySection(f.extra);
    f.signature = String(f.signature || '').trim();
    f.date = normalizeDate(f.date);
    if (!f.title) f.title = '会议';
    if (!f.greeting) f.greeting = '各位同学：';
    if (!f.intro) f.intro = '关于' + f.title + '具体安排如下：';
    if (!f.date) f.date = todayCN();
    return f;
  }

  function buildSegments(input) {
    var f = normalizeFields(input);
    var sections = [];
    SECTION_DEFS.forEach(function (def) {
      var value = f[def.key];
      if (!value) return;
      sections.push({
        key: def.key,
        name: def.name,
        emoji: def.emoji,
        lines: String(value).split('\n').filter(function (line) { return line.trim(); })
      });
    });
    return {
      title: f.title,
      notice: '通知📢',
      greeting: f.greeting,
      intro: f.intro,
      sections: sections,
      signature: f.signature,
      date: f.date,
      fields: f
    };
  }

  function buildText(input) {
    var meaningful = FIELD_KEYS.some(function (key) {
      return key !== 'greeting' && key !== 'date' && input && String(input[key] == null ? '' : input[key]).trim();
    });
    if (!meaningful) return '';
    var seg = buildSegments(input);
    var out = [];
    out.push('【' + seg.title + '】');
    out.push(seg.notice);
    if (seg.greeting) out.push(seg.greeting);
    if (seg.intro) out.push(seg.intro);
    seg.sections.forEach(function (section, index) {
      out.push(cnNum(index + 1) + '、' + section.name + section.emoji);
      section.lines.forEach(function (line) { out.push(line); });
    });
    if (seg.signature) out.push(padLeft(seg.signature, TAIL_WIDTH));
    if (seg.date) out.push(padLeft(seg.date, TAIL_WIDTH));
    return out.join('\n').replace(/\n{3,}/g, '\n\n').replace(/\s+$/, '');
  }

  function extractPlaceFromRaw(raw) {
    var m = String(raw).match(/(?:在|于)\s*([^，。；;,\n]{2,26}?)\s*(?:举行|召开|开展|集合|举办|进行)/);
    if (m) return m[1].trim();
    var lines = splitLines(raw);
    for (var i = 0; i < lines.length; i++) {
      if (PLACE_RE.test(lines[i]) && lines[i].length <= 50 && !/^(请|需|务必)/.test(lines[i])) {
        return stripLeadingIndex(lines[i]);
      }
    }
    return '';
  }

  function parse(raw) {
    var normalized = normalizeRaw(raw);
    if (!normalized) {
      return {
        fields: emptyFields(),
        missing: ['time', 'place', 'attendees', 'agenda', 'requirements'],
        confidence: 0,
        raw: ''
      };
    }
    var lines = splitLines(normalized);
    var used = {};
    var meta = { greeting: '', intro: '', title: '', signature: '', date: '' };

    // 1. 末尾日期
    var dateIndex = -1;
    for (var i = lines.length - 1; i >= 0; i--) {
      if (!lines[i]) continue;
      if (isDateOnly(lines[i])) {
        meta.date = normalizeDate(lines[i]);
        dateIndex = i;
        used[i] = true;
        break;
      }
    }

    // 2. 日期上面的落款（最多向上看 3 个非空行）
    var seen = 0;
    for (var j = (dateIndex >= 0 ? dateIndex - 1 : lines.length - 1); j >= 0; j--) {
      if (!lines[j]) continue;
      if (++seen > 3) break;
      if (looksLikeSignature(lines[j])) {
        meta.signature = lines[j];
        used[j] = true;
        break;
      }
    }

    // 3. 开头称呼
    var headLimit = Math.min(lines.length, 8);
    for (var k = 0; k < headLimit; k++) {
      if (!lines[k] || used[k]) continue;
      if (GREETING_RE.test(lines[k])) {
        meta.greeting = ensureColon(lines[k]);
        used[k] = true;
        break;
      }
    }

    // 4. 导语
    for (var m = 0; m < Math.min(lines.length, 12); m++) {
      if (!lines[m] || used[m]) continue;
      if (INTRO_RE.test(lines[m]) && lines[m].length <= 100) {
        meta.intro = ensureColon(lines[m]);
        used[m] = true;
        break;
      }
    }

    // 5. 标题（开头几行里最像标题的一行）
    var titleLimit = 0;
    for (var n = 0; n < lines.length && titleLimit < 6; n++) {
      if (!lines[n] || used[n]) continue;
      titleLimit++;
      if (looksLikeTitle(lines[n])) {
        meta.title = cleanTitle(lines[n]);
        used[n] = true;
        break;
      }
    }

    // 6. 显式字段：时间：… / 一、时间 / 地点 等
    var buckets = {};
    var leftover = [];
    var current = null;
    for (var p = 0; p < lines.length; p++) {
      if (used[p]) continue;
      var line = lines[p];
      if (!line) {
        if (current && buckets[current] && buckets[current].length) buckets[current].push('');
        continue;
      }
      if (/^(通知|公告|正文|特此通知)$/.test(stripEdgeEmoji(line))) continue;
      var label = detectLabel(line);
      if (label) {
        current = label.key;
        if (!buckets[current]) buckets[current] = [];
        if (label.rest) buckets[current].push(label.rest);
        continue;
      }
      if (current && buckets[current]) {
        buckets[current].push(line);
      } else {
        leftover.push(line);
      }
    }

    var fields = emptyFields();
    fields.title = meta.title;
    fields.greeting = meta.greeting;
    fields.intro = meta.intro;
    fields.signature = meta.signature;
    fields.date = meta.date;

    if (buckets.title && buckets.title.length) {
      fields.title = cleanTitle(buckets.title.join(' '));
    }
    ['time', 'place', 'attendees', 'agenda', 'requirements', 'extra', 'signature'].forEach(function (key) {
      if (!buckets[key] || !buckets[key].length) return;
      var text = buckets[key].join('\n').trim();
      if (!text) return;
      if (key === 'signature') {
        fields.signature = text.replace(/\n+/g, ' ').trim();
      } else if (key === 'extra') {
        fields.extra = tidySection(text);
      } else {
        fields[key] = text;
      }
    });

    // 7. 没有显式标签的段落，按句式猜
    leftover.forEach(function (line) {
      splitClauses(line).forEach(function (clause) {
        var s = clause.replace(/[，,。；;]$/, '').trim();
        if (!s) return;
        if (!fields.greeting && GREETING_LOOSE.test(s) &&
            !/(参加|参会|出席|报备|请|需|要|务必|准时)/.test(s)) {
          fields.greeting = ensureColon(s);
          return;
        }
        if (isDateOnly(s)) {
          if (!fields.date) fields.date = normalizeDate(s);
          return;
        }
        var gotTime = !fields.time ? extractTime(s) : '';
        var gotPlace = !fields.place && PLACE_RE.test(s) ? extractPlace(s) : '';
        if (gotTime) fields.time = gotTime;
        if (gotPlace) fields.place = gotPlace;
        if (gotTime || gotPlace) return;
        if (!fields.attendees && ATTENDEE_RE.test(s) && s.length <= 60) {
          var people = cleanAttendees(s);
          if (people && people.length <= 40 && !REQUIRE_RE.test(people)) {
            fields.attendees = people;
            return;
          }
        }
        if (/^\d{1,2}\s*[、.．)]/.test(s)) {
          fields.agenda = tidySection((fields.agenda ? fields.agenda + '\n' : '') + s);
          return;
        }
        if (STRONG_RE.test(s) && !AGENDA_RE.test(s)) {
          fields.requirements = tidySection((fields.requirements ? fields.requirements + '\n' : '') + s);
          return;
        }
        if (AGENDA_RE.test(s)) {
          fields.agenda = tidySection((fields.agenda ? fields.agenda + '\n' : '') + s);
          return;
        }
        if (REQUIRE_RE.test(s)) {
          fields.requirements = tidySection((fields.requirements ? fields.requirements + '\n' : '') + s);
          return;
        }
        fields.extra = tidySection((fields.extra ? fields.extra + '\n' : '') + s);
      });
    });

    // 8. 兜底：从整段里捞一个时间 / 地点
    if (!fields.time) {
      var timeMatch = normalized.match(/(?:20\d{2}\s*年\s*)?\d{1,2}\s*月\s*\d{1,2}\s*日(?:\s*[（(][^）)]{1,12}[）)])?(?:\s*(?:上午|下午|晚上|中午|早上|傍晚)?\s*\d{1,2}\s*[:：]\s*\d{2})?/);
      if (!timeMatch) {
        timeMatch = normalized.match(/(?:今天|明天|后天|本周[一二三四五六日天]|下周[一二三四五六日天]|周[一二三四五六日天])(?:\s*(?:上午|下午|晚上|中午|早上|傍晚)?\s*\d{1,2}\s*(?:点|时|[:：]\d{2}))?/);
      }
      if (timeMatch) fields.time = timeMatch[0].trim();
    }
    if (!fields.place) fields.place = extractPlace(normalized);
    if (!fields.greeting) fields.greeting = '各位同学：';
    if (!fields.title) {
      var introMatch = (fields.intro || '').match(/关于(.+?)(?:的)?(?:具体)?(?:安排|事项|工作)/);
      fields.title = introMatch ? cleanTitle(introMatch[1]) : '会议';
    }
    if (!fields.intro) fields.intro = '关于' + fields.title + '具体安排如下：';
    if (!fields.date) fields.date = todayCN();

    fields = normalizeFields(fields);

    var missing = [];
    ['time', 'place', 'attendees', 'agenda', 'requirements'].forEach(function (key) {
      if (!fields[key]) missing.push(key);
    });
    var filled = 5 - missing.length;

    return {
      fields: fields,
      missing: missing,
      confidence: filled / 5,
      raw: normalized
    };
  }

  return {
    SECTION_DEFS: SECTION_DEFS,
    FIELD_KEYS: FIELD_KEYS,
    parse: parse,
    buildText: buildText,
    buildSegments: buildSegments,
    normalizeFields: normalizeFields,
    emptyFields: emptyFields,
    normalizeDate: normalizeDate,
    todayCN: todayCN,
    displayWidth: displayWidth,
    padLeft: padLeft,
    cnNum: cnNum,
    _internal: {
      detectLabel: detectLabel,
      isDateOnly: isDateOnly,
      looksLikeSignature: looksLikeSignature,
      tidySection: tidySection
    }
  };
});
