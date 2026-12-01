(function () {
  'use strict';

  var F = window.NoticeFormatter;
  if (!F) return;

  var input = document.getElementById('demoInput');
  var paper = document.getElementById('demoPaper');
  var checks = document.getElementById('demoChecks');
  var formatBtn = document.getElementById('demoFormat');
  var resetBtn = document.getElementById('demoReset');
  var copyBtn = document.getElementById('demoCopy');
  var sampleBtns = document.querySelectorAll('[data-sample]');

  var SAMPLE = [
    '部门工作交流例会',
    '各位同事，2027年3月12日（周五）下午3:00，我们在创意中心A座305会议室开例会，项目组全体成员都要参加。',
    '会上各小组汇报近期进展、待协调事项与下阶段安排。',
    '无法参加的成员请提前向小组负责人报备，记得携带笔记本，记录待办事项。',
    '项目协作组办公室',
    '2027年3月8日'
  ].join('\n');

  var SAMPLES = {
    meeting: SAMPLE,
    club: [
      '社团招新通知',
      '各位同学：',
      '3月15日（周六）9:00，青禾摄影社在大学生活动中心一楼大厅举办春季招新面试，所有感兴趣的同学都要参加。',
      '面试内容包括自我介绍和作品分享，请提前十分钟到场签到。',
      '无法参加的同学请提前联系社长报备。',
      '青禾摄影社办公室',
      '2026年3月8日'
    ].join('\n'),
    activity: [
      '活动报名通知',
      '各位同学：',
      '4月10日（周五）18:30，校学生会在风雨操场举办春季趣味运动会，所有同学都要参加。',
      '项目包括接力跑、拔河和趣味投篮，请提前组队。',
      '请各班班长于4月8日前将名单报给学生会办公室。',
      '校学生会',
      '2026年4月1日'
    ].join('\n')
  };
  var activeSample = 'meeting';

  function el(tag, className, text) {
    var node = document.createElement(tag);
    if (className) node.className = className;
    if (text != null) node.textContent = text;
    return node;
  }

  function splitLines(value) {
    return String(value || '')
      .split(/\n+/)
      .map(function (line) { return line.replace(/\s+$/, ''); })
      .filter(function (line) { return line.trim(); });
  }

  function renderEmpty() {
    paper.textContent = '';
    paper.appendChild(el('p', 'demo-empty', '在左边写下通知，成稿会出现在这里。'));
  }

  function renderPaper(parsed) {
    var seg = F.buildSegments(parsed.fields);
    var text = F.buildText(parsed.fields);
    if (!text.trim()) {
      renderEmpty();
      return;
    }

    paper.textContent = '';

    paper.appendChild(el('p', 'demo-paper__title', '【' + seg.title + '】'));
    paper.appendChild(el('p', 'demo-paper__notice', seg.notice));
    paper.appendChild(el('span', 'demo-paper__rule'));

    if (seg.greeting) paper.appendChild(el('p', 'demo-paper__greeting', seg.greeting));
    if (seg.intro) paper.appendChild(el('p', 'demo-paper__intro', seg.intro));

    seg.sections.forEach(function (section, index) {
      var wrap = el('div', 'demo-paper__section');
      var head = el('p', 'demo-paper__h');
      head.appendChild(el('span', null, F.cnNum(index + 1) + '、'));
      head.appendChild(document.createTextNode(section.name + section.emoji));
      wrap.appendChild(head);
      splitLines(section.lines.join('\n')).forEach(function (line) {
        wrap.appendChild(el('p', null, line));
      });
      paper.appendChild(wrap);
    });

    if (seg.signature || seg.date) {
      var sign = el('div', 'demo-paper__sign');
      if (seg.signature) sign.appendChild(el('p', null, seg.signature));
      if (seg.date) sign.appendChild(el('p', null, seg.date));
      paper.appendChild(sign);
    }
  }

  function renderChecks(missing) {
    var set = {};
    (missing || []).forEach(function (key) { set[key] = true; });
    Array.prototype.forEach.call(checks.querySelectorAll('li'), function (li) {
      var key = li.getAttribute('data-key');
      var isMissing = !!set[key];
      li.classList.toggle('is-missing', isMissing);
      li.classList.toggle('is-ok', !isMissing);
      var label = li.getAttribute('data-label') || li.textContent.replace(/^[●○]\s*/, '');
      li.setAttribute('data-label', label);
      li.textContent = label;
      li.setAttribute('aria-label', label + (isMissing ? '：未识别' : '：已识别'));
    });
  }

  function run() {
    var raw = input.value;
    var parsed = F.parse(raw);
    renderPaper(parsed);
    renderChecks(parsed.missing);
  }

  var timer = null;
  function schedule() {
    window.clearTimeout(timer);
    timer = window.setTimeout(run, 180);
  }

  input.addEventListener('input', schedule);

  input.addEventListener('keydown', function (event) {
    if ((event.ctrlKey || event.metaKey) && event.key === 'Enter') {
      event.preventDefault();
      run();
    }
  });

  formatBtn.addEventListener('click', run);

  resetBtn.addEventListener('click', function () {
    input.value = SAMPLES[activeSample] || SAMPLE;
    input.focus();
    run();
  });


  function setSample(key, silent) {
    if (!SAMPLES[key]) return;
    activeSample = key;
    input.value = SAMPLES[key];
    Array.prototype.forEach.call(sampleBtns, function (btn) {
      btn.classList.toggle('is-active', btn.getAttribute('data-sample') === key);
    });
    if (!silent) {
      run();
      input.focus();
    }
  }

  Array.prototype.forEach.call(sampleBtns, function (btn) {
    btn.addEventListener('click', function () {
      setSample(btn.getAttribute('data-sample'));
    });
  });

  function copied() {
    if (!copyBtn) return;
    var old = copyBtn.textContent;
    copyBtn.textContent = '已复制';
    window.setTimeout(function () { copyBtn.textContent = old; }, 1400);
  }

  function copyText(text) {
    if (navigator.clipboard && window.isSecureContext) {
      return navigator.clipboard.writeText(text).then(copied);
    }
    var ta = document.createElement('textarea');
    ta.value = text;
    ta.setAttribute('readonly', '');
    ta.style.position = 'fixed';
    ta.style.opacity = '0';
    document.body.appendChild(ta);
    ta.select();
    try { document.execCommand('copy'); copied(); } catch (e) {}
    document.body.removeChild(ta);
    return Promise.resolve();
  }

  if (copyBtn) {
    copyBtn.addEventListener('click', function () {
      var text = F.buildText(F.parse(input.value).fields);
      if (text.trim()) copyText(text);
    });
  }

  if (!input.value.trim()) input.value = SAMPLE;
  run();
})();
