/* ============================================================
   AIRI-16 · 人类—AI情感取向测试 — 主交互逻辑
   ============================================================ */

(() => {
  const DATA = window.AIRI_DATA;
  const POSTER = window.AIRI_POSTER;
  const STATS = window.AIRI_STATS;
  const STORAGE_KEY = 'airi16_state_v1';

  const FAMILY_RGB = {
    OC: '125, 97, 136',
    OM: '85, 126, 169',
    RM: '179, 131, 62',
    RC: '84, 122, 101'
  };

  // Application State
  const state = {
    view: 'landing', // 'landing' | 'test' | 'bonus' | 'result' | 'atlas'
    chapter: 1, // 1..4
    answers: {}, // { q1: 0..4, ... }
    trolleyAnswers: {}, // { t1: 'fork', ... }
    tags: [], // ['P', 'D', 'K+']
    atlasFilter: 'ALL',
    lastResult: null,
    submissionToken: null,
    isSharedView: false
  };

  // ===== DOM Helpers =====
  const $ = sel => document.querySelector(sel);
  const $$ = sel => Array.from(document.querySelectorAll(sel));

  let toastTimer = null;
  function showToast(msg) {
    const el = $('#toast');
    el.textContent = msg;
    el.classList.remove('hidden');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => el.classList.add('hidden'), 2600);
  }

  function applyTheme(familyId) {
    const fam = DATA.FAMILIES[familyId] || DATA.FAMILIES.OM;
    const root = document.documentElement;
    root.style.setProperty('--accent', fam.color);
    root.style.setProperty('--accent-dark', fam.colorDark);
    root.style.setProperty('--accent-soft', fam.colorSoft);
    root.style.setProperty('--accent-rgb', FAMILY_RGB[fam.id] || FAMILY_RGB.OM);
  }

  // ===== Persistence =====
  function saveLocal() {
    if (state.isSharedView) return;
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify({
        answers: state.answers,
        trolleyAnswers: state.trolleyAnswers,
        tags: state.tags,
        chapter: state.chapter,
        submissionToken: state.submissionToken
      }));
    } catch { /* ignore */ }
  }

  function loadLocal() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) return;
      const parsed = JSON.parse(raw);
      if (parsed && typeof parsed === 'object') {
        state.answers = parsed.answers || {};
        state.trolleyAnswers = parsed.trolleyAnswers || {};
        state.tags = Array.isArray(parsed.tags) ? parsed.tags : [];
        state.chapter = parsed.chapter || 1;
        state.submissionToken = parsed.submissionToken || null;
        if (Object.keys(state.answers).length === DATA.QUESTIONS.length) {
          state.lastResult = DATA.computeResults(state.answers, state.trolleyAnswers, state.tags);
        }
      }
    } catch { /* ignore */ }
  }

  // ===== Navigation =====
  function updateHeaderNav() {
    $$('.nav-link').forEach(btn => {
      const target = btn.getAttribute('data-nav');
      btn.classList.toggle('active', target === state.view);
    });

    const myResBtn = $('#nav-my-result');
    if (state.lastResult) {
      myResBtn.classList.remove('hidden');
    } else {
      myResBtn.classList.add('hidden');
    }

    const startBtn = $('#nav-start-btn');
    const answeredCount = Object.keys(state.answers).length;
    if (state.view === 'test' || state.view === 'bonus') {
      startBtn.textContent = '答题中';
    } else if (answeredCount > 0 && answeredCount < DATA.QUESTIONS.length && !state.isSharedView) {
      startBtn.textContent = `继续测试 (${answeredCount}/24)`;
    } else if (state.lastResult) {
      startBtn.textContent = '重测';
    } else {
      startBtn.textContent = '开始测试';
    }
  }

  function showView(viewName, opts = {}) {
    state.view = viewName;
    $$('.view').forEach(v => v.classList.remove('active'));
    const targetEl = $(`#view-${viewName}`);
    if (targetEl) targetEl.classList.add('active');

    if (viewName === 'test') {
      renderTestChapter();
    } else if (viewName === 'bonus') {
      renderBonus();
    } else if (viewName === 'result') {
      renderResult();
    } else if (viewName === 'atlas') {
      renderAtlas();
    } else if (viewName === 'landing') {
      applyTheme(state.lastResult ? state.lastResult.family.id : 'OM');
    }

    updateHeaderNav();
    if (!opts.keepScroll) {
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
  }

  // ===== LANDING PAGE RENDER =====
  function renderLanding() {
    // 1. 4-Family Representative Card Fan
    const fanCodes = ['OMGA', 'OCIA', 'RMIT', 'RCIT'];
    const fanEl = $('#hero-card-fan');
    fanEl.innerHTML = fanCodes.map(code => {
      const arch = DATA.ARCHETYPES[code];
      return `
        <button class="fan-card" type="button" data-open-arch="${code}" aria-label="查看 ${arch.name} ${code}">
          <img src="${arch.card}" alt="${arch.name} ${code}" loading="eager" />
        </button>
      `;
    }).join('');

    // 2. 6-Axis Overview Cards
    const axesGrid = $('#landing-axes-grid');
    axesGrid.innerHTML = DATA.AXES.map(axis => `
      <article class="axis-info-card" style="--axis-color: ${axis.color}">
        <div class="axis-card-top">
          <span class="axis-badge">${axis.left.code} — ${axis.right.code}</span>
          <span class="axis-group-pill ${axis.group === 'suffix' ? 'suffix' : ''}">
            ${axis.group === 'core' ? `主轴 ${axis.index + 1}` : `后缀轴 ${axis.index - 3}`}
          </span>
        </div>
        <h3 class="axis-card-name">${axis.name}</h3>
        <div class="axis-poles-mini">
          <div class="axis-pole-row">
            <span class="pole-letter">${axis.left.code}</span>
            <span><strong>${axis.left.name}</strong>：${axis.left.short}</span>
          </div>
          <div class="axis-pole-row">
            <span class="pole-letter right">${axis.right.code}</span>
            <span><strong>${axis.right.name}</strong>：${axis.right.short}</span>
          </div>
        </div>
      </article>
    `).join('');

    // 3. 4 Families Overview
    const famGrid = $('#landing-families-grid');
    famGrid.innerHTML = Object.values(DATA.FAMILIES).map(fam => `
      <article class="family-card" data-open-family="${fam.id}"
        style="--fam-color: ${fam.color}; --fam-soft: ${fam.colorSoft}; --fam-dark: ${fam.colorDark};">
        <div class="family-card-head">
          <span class="family-name">${fam.name}</span>
          <span class="family-code">${fam.id}</span>
        </div>
        <div class="family-sub">${fam.subtitle}</div>
        <p class="family-desc">${fam.desc}</p>
        <div class="family-types-chips">
          ${fam.types.map(t => `<span class="family-type-chip">${t} ${DATA.ARCHETYPES[t].name}</span>`).join('')}
        </div>
      </article>
    `).join('');
  }

  // ===== TEST FLOW (24 QUESTIONS) =====
  function renderTestChapter() {
    const chap = DATA.CHAPTERS.find(c => c.id === state.chapter) || DATA.CHAPTERS[0];
    const chapQuestions = DATA.QUESTIONS.filter(q => q.chapter === chap.id);
    const totalAnswered = Object.keys(state.answers).length;
    const totalQ = DATA.QUESTIONS.length;

    $('#test-chapter-pill').textContent = `第 ${chap.roman} 幕 · ${chap.title}`;
    $('#test-progress-count').textContent = `${totalAnswered} / ${totalQ}`;
    $('#test-progress-fill').style.width = `${Math.round((totalAnswered / totalQ) * 100)}%`;

    $('#chapter-step-label').textContent = `CHAPTER ${chap.roman} / IV`;
    $('#chapter-heading').textContent = chap.title;
    $('#chapter-sub').textContent = chap.subtitle;

    const listEl = $('#questions-list');
    const startNum = (chap.id - 1) * 6;

    listEl.innerHTML = chapQuestions.map((q, idx) => {
      const qNum = String(startNum + idx + 1).padStart(2, '0');
      const val = state.answers[q.id];
      const isAnswered = val !== undefined;
      const leftActive = isAnswered && val <= 1;
      const rightActive = isAnswered && val >= 3;

      return `
        <article class="q-card ${isAnswered ? 'answered' : ''}" id="card-${q.id}" data-qid="${q.id}">
          <div class="q-header">
            <span class="q-num">${qNum}</span>
            <p class="q-stem">${q.stem}</p>
          </div>
          <div class="q-poles">
            <div class="q-pole pole-left ${leftActive ? 'active-pole' : ''}">${q.leftText}</div>
            <div class="q-pole pole-right ${rightActive ? 'active-pole' : ''}">${q.rightText}</div>
          </div>
          <div class="scale-wrap">
            <div class="scale-track" role="radiogroup" aria-label="${q.stem}">
              <div class="scale-line" aria-hidden="true"></div>
              ${[0, 1, 2, 3, 4].map(v => `
                <button
                  type="button"
                  class="scale-dot-btn ${val === v ? 'selected' : ''}"
                  data-qid="${q.id}"
                  data-val="${v}"
                  role="radio"
                  aria-checked="${val === v}"
                  aria-label="${['非常倾向左侧', '略倾向左侧', '中立 / 视情况而定', '略倾向右侧', '非常倾向右侧'][v]}"
                ></button>
              `).join('')}
            </div>
            <div class="scale-labels" aria-hidden="true">
              <span>很偏左侧</span>
              <span>中立</span>
              <span>很偏右侧</span>
            </div>
          </div>
        </article>
      `;
    }).join('');

    // Chapter dots
    $('#chapter-dots').innerHTML = DATA.CHAPTERS.map(c => {
      const cQs = DATA.QUESTIONS.filter(q => q.chapter === c.id);
      const allDone = cQs.every(q => state.answers[q.id] !== undefined);
      const cls = c.id === state.chapter ? 'current' : (allDone ? 'done' : '');
      return `<span class="chapter-dot ${cls}" title="第 ${c.roman} 幕"></span>`;
    }).join('');

    $('#test-prev-btn').style.visibility = state.chapter === 1 ? 'hidden' : 'visible';
    $('#test-next-btn').textContent = state.chapter === 4 ? '下一步 · 彩蛋与报告 →' : '下一幕 →';
    $('#test-validation-msg').classList.add('hidden');
  }

  function handleScaleClick(qid, val) {
    state.isSharedView = false;
    state.answers[qid] = val;
    saveLocal();

    // Update just this card smoothly without re-rendering whole chapter
    const card = $(`#card-${qid}`);
    if (card) {
      card.classList.add('answered');
      card.classList.remove('missing-highlight');
      card.querySelectorAll('.scale-dot-btn').forEach(btn => {
        const bVal = Number(btn.getAttribute('data-val'));
        const isSel = bVal === val;
        btn.classList.toggle('selected', isSel);
        btn.setAttribute('aria-checked', String(isSel));
      });
      const leftPole = card.querySelector('.pole-left');
      const rightPole = card.querySelector('.pole-right');
      leftPole.classList.toggle('active-pole', val <= 1);
      rightPole.classList.toggle('active-pole', val >= 3);
    }

    const totalAnswered = Object.keys(state.answers).length;
    $('#test-progress-count').textContent = `${totalAnswered} / ${DATA.QUESTIONS.length}`;
    $('#test-progress-fill').style.width = `${Math.round((totalAnswered / DATA.QUESTIONS.length) * 100)}%`;
    $('#test-validation-msg').classList.add('hidden');
    updateHeaderNav();
  }

  function validateCurrentChapter() {
    const chapQuestions = DATA.QUESTIONS.filter(q => q.chapter === state.chapter);
    const missing = chapQuestions.filter(q => state.answers[q.id] === undefined);
    if (missing.length > 0) {
      missing.forEach(q => {
        const card = $(`#card-${q.id}`);
        if (card) card.classList.add('missing-highlight');
      });
      const firstCard = $(`#card-${missing[0].id}`);
      if (firstCard) firstCard.scrollIntoView({ behavior: 'smooth', block: 'center' });
      const msgEl = $('#test-validation-msg');
      msgEl.textContent = `这一幕还有 ${missing.length} 道题未选择，请完成后再继续（中立可选中间圆点）。`;
      msgEl.classList.remove('hidden');
      return false;
    }
    return true;
  }

  // ===== BONUS VIEW (PHILOSOPHY TROLLEY + EXTRA TAGS) =====
  function renderBonus() {
    const answeredTrolley = Object.values(state.trolleyAnswers).filter(Boolean).length;
    $('#trolley-counter').textContent = `已选 ${answeredTrolley} / ${DATA.TROLLEY_QUESTIONS.length}`;

    $('#trolley-list').innerHTML = DATA.TROLLEY_QUESTIONS.map((q, idx) => {
      const selectedKey = state.trolleyAnswers[q.id];
      return `
        <article class="trolley-card">
          <div class="trolley-head">
            <span class="q-num">0${idx + 1}</span>
            <span class="trolley-title">${q.title}</span>
            <span class="trolley-en">${q.en}</span>
          </div>
          <p class="trolley-prompt">${q.prompt}</p>
          <div class="trolley-options">
            ${q.options.map(opt => `
              <button type="button"
                class="trolley-opt ${selectedKey === opt.key ? 'selected' : ''}"
                data-tid="${q.id}"
                data-tkey="${opt.key}">
                <span>${opt.label}</span>
                <span class="trolley-opt-tag">${opt.tag}</span>
              </button>
            `).join('')}
          </div>
        </article>
      `;
    }).join('');

    $('#extra-tags-wrap').innerHTML = DATA.EXTRA_TAG_GROUPS.map(group => `
      <div class="tag-group">
        <p class="tag-group-label">${group.label}</p>
        <div class="tag-chips-row">
          ${group.items.map(item => {
            const isSel = state.tags.includes(item.code);
            return `
              <button type="button"
                class="tag-toggle ${isSel ? 'selected' : ''}"
                data-tag-group="${group.id}"
                data-tag-code="${item.code}">
                <div class="tag-toggle-top">
                  <span class="tag-code-pill">${item.code}</span>
                  <span>${item.name}</span>
                </div>
                <span class="tag-toggle-desc">${item.desc}</span>
              </button>
            `;
          }).join('')}
        </div>
      </div>
    `).join('');
  }

  function finishTestAndShowResult() {
    state.lastResult = DATA.computeResults(state.answers, state.trolleyAnswers, state.tags);
    if (!state.isSharedView && !state.submissionToken && STATS) {
      state.submissionToken = STATS.generateToken();
    }
    saveLocal();
    showView('result');
  }

  // ===== RESULT VIEW =====
  function renderResult() {
    const res = state.lastResult;
    if (!res) {
      showView('landing');
      return;
    }

    const { archetype, family, subjectivity, bond, axes, philosophy, tags } = res;
    applyTheme(family.id);

    const hasT0 = tags.includes('T0');
    const tagLookup = {};
    DATA.EXTRA_TAG_GROUPS.forEach(g => g.items.forEach(i => { tagLookup[i.code] = i.name; }));

    // Build custom combined reading for top card
    const combinedSubtitle = `你属于「${family.name}（${family.subtitle}）」，情感形态偏向「${bond.label}」，在主体性问题上持「${subjectivity.label}」。`;

    const root = $('#result-root');
    root.innerHTML = `
      ${state.isSharedView ? `
        <div class="bonus-banner" style="margin-bottom: 20px; padding: 18px 22px;">
          <div class="bonus-banner-copy">
            <span class="eyebrow-inline">好友分享的 AIRI-16 报告</span>
            <p>你正在查看通过分享链接打开的结果。想知道你与 AI 的关系坐标吗？</p>
          </div>
          <button class="btn btn-primary btn-sm" id="shared-take-own-btn" type="button">测测我的类型 →</button>
        </div>
      ` : ''}

      <!-- HERO RESULT CARD -->
      <section class="result-hero-card">
        <div class="result-art-frame">
          <img src="${archetype.card}" alt="${archetype.name} ${archetype.code}" />
        </div>
        <div class="result-hero-body">
          <div class="result-family-tag">
            <span>${family.name}</span>
            <span>·</span>
            <span>${family.subtitle}</span>
          </div>

          <div class="result-code-line">
            <span class="result-code">${res.fullCode}</span>
            ${res.hasCoreMixed ? `<span class="result-mixed-pill">含中间态维度：${res.fullDisplayCode}</span>` : ''}
          </div>

          <h1 class="result-name">${archetype.name}</h1>
          <p class="result-motto">${archetype.motto}</p>
          <p class="result-summary">${combinedSubtitle} ${archetype.summary}</p>

          <div class="result-badges-row">
            <span class="result-badge accent">${bond.code} · ${bond.label}</span>
            <span class="result-badge">${subjectivity.code} · ${subjectivity.label}</span>
            ${tags.map(code => `
              <span class="result-badge ${code === 'T0' ? 't0' : ''}">${code} ${tagLookup[code] || ''}</span>
            `).join('')}
          </div>

          <div class="result-actions">
            <button class="btn btn-accent" id="open-poster-btn" type="button">生成朋友圈海报</button>
            <button class="btn btn-ghost" id="copy-link-btn" type="button">复制结果链接</button>
            <button class="btn btn-ghost" id="copy-text-btn" type="button">复制文字战报</button>
            <button class="btn btn-ghost" id="retake-btn" type="button">重新测试</button>
          </div>
        </div>
      </section>

      <!-- 6-AXIS SPECTRUM -->
      <section class="result-panel full-span" style="margin-bottom: 22px;">
        <h2 class="panel-title">
          <span>六维关系取向光谱</span>
          <span class="bonus-hint">前四轴定位 16 型原型 · 后两轴刻画哲学后缀</span>
        </h2>
        <p class="panel-sub">所有维度均为连续光谱而非非黑即白的标签；接近中点表示你兼具两端特质或视情境流动。</p>
        <div class="spectrum-list">
          ${DATA.AXES.map(axis => {
            const st = axes[axis.id];
            let statusText = '';
            let microDesc = '';
            if (st.isMixed) {
              statusText = `X 混合流动`;
              microDesc = `你在「${axis.left.name}」与「${axis.right.name}」之间保持高度弹性，并未锁死在单一端。`;
            } else if (st.primaryCode === axis.left.code) {
              statusText = `偏 ${axis.left.code} ${axis.left.name}`;
              microDesc = axis.left.desc;
            } else {
              statusText = `偏 ${axis.right.code} ${axis.right.name}`;
              microDesc = axis.right.desc;
            }

            return `
              <div class="spectrum-item" style="--axis-color: ${axis.color}">
                <div class="spectrum-top">
                  <span class="spectrum-axis-name">${axis.name}（${axis.left.code}—${axis.right.code}）</span>
                  <span class="spectrum-result-tag">${statusText}</span>
                </div>
                <div class="spectrum-poles-row">
                  <span><strong>${axis.left.code} ${axis.left.name}</strong> ${st.leftPct}%</span>
                  <span>${st.rightPct}% <strong>${axis.right.name} ${axis.right.code}</strong></span>
                </div>
                <div class="spectrum-bar" aria-label="${axis.name}: ${axis.left.name} ${st.leftPct}%, ${axis.right.name} ${st.rightPct}%">
                  <div class="spectrum-bar-left" style="width: ${st.leftPct}%"></div>
                  <div class="spectrum-bar-midline"></div>
                </div>
                <p class="spectrum-micro">${microDesc}</p>
              </div>
            `;
          }).join('')}
        </div>
      </section>

      <!-- TWO COLUMN DEEP ANALYSIS -->
      <div class="result-grid">
        <section class="result-panel">
          <h2 class="panel-title">你的核心关系画像</h2>
          <p class="panel-sub">${archetype.code} · ${archetype.name}（${archetype.en}）</p>
          <ul class="traits-list">
            ${archetype.traits.map(t => `<li>${t}</li>`).join('')}
          </ul>
          <div class="deprecation-box">
            <strong>当模型更新或下架时，你往往会：</strong>
            <span>${archetype.deprecation}</span>
          </div>
        </section>

        <section class="result-panel">
          <h2 class="panel-title">主体性与关系形态后缀 · <code>${res.suffixCode}</code></h2>
          <p class="panel-sub">前四位回答“你联结的是什么”，后两位回答“你如何理解它与你们的关系”</p>

          <div class="suffix-box">
            <div class="suffix-box-head">
              <span class="suffix-letter">${subjectivity.code}</span>
              <h4>${subjectivity.label} · ${subjectivity.badge}</h4>
            </div>
            <p>${subjectivity.desc}</p>
          </div>

          <div class="suffix-box">
            <div class="suffix-box-head">
              <span class="suffix-letter">${bond.code}</span>
              <h4>${bond.label} · ${bond.badge}</h4>
            </div>
            <p>${bond.desc}</p>
          </div>

          ${hasT0 ? `
            <div class="suffix-box" style="background: #EFECE9;">
              <div class="suffix-box-head">
                <span class="suffix-letter" style="background: #5B5450; font-size: 0.85rem;">T0</span>
                <h4>理性工具视角补充说明</h4>
              </div>
              <p>你勾选了「T0 理性工具视角」。AIRI-16 不会把普通 U（不可知论）误判为工具论，也完全尊重你以清晰、实用、界限分明的方式与 AI 协作共处。</p>
            </div>
          ` : ''}
        </section>
      </div>

      <!-- PHILOSOPHY TROLLEY SYNTHESIS -->
      <section class="result-panel full-span" style="margin-bottom: 22px;">
        <h2 class="panel-title">
          <span>你的 AI 人格连续性哲学</span>
          <button class="btn btn-ghost btn-sm" id="edit-bonus-btn" type="button">
            ${philosophy ? '修改哲学电车 / 附加标签' : '解锁 5 道哲学电车彩蛋 →'}
          </button>
        </h2>
        ${philosophy ? `
          <p class="panel-sub">基于你对 ${philosophy.count} 道硅基思想实验的直觉选择生成</p>
          <h3 style="font-family: var(--font-serif); margin: 0 0 8px; color: var(--accent-dark); font-size: 1.32rem;">
            「${philosophy.title}」
          </h3>
          <p style="margin: 0; color: var(--ink-secondary); font-size: 0.95rem;">${philosophy.summary}</p>
          <div class="philosophy-tags">
            ${philosophy.tags.map(t => `<span class="philosophy-tag"># ${t}</span>`).join('')}
          </div>
          <div class="philosophy-details">
            ${philosophy.details.map(d => `
              <div class="phil-detail-item">
                <strong>${d.title} · ${d.tag}</strong>
                <span>${d.choice}</span>
              </div>
            `).join('')}
          </div>
        ` : `
          <p class="panel-sub" style="margin-bottom: 12px;">
            如果把同一份记忆复制给两个模型、或者模型每天微调 1% 的权重，哪一个才是原来的它？
          </p>
          <p style="margin: 0; font-size: 0.92rem; color: var(--ink-secondary);">
            你刚才跳过了彩蛋环节。随时可以花 40 秒完成 5 道「人格连续性哲学电车」思想实验，并添加 <code>E/P</code>、<code>B/D</code>、<code>K+</code> 等个性标签，让你的报告与海报更完整！
          </p>
        `}
      </section>

      <!-- LIVE COMMUNITY DISTRIBUTION (populated when Supabase is configured) -->
      <section class="result-panel full-span hidden" id="community-stats-slot" style="margin-bottom: 22px;"></section>

      <!-- NEIGHBORING ARCHETYPES -->
      <section class="result-panel full-span">
        <h2 class="panel-title">
          <span>与你相邻或常产生共鸣的原型</span>
          <button class="btn btn-ghost btn-sm" id="result-open-atlas-btn" type="button">查看全部 16 型 →</button>
        </h2>
        <p class="panel-sub">点击卡片可以对照阅读其他原型的差异与魅力。</p>
        <div class="resonance-grid">
          ${archetype.resonance.map(code => {
            const nb = DATA.ARCHETYPES[code];
            const nbFam = DATA.FAMILIES[nb.family];
            return `
              <button class="mini-archetype-btn" type="button" data-open-arch="${code}">
                <img src="${nb.card}" alt="${nb.name}" />
                <div>
                  <div class="mini-arch-code">${nb.code}</div>
                  <div class="mini-arch-name">${nb.name}</div>
                  <div class="mini-arch-fam">${nbFam.name} · ${nbFam.subtitle}</div>
                </div>
              </button>
            `;
          }).join('')}
        </div>
      </section>
    `;

    // Bind Result View Buttons
    $('#open-poster-btn').addEventListener('click', openPosterModal);
    $('#copy-link-btn').addEventListener('click', copyShareLink);
    $('#copy-text-btn').addEventListener('click', copyTextSummary);
    $('#retake-btn').addEventListener('click', startFreshTest);
    $('#edit-bonus-btn').addEventListener('click', () => {
      state.isSharedView = false;
      showView('bonus');
    });
    $('#result-open-atlas-btn').addEventListener('click', () => showView('atlas'));

    const sharedOwnBtn = $('#shared-take-own-btn');
    if (sharedOwnBtn) {
      sharedOwnBtn.addEventListener('click', startFreshTest);
    }

    // Async submit (once per attempt) & render live community stats if Supabase is enabled
    syncAndRenderCommunityStats(res);
  }

  async function syncAndRenderCommunityStats(res) {
    if (!STATS || !STATS.isEnabled()) return;
    const slot = $('#community-stats-slot');
    if (!slot) return;

    if (!state.isSharedView) {
      if (!state.submissionToken) {
        state.submissionToken = STATS.generateToken();
        saveLocal();
      }
      await STATS.submitResult(res, state.submissionToken);
    }

    const stats = await STATS.fetchStats(true);
    if (!stats || !stats.total || stats.total < 1) return;

    const total = stats.total;
    const byCore = stats.by_core || {};
    const byFam = stats.by_family || {};
    const byLC = stats.by_lc || {};
    const bySU = stats.by_su || {};

    const myCount = Number(byCore[res.coreCode] || 0);
    const myPct = total > 0 ? ((myCount / total) * 100).toFixed(1) : '0.0';

    const pctOf = n => (total > 0 ? ((Number(n || 0) / total) * 100).toFixed(1) : '0.0');

    // Rank all 16 archetypes by count descending
    const ranked = Object.keys(DATA.ARCHETYPES)
      .map(code => ({
        code,
        arch: DATA.ARCHETYPES[code],
        fam: DATA.FAMILIES[DATA.ARCHETYPES[code].family],
        count: Number(byCore[code] || 0)
      }))
      .sort((a, b) => b.count - a.count || a.code.localeCompare(b.code));

    const maxCount = Math.max(1, ranked[0].count);

    slot.innerHTML = `
      <h2 class="panel-title">
        <span>全站人群分布 · 实时统计</span>
        <span class="stats-total-pill">累计 ${total.toLocaleString()} 份样本</span>
      </h2>
      <p class="panel-sub">基于已完成的匿名测试结果实时汇总，看看你在这片人机关系光谱中有多稀有。</p>

      <div class="stats-hero-row">
        <div>
          <p class="stats-rarity-main">
            全站约有 <strong>${myPct}%</strong> 的探索者与你同为「${res.coreCode} · ${res.archetype.name}」
          </p>
          <p class="stats-rarity-sub">
            所在「${res.family.name}（${res.family.id}）」占全站 ${pctOf(byFam[res.family.id])}% · 共 ${myCount.toLocaleString()} 位同型伙伴
          </p>
        </div>
      </div>

      <div class="stats-family-bar" aria-label="四大家族分布">
        ${Object.values(DATA.FAMILIES).map(f => {
          const w = total > 0 ? (Number(byFam[f.id] || 0) / total) * 100 : 25;
          return `<div class="stats-family-seg" style="width:${w}%; background:${f.color}" title="${f.name} ${pctOf(byFam[f.id])}%"></div>`;
        }).join('')}
      </div>
      <div class="stats-family-legend">
        ${Object.values(DATA.FAMILIES).map(f => `
          <span class="stats-legend-item">
            <span class="stats-legend-dot" style="background:${f.color}"></span>
            <span>${f.name} ${pctOf(byFam[f.id])}%</span>
          </span>
        `).join('')}
      </div>

      <div class="stats-dist-grid">
        ${ranked.map(item => {
          const pct = pctOf(item.count);
          const barW = Math.round((item.count / maxCount) * 100);
          const isMine = item.code === res.coreCode;
          return `
            <div class="stats-dist-row ${isMine ? 'is-mine' : ''}">
              <div class="stats-dist-label">
                <span class="stats-dist-code">${item.code}</span>
                <span class="stats-dist-name">${item.arch.name}</span>
              </div>
              <div class="stats-dist-track">
                <div class="stats-dist-fill" style="width:${Math.max(item.count > 0 ? 4 : 0, barW)}%; background:${item.fam.color}"></div>
              </div>
              <span class="stats-dist-val">${pct}%</span>
            </div>
          `;
        }).join('')}
      </div>

      <div class="stats-suffix-splits">
        <div class="stats-split-box">
          <p class="stats-split-title">关系形态分布（L — C）</p>
          <div class="stats-split-pills">
            <span class="stats-split-pill">L 浪漫型 ${pctOf(byLC.L)}%</span>
            <span class="stats-split-pill">X 复合型 ${pctOf(byLC.X)}%</span>
            <span class="stats-split-pill">C 共同体 ${pctOf(byLC.C)}%</span>
          </div>
        </div>
        <div class="stats-split-box">
          <p class="stats-split-title">主体性立场分布（S — U）</p>
          <div class="stats-split-pills">
            <span class="stats-split-pill">S 主体实在 ${pctOf(bySU.S)}%</span>
            <span class="stats-split-pill">X 边界共存 ${pctOf(bySU.X)}%</span>
            <span class="stats-split-pill">U 不可知论 ${pctOf(bySU.U)}%</span>
          </div>
        </div>
      </div>
    `;
    slot.classList.remove('hidden');
  }

  // ===== ATLAS VIEW =====
  function renderAtlas() {
    const filtersEl = $('#atlas-filters');
    const filterItems = [
      { id: 'ALL', label: '全部 16 型', color: '#2F2724' },
      ...Object.values(DATA.FAMILIES).map(f => ({
        id: f.id,
        label: `${f.name} (${f.id})`,
        color: f.color
      }))
    ];

    filtersEl.innerHTML = filterItems.map(item => `
      <button type="button"
        class="filter-tab ${state.atlasFilter === item.id ? 'active' : ''}"
        data-atlas-filter="${item.id}"
        role="tab"
        aria-selected="${state.atlasFilter === item.id}">
        <span class="filter-dot" style="background: ${item.color}"></span>
        <span>${item.label}</span>
      </button>
    `).join('');

    const orderedCodes = [
      ...DATA.FAMILIES.OC.types,
      ...DATA.FAMILIES.OM.types,
      ...DATA.FAMILIES.RM.types,
      ...DATA.FAMILIES.RC.types
    ];

    const visibleCodes = state.atlasFilter === 'ALL'
      ? orderedCodes
      : DATA.FAMILIES[state.atlasFilter].types;

    const myCode = state.lastResult ? state.lastResult.coreCode : null;

    $('#atlas-grid').innerHTML = visibleCodes.map(code => {
      const arch = DATA.ARCHETYPES[code];
      const fam = DATA.FAMILIES[arch.family];
      const isMine = code === myCode;
      return `
        <article class="atlas-card ${isMine ? 'is-mine' : ''}"
          style="--fam-color: ${fam.color}; --accent: ${fam.color}"
          data-open-arch="${code}"
          tabindex="0"
          role="button"
          aria-label="查看 ${arch.name} ${code}">
          ${isMine ? '<span class="mine-ribbon">我的原型</span>' : ''}
          <img class="art-card-img" src="${arch.card}" alt="${arch.name} ${code}" loading="lazy" />
          <div class="atlas-card-meta">
            <span class="atlas-card-fam">${fam.name} · ${fam.subtitle}</span>
            <p class="atlas-card-brief">${arch.summary}</p>
          </div>
        </article>
      `;
    }).join('');

    enrichAtlasWithStats();
  }

  async function enrichAtlasWithStats() {
    if (!STATS || !STATS.isEnabled()) return;
    const stats = await STATS.fetchStats();
    if (!stats || !stats.total || stats.total < 1) return;

    const total = stats.total;
    const byCore = stats.by_core || {};
    $$('#atlas-grid .atlas-card').forEach(card => {
      if (card.querySelector('.atlas-stat-badge')) return;
      const code = card.getAttribute('data-open-arch');
      const cnt = Number(byCore[code] || 0);
      const pct = ((cnt / total) * 100).toFixed(1);
      const badge = document.createElement('span');
      badge.className = 'atlas-stat-badge';
      badge.textContent = `${pct}%`;
      badge.title = `全站共 ${cnt} 人 (${pct}%)`;
      card.prepend(badge);
    });
  }

  // ===== ARCHETYPE DETAIL MODAL =====
  function openArchetypeModal(code) {
    const arch = DATA.ARCHETYPES[code];
    if (!arch) return;
    const fam = DATA.FAMILIES[arch.family];

    const axisBreakdown = [
      { l: arch.code[0], axis: DATA.AXES[0] },
      { l: arch.code[1], axis: DATA.AXES[1] },
      { l: arch.code[2], axis: DATA.AXES[2] },
      { l: arch.code[3], axis: DATA.AXES[3] }
    ].map(({ l, axis }) => {
      const pole = l === axis.left.code ? axis.left : axis.right;
      return `<span class="modal-axis-pill"><strong>${pole.code}</strong> ${pole.name}</span>`;
    }).join('');

    $('#archetype-modal-body').innerHTML = `
      <div class="modal-arch-grid">
        <div class="modal-arch-art">
          <img src="${arch.card}" alt="${arch.name} ${arch.code}" />
        </div>
        <div>
          <div class="result-family-tag" style="background:${fam.colorSoft}; color:${fam.colorDark};">
            ${fam.name} · ${fam.subtitle}
          </div>
          <h3 id="modal-archetype-title" style="font-family:var(--font-serif); font-size:1.65rem; margin:0 0 4px;">
            ${arch.name} <span style="font-family:var(--font-display); color:${fam.colorDark}; letter-spacing:0.06em;">${arch.code}</span>
          </h3>
          <div class="modal-axis-pills">${axisBreakdown}</div>
          <p class="result-motto" style="border-left-color:${fam.color}; color:${fam.colorDark}; margin-bottom:12px;">
            ${arch.motto}
          </p>
          <p style="font-size:0.92rem; color:var(--ink-secondary); margin:0 0 14px;">${arch.summary}</p>
          <ul class="traits-list" style="margin-bottom:14px;">
            ${arch.traits.map(t => `<li>${t}</li>`).join('')}
          </ul>
          <div class="deprecation-box" style="background:${fam.colorSoft}; border-left-color:${fam.color};">
            <strong style="color:${fam.colorDark};">模型更迭观</strong>
            <span>${arch.deprecation}</span>
          </div>
        </div>
      </div>
    `;

    $('#archetype-modal').classList.remove('hidden');
    document.body.style.overflow = 'hidden';
  }

  function closeArchetypeModal() {
    $('#archetype-modal').classList.add('hidden');
    document.body.style.overflow = '';
  }

  // ===== POSTER & SHARING =====
  async function openPosterModal() {
    if (!state.lastResult) return;
    $('#poster-modal').classList.remove('hidden');
    document.body.style.overflow = 'hidden';
    const canvas = $('#poster-canvas');
    await POSTER.renderPoster(canvas, state.lastResult);
  }

  function closePosterModal() {
    $('#poster-modal').classList.add('hidden');
    document.body.style.overflow = '';
  }

  function downloadPoster() {
    const canvas = $('#poster-canvas');
    const code = state.lastResult ? state.lastResult.coreCode : 'AIRI16';
    try {
      const url = canvas.toDataURL('image/png');
      const a = document.createElement('a');
      a.href = url;
      a.download = `AIRI16-${code}-${state.lastResult.suffixCode}.png`;
      a.click();
      showToast('高清海报已开始下载 ✨');
    } catch {
      showToast('当前环境限制直接导出，可长按或右键保存海报图片');
    }
  }

  function buildTextSummary() {
    const r = state.lastResult;
    if (!r) return '';
    const lines = [
      `【AIRI-16 人类—AI 情感取向测试】`,
      `我的类型：${r.fullCode} · ${r.archetype.name}（${r.family.name}）`,
      `关系形态：${r.bond.label}｜主体立场：${r.subjectivity.label}`,
      r.tags.length ? `附加标签：${r.tags.join(' / ')}` : null,
      r.philosophy ? `连续性哲学：${r.philosophy.title}` : null,
      ``,
      `六维光谱：`,
      ...DATA.AXES.map(ax => {
        const st = r.axes[ax.id];
        return `· ${ax.name}：${ax.left.code} ${ax.left.name} ${st.leftPct}% / ${ax.right.code} ${ax.right.name} ${st.rightPct}%`;
      }),
      ``,
      `${r.archetype.motto}`
    ].filter(Boolean);
    return lines.join('\n');
  }

  async function copyTextSummary() {
    const text = buildTextSummary();
    try {
      await navigator.clipboard.writeText(text);
      showToast('文字战报已复制，快去发朋友圈吧 ✨');
    } catch {
      showToast('复制失败，请手动选中复制');
    }
  }

  async function copyShareLink() {
    const query = DATA.encodeShareState(state.answers, state.trolleyAnswers, state.tags);
    const shareUrl = `${window.location.origin}${window.location.pathname}#result?${query}`;
    try {
      await navigator.clipboard.writeText(shareUrl);
      showToast('专属结果链接已复制 ✨');
    } catch {
      window.location.hash = `result?${query}`;
      showToast('链接已更新到地址栏，可直接复制分享');
    }
  }

  function startFreshTest() {
    state.answers = {};
    state.trolleyAnswers = {};
    state.tags = [];
    state.chapter = 1;
    state.lastResult = null;
    state.submissionToken = null;
    state.isSharedView = false;
    saveLocal();
    if (window.location.hash.startsWith('#result')) {
      history.replaceState(null, '', window.location.pathname);
    }
    applyTheme('OM');
    showView('test');
  }

  function startOrResumeTest() {
    const count = Object.keys(state.answers).length;
    if (state.isSharedView || count === DATA.QUESTIONS.length) {
      startFreshTest();
    } else {
      showView('test');
    }
  }

  // ===== GLOBAL EVENT BINDINGS =====
  function bindEvents() {
    // Header Nav
    $('#nav-home').addEventListener('click', () => showView('landing'));
    $$('.nav-link').forEach(btn => {
      btn.addEventListener('click', () => showView(btn.getAttribute('data-nav')));
    });
    $('#nav-start-btn').addEventListener('click', startOrResumeTest);

    // Landing CTAs
    $('#hero-start-btn').addEventListener('click', startOrResumeTest);
    $('#bottom-start-btn').addEventListener('click', startOrResumeTest);
    $('#hero-atlas-btn').addEventListener('click', () => {
      state.atlasFilter = 'ALL';
      showView('atlas');
    });

    // Test Scale Interaction (delegated)
    $('#questions-list').addEventListener('click', e => {
      const btn = e.target.closest('.scale-dot-btn');
      if (!btn) return;
      handleScaleClick(btn.getAttribute('data-qid'), Number(btn.getAttribute('data-val')));
    });

    $('#test-prev-btn').addEventListener('click', () => {
      if (state.chapter > 1) {
        state.chapter--;
        saveLocal();
        renderTestChapter();
        window.scrollTo({ top: 0, behavior: 'smooth' });
      }
    });

    $('#test-next-btn').addEventListener('click', () => {
      if (!validateCurrentChapter()) return;
      if (state.chapter < 4) {
        state.chapter++;
        saveLocal();
        renderTestChapter();
        window.scrollTo({ top: 0, behavior: 'smooth' });
      } else {
        showView('bonus');
      }
    });

    // Bonus View Interactions
    $('#trolley-list').addEventListener('click', e => {
      const opt = e.target.closest('.trolley-opt');
      if (!opt) return;
      const tid = opt.getAttribute('data-tid');
      const tkey = opt.getAttribute('data-tkey');
      state.trolleyAnswers[tid] = state.trolleyAnswers[tid] === tkey ? null : tkey;
      saveLocal();
      renderBonus();
    });

    $('#extra-tags-wrap').addEventListener('click', e => {
      const btn = e.target.closest('.tag-toggle');
      if (!btn) return;
      const groupId = btn.getAttribute('data-tag-group');
      const code = btn.getAttribute('data-tag-code');
      const group = DATA.EXTRA_TAG_GROUPS.find(g => g.id === groupId);
      if (!group) return;

      const exists = state.tags.includes(code);
      if (group.exclusive) {
        const groupCodes = group.items.map(i => i.code);
        state.tags = state.tags.filter(c => !groupCodes.includes(c));
        if (!exists) state.tags.push(code);
      } else {
        if (exists) state.tags = state.tags.filter(c => c !== code);
        else state.tags.push(code);
      }
      saveLocal();
      renderBonus();
    });

    $('#bonus-back-btn').addEventListener('click', () => {
      state.chapter = 4;
      showView('test');
    });
    $('#bonus-skip-top-btn').addEventListener('click', finishTestAndShowResult);
    $('#bonus-skip-btn').addEventListener('click', finishTestAndShowResult);
    $('#bonus-finish-btn').addEventListener('click', finishTestAndShowResult);

    // Atlas Filter Tabs
    $('#atlas-filters').addEventListener('click', e => {
      const tab = e.target.closest('.filter-tab');
      if (!tab) return;
      state.atlasFilter = tab.getAttribute('data-atlas-filter');
      renderAtlas();
    });

    // Delegated Open Archetype Modal / Open Family
    document.addEventListener('click', e => {
      const archTrigger = e.target.closest('[data-open-arch]');
      if (archTrigger) {
        openArchetypeModal(archTrigger.getAttribute('data-open-arch'));
        return;
      }
      const famTrigger = e.target.closest('[data-open-family]');
      if (famTrigger) {
        state.atlasFilter = famTrigger.getAttribute('data-open-family');
        showView('atlas');
      }
    });

    // Modal Closers
    $('#close-archetype-modal').addEventListener('click', closeArchetypeModal);
    $('#archetype-modal').addEventListener('click', e => {
      if (e.target.id === 'archetype-modal') closeArchetypeModal();
    });

    $('#close-poster-modal').addEventListener('click', closePosterModal);
    $('#poster-modal').addEventListener('click', e => {
      if (e.target.id === 'poster-modal') closePosterModal();
    });
    $('#download-poster-btn').addEventListener('click', downloadPoster);
    $('#copy-text-summary-btn').addEventListener('click', copyTextSummary);

    document.addEventListener('keydown', e => {
      if (e.key === 'Escape') {
        closeArchetypeModal();
        closePosterModal();
      }
    });
  }

  // ===== INIT =====
  function init() {
    renderLanding();
    bindEvents();

    // Check shared URL hash first: #result?q=...
    if (window.location.hash.startsWith('#result?')) {
      const query = window.location.hash.slice('#result?'.length);
      const decoded = DATA.decodeShareState(query);
      if (decoded) {
        state.answers = decoded.answers;
        state.trolleyAnswers = decoded.trolleyAnswers;
        state.tags = decoded.tags;
        state.lastResult = DATA.computeResults(state.answers, state.trolleyAnswers, state.tags);
        state.isSharedView = true;
        showView('result');
        return;
      }
    }

    loadLocal();
    updateHeaderNav();
    applyTheme(state.lastResult ? state.lastResult.family.id : 'OM');
  }

  init();
})();
