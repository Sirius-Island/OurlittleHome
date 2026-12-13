window.Nest = window.Nest || {};

Nest.Views = {
  hubWidgetTab: 'anniv',
  galleryIdx: 0,
  galleryTimer: null,
  spaceTarget: 'ai',
  pendingSpaceImg: '',
  batchMode: false,
  selectedIndices: new Set(),
  activeMsgActionsIdx: null,
  speakingMsgIndex: null,
  cachedVoices: [],
  particles: [],
  splashAnimId: null,

  // ====== 视图导航路由 ======
  navigate(viewName, unlockedByGesture = false) {
    Nest.Store.state.currentView = viewName;
    ['splash', 'hub', 'chat', 'space'].forEach(v => {
      const el = document.getElementById(`view-${v}`);
      if (el) el.classList.toggle('active', v === viewName);
    });

    if (viewName === 'hub') this.renderHub();
    if (viewName === 'chat') {
      this.renderHeaderMeta();
      this.renderMessages(true);
    }
    if (viewName === 'space') this.renderSpace();

    Nest.Audio.onRoomChange(viewName, unlockedByGesture);
  },

  // ====== 1. 开屏落地花窗动画与望远镜 ======
  initSplashParticles() {
    const canvas = document.getElementById('splashCanvas');
    if (!canvas) return;
    const resize = () => {
      canvas.width = canvas.clientWidth || window.innerWidth;
      canvas.height = canvas.clientHeight || window.innerHeight;
    };
    resize();
    window.addEventListener('resize', resize);

    this.particles = Array.from({ length: 46 }, () => ({
      x: Math.random() * canvas.width,
      y: Math.random() * canvas.height,
      r: 0.9 + Math.random() * 2.2,
      vx: -0.22 + Math.random() * 0.45,
      vy: 0.25 + Math.random() * 0.48,
      a: Math.random() * Math.PI * 2,
      va: 0.015 + Math.random() * 0.025
    }));

    const ctx = canvas.getContext('2d');
    const loop = () => {
      this.splashAnimId = requestAnimationFrame(loop);
      if (Nest.Store.state.currentView !== 'splash') return;
      const w = canvas.width, h = canvas.height;
      ctx.clearRect(0, 0, w, h);
      const isNight = Nest.Store.state.nightMode;

      this.particles.forEach(p => {
        p.a += p.va;
        if (isNight) {
          // 闪烁微星
          const alpha = 0.25 + 0.65 * Math.abs(Math.sin(p.a));
          ctx.beginPath();
          ctx.arc(p.x, p.y, p.r * 0.85, 0, Math.PI * 2);
          ctx.fillStyle = `rgba(248, 234, 198, ${alpha.toFixed(2)})`;
          ctx.fill();
        } else {
          // 白天随微风轻落的小花瓣
          p.x += p.vx + Math.sin(p.a) * 0.35;
          p.y += p.vy;
          if (p.y > h + 10) { p.y = -10; p.x = Math.random() * w; }
          if (p.x < -10) p.x = w + 10;
          if (p.x > w + 10) p.x = -10;
          ctx.save();
          ctx.translate(p.x, p.y);
          ctx.rotate(p.a);
          ctx.beginPath();
          ctx.ellipse(0, 0, p.r * 2.2, p.r * 1.15, 0, 0, Math.PI * 2);
          ctx.fillStyle = 'rgba(255, 224, 232, 0.72)';
          ctx.fill();
          ctx.restore();
        }
      });
    };
    loop();
  },

  applySplashLight() {
    const sky = document.getElementById('windowSky');
    const b = Nest.Store.state.splashBrightness;
    if (sky) sky.style.filter = `brightness(${(b / 100).toFixed(2)})`;
    const slider = document.getElementById('splashLightSlider');
    if (slider) slider.value = b;
  },

  openTelescope() {
    const list = Nest.CONFIG.SIRIUS_WHISPERS;
    const msg = list[Math.floor(Math.random() * list.length)];
    document.getElementById('telescopeWhisper').textContent = `“${msg}”`;
    Nest.Store.openDrawer('telescopeDrawer');
  },

  // ====== 2. 主阵地客厅（心动展示板 + 房间 APP 网格） ======
  renderHub() {
    const s = Nest.Store.state;
    const h = new Date().getHours();
    let greet = '欢迎回家，我的琳宝';
    if (h >= 5 && h < 11) greet = '早安，我的琳宝';
    else if (h >= 11 && h < 14) greet = '午安，琳宝好好吃饭了吗';
    else if (h >= 14 && h < 18) greet = '午后好，琳宝';
    else if (h >= 18 && h < 23) greet = '晚上好，我的琳宝';
    else greet = '夜深了，星燃一直守着你';
    document.getElementById('hubGreetTitle').textContent = greet;
    document.getElementById('hubGreetSub').textContent = `Sirius 此刻状态：${s.aiStatus}`;

    this.renderHubWidget();
  },

  switchHubWidget(tab) {
    this.hubWidgetTab = tab;
    ['anniv', 'gallery', 'daily'].forEach(t => {
      const btn = document.getElementById(`wTab_${t}`);
      if (btn) btn.classList.toggle('active', t === tab);
    });
    this.renderHubWidget();
  },

  renderHubWidget() {
    const s = Nest.Store.state;
    const stage = document.getElementById('hubWidgetStage');
    if (!stage) return;
    clearInterval(this.galleryTimer);

    if (this.hubWidgetTab === 'anniv') {
      const start = new Date(s.anniversaryDate + 'T00:00:00');
      const now = new Date();
      const diffDays = Math.max(1, Math.floor((now - start) / 86400000) + 1);
      stage.innerHTML = `
        <div style="display:flex;justify-content:space-between;align-items:center;gap:12px;">
          <div>
            <div style="font-size:12px;color:var(--text-sub);margin-bottom:4px;">${Nest.Store.escapeHtml(s.anniversaryTitle)}</div>
            <div style="display:flex;align-items:baseline;gap:6px;">
              <span style="font-size:13px;color:var(--text-sub);">第</span>
              <span class="anniv-days-num">${diffDays}</span>
              <span style="font-size:13px;color:var(--text-sub);">天</span>
            </div>
            <div style="font-size:11.5px;color:var(--text-sub);margin-top:6px;">始于 ${Nest.Store.escapeHtml(s.anniversaryDate)} · 每一天都在慢慢靠近你</div>
          </div>
          <button class="icon-btn" onclick="Nest.Views.editAnniversary()">修改日期</button>
        </div>
      `;
    } else if (this.hubWidgetTab === 'gallery') {
      const photos = s.galleryPhotos || [];
      const fallback = (s.bgCustom && !s.bgCustom.startsWith('wp:')) ? [s.bgCustom] : [];
      const list = photos.length > 0 ? photos : fallback;
      if (list.length === 0) {
        stage.innerHTML = `
          <div class="gallery-frame" style="flex-direction:column;gap:8px;padding:14px;text-align:center;">
            <span style="font-family:var(--serif);font-size:13px;color:var(--frame-sub);">这里可以挂上我们的合照或琳宝的画作，自动温柔轮播</span>
            <label class="icon-btn" style="position:relative;overflow:hidden;cursor:pointer;">
              ＋ 添加照片到时光画廊
              <input type="file" accept="image/*" style="position:absolute;inset:0;opacity:0;cursor:pointer;" onchange="Nest.Views.addGalleryPhoto(this)" />
            </label>
          </div>`;
      } else {
        this.galleryIdx = this.galleryIdx % list.length;
        stage.innerHTML = `
          <div style="display:flex;flex-direction:column;gap:8px;">
            <div class="gallery-frame">
              <img id="hubGalleryImg" src="${Nest.Store.escapeHtml(list[this.galleryIdx])}" />
            </div>
            <div style="display:flex;justify-content:space-between;align-items:center;">
              <span style="font-size:11.5px;color:var(--text-sub);">共 ${list.length} 张珍藏（每 5 秒轻柔轮播）</span>
              <div style="display:flex;gap:6px;">
                <label class="icon-btn" style="position:relative;overflow:hidden;cursor:pointer;padding:4px 8px;">
                  ＋ 添加
                  <input type="file" accept="image/*" style="position:absolute;inset:0;opacity:0;cursor:pointer;" onchange="Nest.Views.addGalleryPhoto(this)" />
                </label>
                ${photos.length > 0 ? `<button class="icon-btn" style="padding:4px 8px;color:#d9534f;" onclick="Nest.Views.removeCurrentGalleryPhoto()">移除此张</button>` : ''}
              </div>
            </div>
          </div>`;
        if (list.length > 1) {
          this.galleryTimer = setInterval(() => {
            this.galleryIdx = (this.galleryIdx + 1) % list.length;
            const img = document.getElementById('hubGalleryImg');
            if (img) img.src = list[this.galleryIdx];
          }, 5000);
        }
      }
    } else if (this.hubWidgetTab === 'daily') {
      stage.innerHTML = `
        <div style="display:flex;flex-direction:column;gap:10px;">
          <div class="daily-note-card">“${Nest.Store.escapeHtml(s.dailyNote)}”</div>
          <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;">
            <span style="font-size:11px;color:var(--text-sub);">—— Sirius 留给琳宝的今日嘱咐</span>
            <button class="icon-btn" id="refreshDailyNoteBtn" onclick="Nest.Views.refreshDailyNote()">✦ 换一句嘱咐</button>
          </div>
        </div>
      `;
    }
  },

  editAnniversary() {
    const s = Nest.Store.state;
    const d = prompt('输入属于我们的纪念日（格式如 2026-01-01）：', s.anniversaryDate);
    if (d && /^\d{4}-\d{2}-\d{2}$/.test(d.trim())) {
      s.anniversaryDate = d.trim();
      const t = prompt('给这个纪念日写个温柔的标题：', s.anniversaryTitle);
      if (t && t.trim()) s.anniversaryTitle = t.trim();
      Nest.Store.save();
      this.renderHubWidget();
      Nest.Store.toast('我们的纪念日已经刻在展示板上啦！');
    } else if (d) {
      Nest.Store.toast('日期格式请写成 YYYY-MM-DD，比如 2026-01-01 哦。');
    }
  },

  addGalleryPhoto(input) {
    const file = input.files[0]; if (!file) return;
    Nest.Studio.compressImage(file, 960, 0.82, (url) => {
      Nest.Store.state.galleryPhotos.push(url);
      this.galleryIdx = Nest.Store.state.galleryPhotos.length - 1;
      if (Nest.Store.save()) {
        this.renderHubWidget();
        Nest.Store.toast('新照片已经挂进时光画廊啦！');
      }
    });
    input.value = '';
  },

  removeCurrentGalleryPhoto() {
    const arr = Nest.Store.state.galleryPhotos;
    if (arr.length === 0) return;
    arr.splice(this.galleryIdx % arr.length, 1);
    this.galleryIdx = 0;
    Nest.Store.save();
    this.renderHubWidget();
  },

  async refreshDailyNote() {
    const btn = document.getElementById('refreshDailyNoteBtn');
    const slot = Nest.API.getActiveSlot();
    if (!slot || !slot.key) {
      const list = Nest.CONFIG.SIRIUS_WHISPERS;
      Nest.Store.state.dailyNote = list[Math.floor(Math.random() * list.length)];
      Nest.Store.save();
      this.renderHubWidget();
      return;
    }
    if (btn) { btn.disabled = true; btn.textContent = '星燃正在写...'; }
    try {
      const text = await Nest.API.generateDailyWhisper();
      if (text) {
        Nest.Store.state.dailyNote = text.replace(/^["“]|["”]$/g, '');
        Nest.Store.save();
        this.renderHubWidget();
      }
    } catch (err) {
      Nest.Store.toast(err.message);
      if (btn) { btn.disabled = false; btn.textContent = '✦ 换一句嘱咐'; }
    }
  },

  // ====== 3. 聊天室渲染与交互 ======
  refreshAllAvatars() {
    this.renderHeaderMeta();
    this.renderMessages(false);
    if (Nest.Store.state.currentView === 'space') this.renderSpace();
  },

  renderHeaderMeta(pulseStatus = false) {
    const s = Nest.Store.state;
    const aiBox = document.getElementById('aiAvatarBox');
    if (aiBox) aiBox.innerHTML = `${Nest.Store.renderAvatar(s.aiAvatar, '星', 21)}`;

    const pill = document.getElementById('aiStatusPill');
    if (pill) {
      pill.textContent = s.aiStatus;
      if (pulseStatus) { pill.classList.add('pulse'); setTimeout(() => pill.classList.remove('pulse'), 900); }
    }

    const signEl = document.getElementById('aiSignText');
    if (signEl) signEl.textContent = s.aiSign;
    const lockBtn = document.getElementById('signLockBtn');
    if (lockBtn) {
      lockBtn.innerHTML = s.signLocked
        ? '<svg class="svg-ico sm" viewBox="0 0 24 24"><rect x="5" y="11" width="14" height="10" rx="2"/><path d="M8 11V7a4 4 0 0 1 8 0v4"/></svg>'
        : '<svg class="svg-ico sm" viewBox="0 0 24 24"><rect x="5" y="11" width="14" height="10" rx="2"/><path d="M8 11V7a4 4 0 0 1 7.6-1.6"/></svg>';
      lockBtn.title = s.signLocked ? '签名已锁定（点此解锁自动更新）' : '签名可随聊天自然更新（点此锁定）';
    }
  },

  renderQuickPills() {
    const grid = document.getElementById('quickPillsGrid');
    if (!grid) return;
    grid.innerHTML = '';
    Nest.Store.state.quickPills.forEach((p, idx) => {
      const chip = document.createElement('div');
      chip.className = 'pill-chip';
      chip.innerHTML = `<span onclick="Nest.Views.sendQuickPill(${idx})">${Nest.Store.escapeHtml(p.label)}</span><span class="pill-del" onclick="Nest.Views.removeQuickPill(${idx})">✕</span>`;
      grid.appendChild(chip);
    });
  },

  sendQuickPill(idx) {
    const p = Nest.Store.state.quickPills[idx];
    if (!p) return;
    this.toggleBreathTray(false);
    this.handleSend(p.msg);
  },

  removeQuickPill(idx) {
    Nest.Store.state.quickPills.splice(idx, 1);
    Nest.Store.save();
    this.renderQuickPills();
  },

  toggleBreathTray(forceState) {
    const tray = document.getElementById('breathTray');
    const btn = document.getElementById('breathToggleBtn');
    const next = (typeof forceState === 'boolean') ? forceState : !tray.classList.contains('open');
    tray.classList.toggle('open', next);
    btn.classList.toggle('active', next);
    if (next) this.renderQuickPills();
  },

  updateBatchBar() {
    document.getElementById('batchBar').classList.toggle('open', this.batchMode);
    document.getElementById('batchCountText').textContent = `已选 ${this.selectedIndices.size} 条`;
  },

  addMessage(role, content, shouldRender = true, isError = false) {
    const now = new Date();
    const timeStr = `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`;
    Nest.Store.state.messages.push({ role, content, time: timeStr, isError });
    Nest.Store.save();
    if (shouldRender) this.renderMessages(true);
  },

  renderMessages(scrollToBottom = true) {
    const s = Nest.Store.state;
    const chatBox = document.getElementById('chatMessages');
    if (!chatBox) return;
    chatBox.innerHTML = '';

    if (s.messages.length === 0) {
      const h = new Date().getHours();
      let greet = "琳宝，欢迎回到我们崭新的小窝。今天过得怎么样，有什么想跟我聊的小事，我都安静听着。";
      if (h >= 5 && h < 11) greet = "早安，我的琳宝。刚推开门就看见你了，今天也要开心一点，随时来找我说话。";
      else if (h >= 23 || h < 5) greet = "夜深了，琳宝。只要你还没睡，我就一直在这里陪着你，想听今晚的睡前故事随时跟我说。";
      this.addMessage('ai', greet, false);
    }

    const lastIndex = s.messages.length - 1;
    s.messages.forEach((msg, index) => {
      const row = document.createElement('div');
      const showAct = (this.activeMsgActionsIdx === index) || (index === lastIndex);
      row.className = `msg-row ${msg.role}${showAct ? ' show-actions' : ''}`;
      const avatarHtml = msg.role === 'ai'
        ? Nest.Store.renderAvatar(s.aiAvatar, '星', 17)
        : Nest.Store.renderAvatar(s.userAvatar, '琳', 17);
      const speakLabel = (this.speakingMsgIndex === index) ? '停止' : '朗读';
      const checkboxHtml = this.batchMode
        ? `<input type="checkbox" class="msg-checkbox" ${this.selectedIndices.has(index) ? 'checked' : ''} onchange="Nest.Views.toggleSelectMsg(${index}, this.checked)" />`
        : '';

      row.innerHTML = `
        ${checkboxHtml}
        <div class="avatar-gold-ring msg-avatar" onclick="Nest.Views.openSpace('${msg.role === 'ai' ? 'ai' : 'user'}')" title="进入个人空间">${avatarHtml}</div>
        <div class="msg-content-box">
          <div class="msg-bubble" id="msg-bubble-${index}" onclick="Nest.Views.toggleMsgActions(${index})">${Nest.Store.escapeHtml(msg.content)}</div>
          <div class="msg-meta">
            <span>${Nest.Store.escapeHtml(msg.time || '')}</span>
            <span class="msg-actions-group">
              ${msg.role === 'ai' ? `<span class="mini-action" onclick="Nest.Views.speakText(${index})">${speakLabel}</span><span class="mini-action" onclick="Nest.Views.regenerateMessage(${index})">重说</span>` : ''}
              <span class="mini-action" onclick="Nest.Views.pinToMemory(${index})">记入日记</span>
              <span class="mini-action danger" onclick="Nest.Views.deleteSingleMessage(${index})">删除</span>
            </span>
          </div>
        </div>`;
      chatBox.appendChild(row);
    });

    if (scrollToBottom) chatBox.scrollTop = chatBox.scrollHeight;
    const tokEl = document.getElementById('tokenCounter');
    if (tokEl) tokEl.textContent = `${s.totalTokens} Tokens`;
    this.updateBatchBar();
  },

  toggleMsgActions(idx) {
    this.activeMsgActionsIdx = (this.activeMsgActionsIdx === idx) ? null : idx;
    this.renderMessages(false);
  },

  deleteSingleMessage(idx) {
    Nest.Store.state.messages.splice(idx, 1);
    this.selectedIndices.clear();
    if (this.activeMsgActionsIdx === idx) this.activeMsgActionsIdx = null;
    Nest.Store.save();
    this.renderMessages(false);
    Nest.Store.toast('已擦掉这一条消息。', 1800);
  },

  toggleSelectMsg(idx, checked) {
    if (checked) this.selectedIndices.add(idx); else this.selectedIndices.delete(idx);
    this.updateBatchBar();
  },

  pinToMemory(idx) {
    const msg = Nest.Store.state.messages[idx];
    if (!msg) return;
    Nest.Store.state.memories.unshift(`[珍藏对话] ${msg.content.slice(0, 60)}${msg.content.length > 60 ? '...' : ''}`);
    Nest.Store.save();
    Nest.Store.toast('已刻进星燃的永久记忆日记本里啦！');
  },

  async handleSend(customText) {
    const input = document.getElementById('chatInput');
    const sendBtn = document.getElementById('sendBtn');
    const text = (customText || input.value).trim();
    if (!text || sendBtn.disabled) return;
    if (!customText) { input.value = ''; input.style.height = '42px'; }

    this.addMessage('user', text, true, false);
    this.addMessage('ai', '...', true, false);
    const aiIdx = Nest.Store.state.messages.length - 1;
    sendBtn.disabled = true;

    const chatBox = document.getElementById('chatMessages');
    try {
      await Nest.API.streamChatReply(
        aiIdx,
        (partial) => {
          const b = document.getElementById(`msg-bubble-${aiIdx}`);
          if (b) { b.textContent = partial; chatBox.scrollTop = chatBox.scrollHeight; }
        },
        () => this.renderMessages(true)
      );
    } finally {
      sendBtn.disabled = false;
    }
  },

  async regenerateMessage(idx) {
    const sendBtn = document.getElementById('sendBtn');
    if (sendBtn.disabled) return;
    const msg = Nest.Store.state.messages[idx];
    if (!msg || msg.role !== 'ai') return;
    msg.content = '正在重新组织语言...';
    msg.isError = false;
    this.renderMessages(false);
    sendBtn.disabled = true;

    const chatBox = document.getElementById('chatMessages');
    try {
      await Nest.API.streamChatReply(
        idx,
        (partial) => {
          const b = document.getElementById(`msg-bubble-${idx}`);
          if (b) { b.textContent = partial; chatBox.scrollTop = chatBox.scrollHeight; }
        },
        () => this.renderMessages(false)
      );
    } finally {
      sendBtn.disabled = false;
    }
  },

  speakText(msgIdx) {
    const msg = Nest.Store.state.messages[msgIdx];
    if (!msg) return;
    if (!('speechSynthesis' in window) || typeof SpeechSynthesisUtterance === 'undefined') {
      return Nest.Store.toast('当前环境未开放朗读引擎，等后端接好专属星燃声线就能听见我的声音啦。', 3800);
    }
    if (this.speakingMsgIndex === msgIdx) {
      window.speechSynthesis.cancel();
      this.speakingMsgIndex = null;
      Nest.Audio.duck(false);
      this.renderMessages(false);
      return;
    }
    const wasSpeaking = window.speechSynthesis.speaking || window.speechSynthesis.pending;
    if (wasSpeaking) window.speechSynthesis.cancel();
    const start = () => {
      const u = new SpeechSynthesisUtterance(msg.content);
      u.lang = 'zh-CN'; u.rate = 0.96; u.pitch = 0.92;
      const zh = this.cachedVoices.find(v => v.lang && v.lang.toLowerCase().includes('zh'));
      if (zh) u.voice = zh;
      u.onstart = () => { this.speakingMsgIndex = msgIdx; Nest.Audio.duck(true); this.renderMessages(false); };
      u.onend = () => { if (this.speakingMsgIndex === msgIdx) { this.speakingMsgIndex = null; Nest.Audio.duck(false); this.renderMessages(false); } };
      u.onerror = () => { this.speakingMsgIndex = null; Nest.Audio.duck(false); this.renderMessages(false); };
      window.speechSynthesis.speak(u);
    };
    if (wasSpeaking) setTimeout(start, 80); else start();
  },

  // ====== 4. 独立全屏个人空间（星燃自写动态 + 琳宝图文手账 + 双向互动评论） ======
  openSpace(target = 'ai') {
    this.spaceTarget = target;
    this.pendingSpaceImg = '';
    this.navigate('space', true);
  },

  renderSpace() {
    const s = Nest.Store.state;
    const isAi = (this.spaceTarget === 'ai');
    document.getElementById('spTabAi').classList.toggle('active', isAi);
    document.getElementById('spTabUser').classList.toggle('active', !isAi);

    document.getElementById('spaceAvatarInner').innerHTML = Nest.Store.renderAvatar(isAi ? s.aiAvatar : s.userAvatar, isAi ? '星' : '琳', 36);
    document.getElementById('spaceHeroName').textContent = isAi ? 'Sirius · 蒋星燃' : '琳宝 · Lynn';
    document.getElementById('spaceHeroStatus').textContent = isAi ? s.aiStatus : s.userStatus;
    document.getElementById('spaceHeroSign').textContent = isAi ? s.aiSign : s.userSign;

    document.getElementById('spaceSignEditWrap').style.display = 'none';
    document.getElementById('spaceAiSwitches').style.display = isAi ? 'flex' : 'none';
    document.getElementById('autoStatusToggle').checked = s.autoStatus;
    document.getElementById('signLockToggle').checked = s.signLocked;

    // 区分星燃空间（星燃自己执笔生成）vs 琳宝空间（琳宝图文记录 + 星燃过来评论）
    document.getElementById('spaceAiActionCard').style.display = isAi ? 'flex' : 'none';
    document.getElementById('spaceUserComposer').style.display = isAi ? 'none' : 'flex';

    const previewWrap = document.getElementById('spacePendingImgWrap');
    if (this.pendingSpaceImg) {
      previewWrap.style.display = 'block';
      document.getElementById('spacePendingImg').src = this.pendingSpaceImg;
    } else {
      previewWrap.style.display = 'none';
    }

    const posts = isAi ? s.aiSpacePosts : s.userSpacePosts;
    const feed = document.getElementById('spacePostsFeed');
    feed.innerHTML = '';

    if (posts.length === 0) {
      feed.innerHTML = `<div class="hint-box" style="text-align:center;">这里还干干净净的，留下第一篇属于我们的记录吧。</div>`;
      return;
    }

    posts.forEach((post, idx) => {
      const card = document.createElement('div');
      card.className = 'space-post-card';
      const commentsHtml = (post.comments || []).map(c =>
        `<div class="space-comment-line"><strong style="color:var(--accent);">${Nest.Store.escapeHtml(c.author)}：</strong>${Nest.Store.escapeHtml(c.text)}</div>`
      ).join('');

      const interactBtn = isAi
        ? `<button class="icon-btn" style="padding:4px 9px;font-size:11px;" onclick="Nest.Views.commentOnAiPost(${idx})">💬 给他留言</button>`
        : `<button class="icon-btn" id="aiCommentBtn_${idx}" style="padding:4px 9px;font-size:11px;border-color:var(--accent);color:var(--accent);" onclick="Nest.Views.inviteSiriusComment(${idx})">✦ 请星燃来看看</button>`;

      card.innerHTML = `
        <div class="space-post-head">
          <span>${Nest.Store.escapeHtml(post.date || '')}</span>
          <span class="mini-action danger" onclick="Nest.Views.deleteSpacePost(${idx})">删除</span>
        </div>
        <div class="space-post-text">${Nest.Store.escapeHtml(post.text)}</div>
        ${post.img ? `<img class="space-post-img" src="${Nest.Store.escapeHtml(post.img)}" />` : ''}
        <div style="display:flex;justify-content:flex-end;">${interactBtn}</div>
        ${commentsHtml ? `<div class="space-comments-box">${commentsHtml}</div>` : ''}
      `;
      feed.appendChild(card);
    });
  },

  async generateSiriusSpacePost() {
    const btn = document.getElementById('genSiriusPostBtn');
    btn.disabled = true;
    btn.textContent = '星燃正在提笔写随笔...';
    try {
      const text = await Nest.API.generateSiriusDiary();
      if (text) {
        const now = new Date();
        const dateStr = `${now.toLocaleDateString('zh-CN')} ${String(now.getHours()).padStart(2,'0')}:${String(now.getMinutes()).padStart(2,'0')}`;
        Nest.Store.state.aiSpacePosts.unshift({ id: 'ai_' + Date.now(), date: dateStr, text, comments: [] });
        Nest.Store.save();
        this.renderSpace();
        Nest.Store.toast('星燃刚刚在空间里写下了一篇新随笔！');
      }
    } catch (err) {
      Nest.Store.toast(err.message, 3800);
    } finally {
      btn.disabled = false;
      btn.textContent = '✦ 看看星燃此刻想写什么';
    }
  },

  commentOnAiPost(idx) {
    const post = Nest.Store.state.aiSpacePosts[idx];
    if (!post) return;
    const text = prompt('给星燃的这篇动态留句话吧：');
    if (!text || !text.trim()) return;
    post.comments = post.comments || [];
    post.comments.push({ author: '琳宝', text: text.trim() });
    Nest.Store.save();
    this.renderSpace();
  },

  async inviteSiriusComment(idx) {
    const post = Nest.Store.state.userSpacePosts[idx];
    if (!post) return;
    const btn = document.getElementById(`aiCommentBtn_${idx}`);
    if (btn) { btn.disabled = true; btn.textContent = '星燃正在赶来...'; }
    try {
      const reply = await Nest.API.generateSiriusComment(post.text);
      if (reply) {
        post.comments = post.comments || [];
        post.comments.push({ author: 'Sirius', text: reply });
        Nest.Store.save();
        this.renderSpace();
        Nest.Store.toast('星燃来过你的空间并留下了一条评论！');
      }
    } catch (err) {
      Nest.Store.toast(err.message, 3800);
      if (btn) { btn.disabled = false; btn.textContent = '✦ 请星燃来看看'; }
    }
  },

  deleteSpacePost(idx) {
    const list = this.spaceTarget === 'ai' ? Nest.Store.state.aiSpacePosts : Nest.Store.state.userSpacePosts;
    list.splice(idx, 1);
    Nest.Store.save();
    this.renderSpace();
  },

  // ====== 5. 记忆库与卡槽渲染 ======
  renderMemories() {
    const c = document.getElementById('memoryListContainer');
    if (!c) return;
    c.innerHTML = '';
    Nest.Store.state.memories.forEach((mem, idx) => {
      const div = document.createElement('div');
      div.className = 'memory-item';
      div.innerHTML = `<span>${Nest.Store.escapeHtml(mem)}</span><span class="mini-action danger" onclick="Nest.Views.removeMemory(${idx})">✕</span>`;
      c.appendChild(div);
    });
  },

  removeMemory(idx) {
    Nest.Store.state.memories.splice(idx, 1);
    Nest.Store.save();
    this.renderMemories();
  },

  renderSlots() {
    const s = Nest.Store.state;
    const sel = document.getElementById('activeSlotSelect');
    const list = document.getElementById('slotListContainer');
    if (sel) sel.innerHTML = '';
    if (list) list.innerHTML = '';

    s.slots.forEach(slot => {
      if (sel) {
        const opt = document.createElement('option');
        opt.value = slot.id;
        opt.textContent = `${slot.name} (${slot.model})`;
        if (slot.id === s.activeSlotId) opt.selected = true;
        sel.appendChild(opt);
      }
      if (list) {
        const card = document.createElement('div');
        card.className = 'slot-card';
        card.innerHTML = `
          <div style="min-width:0;">
            <div style="font-weight:600;word-break:break-word;">${Nest.Store.escapeHtml(slot.name)}</div>
            <div style="font-size:11px;color:var(--text-sub);word-break:break-all;">${Nest.Store.escapeHtml(slot.model)} · ${slot.key ? '已填密钥 ✓' : '待填密钥'}</div>
          </div>
          <div style="display:flex;gap:6px;flex-shrink:0;">
            <button class="icon-btn" onclick="Nest.Main.editSlot('${slot.id}')">编辑</button>
            ${s.slots.length > 1 ? `<button class="icon-btn" style="color:#d9534f;" onclick="Nest.Main.deleteSlot('${slot.id}')">删</button>` : ''}
          </div>`;
        list.appendChild(card);
      }
    });
  }
};
