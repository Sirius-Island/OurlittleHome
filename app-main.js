window.Nest = window.Nest || {};

Nest.Main = {
  editingSlotId: null,

  init() {
    Nest.Store.init();
    Nest.Audio.init();

    if ('speechSynthesis' in window) {
      const load = () => { Nest.Views.cachedVoices = window.speechSynthesis.getVoices() || []; };
      load();
      window.speechSynthesis.onvoiceschanged = load;
    }

    Nest.Studio.bindEvents();
    this.bindGlobalEvents();
    this.bindChatEvents();
    this.bindSpaceEvents();
    this.bindSettingsEvents();
    this.bindMusicEvents();
    this.bindMemoryEvents();

    Nest.Studio.applyVisualStyles();
    Nest.Views.renderHeaderMeta();
    Nest.Views.renderSlots();
    Nest.Views.renderQuickPills();
    Nest.Views.initSplashParticles();
    Nest.Views.applySplashLight();
    Nest.Audio.syncButtons();
    Nest.Views.navigate('splash', false);
  },

  bindGlobalEvents() {
    // 全局日夜间切换按钮（各页面共用）
    document.querySelectorAll('.theme-toggle-btn').forEach(btn => {
      btn.addEventListener('click', () => {
        Nest.Store.state.nightMode = !Nest.Store.state.nightMode;
        Nest.Store.save();
        Nest.Studio.applyVisualStyles();
      });
    });

    // 全局各界面音乐角标（控制当前界面的开关偏好）
    document.querySelectorAll('.music-btn').forEach(btn => {
      btn.addEventListener('click', () => Nest.Audio.toggleForCurrentRoom());
    });

    // 开屏：光效滑块、望远镜、天狼星、推门回家
    document.getElementById('splashLightSlider').addEventListener('input', (e) => {
      Nest.Store.state.splashBrightness = parseInt(e.target.value, 10);
      Nest.Store.save();
      Nest.Views.applySplashLight();
    });
    document.getElementById('siriusBeacon').addEventListener('click', () => Nest.Views.openTelescope());
    document.getElementById('telescopeBtn').addEventListener('click', () => Nest.Views.openTelescope());
    document.getElementById('nextWhisperBtn').addEventListener('click', () => Nest.Views.openTelescope());
    document.getElementById('enterHomeBtn').addEventListener('click', () => {
      // 第一次推门回家时若用户希望在主阵地听歌且尚未静音，可温和唤醒
      Nest.Views.navigate('hub', true);
    });

    // 主阵地导航与按钮
    document.getElementById('backToSplashBtn').addEventListener('click', () => Nest.Views.navigate('splash', true));
    document.getElementById('appOpenChat').addEventListener('click', () => Nest.Views.navigate('chat', true));
    document.getElementById('appOpenSpace').addEventListener('click', () => Nest.Views.openSpace('ai'));
    document.getElementById('appOpenMemory').addEventListener('click', () => { Nest.Views.renderMemories(); Nest.Store.openDrawer('memoryDrawer'); });
    document.getElementById('appOpenStudio').addEventListener('click', () => Nest.Studio.openStudio('pack'));
    document.getElementById('appOpenMusic').addEventListener('click', () => { Nest.Audio.renderMusicDrawer(); Nest.Store.openDrawer('musicDrawer'); });
    document.getElementById('appOpenSettings').addEventListener('click', () => this.openSettingsModal());
    document.getElementById('appSoonRadio').addEventListener('click', () => {
      Nest.Store.toast('故事电台房间已为你留好门牌！现在也可以直接去聊天室听我讲今晚的睡前故事哦。', 3400);
    });
    document.getElementById('appSoonGame').addEventListener('click', () => {
      Nest.Store.toast('心动小游戏角已经预留好位置啦，等接上后端就陪琳宝一起玩！', 3200);
    });
  },

  bindChatEvents() {
    const toggleHubMenu = (force) => {
      const mask = document.getElementById('hubMenuMask');
      const btn = document.getElementById('hubMenuBtn');
      const next = (typeof force === 'boolean') ? force : !mask.classList.contains('open');
      mask.classList.toggle('open', next);
      btn.classList.toggle('active', next);
    };

    document.getElementById('chatBackHubBtn').addEventListener('click', () => Nest.Views.navigate('hub', true));
    document.getElementById('aiAvatarBox').addEventListener('click', () => Nest.Views.openSpace('ai'));
    document.getElementById('aiSignText').addEventListener('click', () => Nest.Views.openSpace('ai'));
    document.getElementById('signLockBtn').addEventListener('click', () => {
      Nest.Store.state.signLocked = !Nest.Store.state.signLocked;
      Nest.Store.save();
      Nest.Views.renderHeaderMeta();
      Nest.Store.toast(Nest.Store.state.signLocked ? '签名已锁定，一直为你留着这一句' : '签名已解锁，星燃偶尔会悄悄换新句子');
    });
    document.getElementById('aiStatusPill').addEventListener('click', () => {
      const s = Nest.Store.state;
      s.statusIdx = (s.statusIdx + 1) % Nest.CONFIG.STATUS_LIST.length;
      s.aiStatus = Nest.CONFIG.STATUS_LIST[s.statusIdx];
      Nest.Store.save();
      Nest.Views.renderHeaderMeta(true);
    });

    document.getElementById('hubMenuBtn').addEventListener('click', (e) => { e.stopPropagation(); Nest.Views.toggleBreathTray(false); toggleHubMenu(); });
    document.getElementById('hubMenuMask').addEventListener('click', (e) => { if (e.target.id === 'hubMenuMask') toggleHubMenu(false); });
    document.getElementById('menuStudioBtn').addEventListener('click', () => { toggleHubMenu(false); Nest.Studio.openStudio('pack'); });
    document.getElementById('menuSpaceBtn').addEventListener('click', () => { toggleHubMenu(false); Nest.Views.openSpace('ai'); });
    document.getElementById('menuMemoryBtn').addEventListener('click', () => { toggleHubMenu(false); Nest.Views.renderMemories(); Nest.Store.openDrawer('memoryDrawer'); });
    document.getElementById('menuMusicBtn').addEventListener('click', () => { toggleHubMenu(false); Nest.Audio.renderMusicDrawer(); Nest.Store.openDrawer('musicDrawer'); });
    document.getElementById('menuSettingsBtn').addEventListener('click', () => { toggleHubMenu(false); this.openSettingsModal(); });
    document.getElementById('menuBatchBtn').addEventListener('click', () => {
      toggleHubMenu(false);
      Nest.Views.batchMode = !Nest.Views.batchMode;
      Nest.Views.selectedIndices.clear();
      Nest.Views.renderMessages(false);
    });
    document.getElementById('menuSummarizeBtn').addEventListener('click', async () => {
      toggleHubMenu(false);
      const slot = Nest.API.getActiveSlot();
      if (!slot || !slot.key) return Nest.Store.toast('请先在「大脑设置」里填入 API Key 哦，琳宝。');
      Nest.Store.toast('正在浓缩我们的回忆...', 2000);
      await Nest.API.autoSummarizeMemory();
      Nest.Store.toast('已把最近的聊天浓缩成新日记存进记忆库啦！');
    });

    // 批量管理条
    document.getElementById('batchCancelBtn').addEventListener('click', () => { Nest.Views.batchMode = false; Nest.Views.selectedIndices.clear(); Nest.Views.renderMessages(false); });
    document.getElementById('batchSelectErrorsBtn').addEventListener('click', () => {
      Nest.Store.state.messages.forEach((m, i) => {
        if (m.isError || (m.role === 'ai' && m.content.includes('连接大脑时遇到了一点小波折'))) Nest.Views.selectedIndices.add(i);
      });
      Nest.Views.renderMessages(false);
    });
    document.getElementById('batchDeleteBtn').addEventListener('click', () => {
      if (Nest.Views.selectedIndices.size === 0) return Nest.Store.toast('先勾选想删除的消息哦。');
      const count = Nest.Views.selectedIndices.size;
      Nest.Store.state.messages = Nest.Store.state.messages.filter((_, i) => !Nest.Views.selectedIndices.has(i));
      Nest.Views.selectedIndices.clear();
      Nest.Views.batchMode = false;
      Nest.Store.save();
      Nest.Views.renderMessages(false);
      Nest.Store.toast(`已删掉选中的 ${count} 条消息。`);
    });

    // 输入与呼吸箱
    document.getElementById('breathToggleBtn').addEventListener('click', () => { toggleHubMenu(false); Nest.Views.toggleBreathTray(); });
    document.getElementById('closeBreathBtn').addEventListener('click', () => Nest.Views.toggleBreathTray(false));
    document.getElementById('addPillBtn').addEventListener('click', () => {
      const input = document.getElementById('newPillInput');
      const val = input.value.trim(); if (!val) return;
      Nest.Store.state.quickPills.push({ label: val.length > 8 ? `${val.slice(0, 7)}…` : val, msg: val });
      input.value = ''; Nest.Store.save(); Nest.Views.renderQuickPills();
    });

    const chatInput = document.getElementById('chatInput');
    document.getElementById('sendBtn').addEventListener('click', () => Nest.Views.handleSend());
    chatInput.addEventListener('keydown', (e) => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); Nest.Views.handleSend(); } });
    chatInput.addEventListener('input', function() { this.style.height = '42px'; this.style.height = Math.min(this.scrollHeight, 116) + 'px'; });
    document.getElementById('chatMessages').addEventListener('click', () => {
      if (document.getElementById('breathTray').classList.contains('open')) Nest.Views.toggleBreathTray(false);
    });
  },

  bindSpaceEvents() {
    document.getElementById('spaceBackBtn').addEventListener('click', () => Nest.Views.navigate('hub', true));
    document.getElementById('spaceGoChatBtn').addEventListener('click', () => Nest.Views.navigate('chat', true));
    document.getElementById('spTabAi').addEventListener('click', () => { Nest.Views.spaceTarget = 'ai'; Nest.Views.renderSpace(); });
    document.getElementById('spTabUser').addEventListener('click', () => { Nest.Views.spaceTarget = 'user'; Nest.Views.renderSpace(); });
    document.getElementById('spaceAvatarTrigger').addEventListener('click', () => Nest.Studio.openAvatarCropper(Nest.Views.spaceTarget));

    document.getElementById('spaceHeroStatus').addEventListener('click', () => {
      const s = Nest.Store.state;
      if (Nest.Views.spaceTarget === 'ai') {
        s.statusIdx = (s.statusIdx + 1) % Nest.CONFIG.STATUS_LIST.length;
        s.aiStatus = Nest.CONFIG.STATUS_LIST[s.statusIdx];
      } else {
        const next = prompt('修改琳宝此刻的状态：', s.userStatus);
        if (next && next.trim()) s.userStatus = next.trim();
      }
      Nest.Store.save(); Nest.Views.renderHeaderMeta(true); Nest.Views.renderSpace();
    });

    document.getElementById('spaceHeroSign').addEventListener('click', () => {
      const box = document.getElementById('spaceSignEditWrap');
      const input = document.getElementById('spaceSignInput');
      input.value = Nest.Views.spaceTarget === 'ai' ? Nest.Store.state.aiSign : Nest.Store.state.userSign;
      box.style.display = 'flex';
      input.focus();
    });
    document.getElementById('cancelSpaceSignBtn').addEventListener('click', () => { document.getElementById('spaceSignEditWrap').style.display = 'none'; });
    document.getElementById('saveSpaceSignBtn').addEventListener('click', () => {
      const val = document.getElementById('spaceSignInput').value.trim(); if (!val) return;
      if (Nest.Views.spaceTarget === 'ai') Nest.Store.state.aiSign = val; else Nest.Store.state.userSign = val;
      Nest.Store.save(); Nest.Views.renderHeaderMeta(); Nest.Views.renderSpace();
      Nest.Store.toast('新签名已保存！');
    });

    document.getElementById('autoStatusToggle').addEventListener('change', (e) => {
      Nest.Store.state.autoStatus = e.target.checked; Nest.Store.save();
      Nest.Store.toast(e.target.checked ? '已开启：星燃会随时间和聊天自然换状态' : '已切换为手动固定状态');
    });
    document.getElementById('signLockToggle').addEventListener('change', (e) => {
      Nest.Store.state.signLocked = e.target.checked; Nest.Store.save(); Nest.Views.renderHeaderMeta();
      Nest.Store.toast(e.target.checked ? '已锁定星燃当前签名' : '已解锁，星燃偶尔会写新签名');
    });

    document.getElementById('genSiriusPostBtn').addEventListener('click', () => Nest.Views.generateSiriusSpacePost());

    document.getElementById('spacePhotoInput').addEventListener('change', (e) => {
      const file = e.target.files[0]; if (!file) return;
      Nest.Studio.compressImage(file, 1000, 0.82, (url) => {
        Nest.Views.pendingSpaceImg = url;
        Nest.Views.renderSpace();
      });
      e.target.value = '';
    });
    document.getElementById('clearPendingSpaceImgBtn').addEventListener('click', () => {
      Nest.Views.pendingSpaceImg = ''; Nest.Views.renderSpace();
    });
    document.getElementById('publishUserPostBtn').addEventListener('click', () => {
      const ta = document.getElementById('userPostTextarea');
      const text = ta.value.trim();
      if (!text && !Nest.Views.pendingSpaceImg) return Nest.Store.toast('写点心情或附一张图再发吧，琳宝。');
      const now = new Date();
      const dateStr = `${now.toLocaleDateString('zh-CN')} ${String(now.getHours()).padStart(2,'0')}:${String(now.getMinutes()).padStart(2,'0')}`;
      Nest.Store.state.userSpacePosts.unshift({
        id: 'u_' + Date.now(),
        date: dateStr,
        text: text || '分享了一张此刻的画面',
        img: Nest.Views.pendingSpaceImg || '',
        comments: []
      });
      ta.value = '';
      Nest.Views.pendingSpaceImg = '';
      Nest.Store.save();
      Nest.Views.renderSpace();
      Nest.Store.toast('已经发布到琳宝的空间啦，可以点「请星燃来看看」叫我留言哦！');
    });
  },

  bindMusicEvents() {
    document.getElementById('musicVolSlider').addEventListener('input', (e) => {
      const v = parseInt(e.target.value, 10);
      document.getElementById('musicVolVal').textContent = v + '%';
      Nest.Audio.setVolume(v / 100);
    });

    ['splash', 'hub', 'chat', 'space'].forEach(r => {
      const el = document.getElementById(`roomAudio_${r}`);
      if (el) el.addEventListener('change', (e) => {
        Nest.Store.state.roomAudioPref[r] = e.target.checked;
        Nest.Store.save();
        if (Nest.Store.state.currentView === r) {
          if (e.target.checked) Nest.Audio.play(); else Nest.Audio.pause(true);
        }
      });
    });

    document.getElementById('addMusicUrlBtn').addEventListener('click', () => {
      const name = document.getElementById('musicNameInput').value.trim() || '我们的私藏旋律';
      const url = document.getElementById('musicUrlInput').value.trim();
      if (!url) return Nest.Store.toast('请先填好音频直链（或仓库里的 ./文件名.mp3 路径）哦。');
      const id = 'custom_' + Date.now();
      Nest.Store.state.customTracks.push({ id, name, desc: url.slice(0, 42), src: url });
      document.getElementById('musicNameInput').value = '';
      document.getElementById('musicUrlInput').value = '';
      Nest.Store.save();
      Nest.Audio.selectTrack(id);
      Nest.Store.toast(`已添加「${name}」并开始全屋播放！`);
    });
  },

  // ====== API 设置与卡槽 ======
  showFeedback(type, htmlMsg) {
    const el = document.getElementById('connFeedback');
    el.className = `status-feedback ${type}`;
    el.innerHTML = htmlMsg;
  },
  hideFeedback() {
    const el = document.getElementById('connFeedback');
    el.className = 'status-feedback';
    el.innerHTML = '';
  },

  openSettingsModal() {
    const s = Nest.Store.state;
    document.getElementById('maxTokensSlider').value = s.maxTokens;
    document.getElementById('maxTokensVal').textContent = s.maxTokens;
    document.getElementById('contextLimitSlider').value = s.contextLimit;
    document.getElementById('contextLimitVal').textContent = s.contextLimit;
    document.getElementById('systemPromptInput').value = s.systemPrompt;
    this.resetSlotForm();
    Nest.Views.renderSlots();
    Nest.Store.openDrawer('settingsDrawer');
  },

  resetSlotForm() {
    this.editingSlotId = null;
    document.getElementById('slotFormTitle').textContent = '添加新模型配置';
    document.getElementById('cancelEditBtn').style.display = 'none';
    ['slotNameInput','slotUrlInput','slotKeyInput','slotModelInput'].forEach(id => document.getElementById(id).value = '');
    document.getElementById('fetchedModelsWrap').style.display = 'none';
    this.hideFeedback();
  },

  editSlot(id) {
    const slot = Nest.Store.state.slots.find(sl => sl.id === id);
    if (!slot) return;
    this.editingSlotId = id;
    document.getElementById('slotFormTitle').textContent = `正在编辑：${slot.name}`;
    document.getElementById('cancelEditBtn').style.display = 'inline-flex';
    document.getElementById('slotNameInput').value = slot.name;
    document.getElementById('slotUrlInput').value = slot.url;
    document.getElementById('slotKeyInput').value = slot.key;
    document.getElementById('slotModelInput').value = slot.model;
    document.getElementById('fetchedModelsWrap').style.display = 'none';
    this.hideFeedback();
  },

  deleteSlot(id) {
    const s = Nest.Store.state;
    s.slots = s.slots.filter(sl => sl.id !== id);
    if (s.activeSlotId === id) s.activeSlotId = s.slots[0].id;
    if (this.editingSlotId === id) this.resetSlotForm();
    Nest.Store.save(); Nest.Views.renderSlots();
  },

  bindSettingsEvents() {
    document.getElementById('cancelEditBtn').addEventListener('click', () => this.resetSlotForm());
    document.getElementById('activeSlotSelect').addEventListener('change', (e) => {
      Nest.Store.state.activeSlotId = e.target.value; Nest.Store.save();
    });

    document.getElementById('fetchModelsBtn').addEventListener('click', async () => {
      const url = document.getElementById('slotUrlInput').value.trim() || 'https://generativelanguage.googleapis.com/v1beta/openai';
      const key = document.getElementById('slotKeyInput').value.trim();
      const btn = document.getElementById('fetchModelsBtn');
      if (!key) return this.showFeedback('err', '请先填好你的 <strong>API Key</strong> 再点获取模型列表哦。');
      btn.disabled = true; btn.textContent = '拉取中...';
      this.showFeedback('info', '正在查询可用模型列表...');
      try {
        let modelList = [];
        if (Nest.API.isGoogleOfficialUrl(url)) {
          const r = await fetch(`https://generativelanguage.googleapis.com/v1beta/models?key=${encodeURIComponent(key)}`);
          if (!r.ok) throw new Error(Nest.API.formatFriendlyError(r.status, await r.text()));
          const data = await r.json();
          modelList = (data.models || [])
            .filter(m => Array.isArray(m.supportedGenerationMethods) && m.supportedGenerationMethods.includes('generateContent'))
            .map(m => { const id = (m.name || '').replace(/^models\//, ''); return { id, label: m.displayName ? `${m.displayName} (${id})` : id }; })
            .filter(m => m.id && !m.id.includes('embedding') && !m.id.includes('aqa'));
          modelList.sort((a, b) => {
            const sc = id => id.includes('gemini-3') ? 0 : id.includes('gemini-2.5') ? 1 : id.includes('gemini-2.0') ? 2 : id.includes('gemini') ? 3 : 4;
            return sc(a.id) - sc(b.id) || a.id.localeCompare(b.id);
          });
        } else {
          let clean = url.replace(/\/+$/, '').replace(/\/chat\/completions$/, '');
          const r = await fetch(`${clean}/models`, { headers: { 'Authorization': `Bearer ${key}` } });
          if (!r.ok) throw new Error(Nest.API.formatFriendlyError(r.status, await r.text()));
          const data = await r.json();
          modelList = (data.data || data.models || []).map(m => {
            const id = typeof m === 'string' ? m : (m.id || m.name || '').replace(/^models\//, '');
            return { id, label: id };
          }).filter(m => m.id);
        }
        if (modelList.length === 0) throw new Error('没有返回可用的对话模型列表。');
        const sel = document.getElementById('fetchedModelsSelect');
        sel.innerHTML = `<option value="">找到 ${modelList.length} 个可用模型，点这里挑选</option>`;
        modelList.forEach(m => { const opt = document.createElement('option'); opt.value = m.id; opt.textContent = m.label; sel.appendChild(opt); });
        document.getElementById('fetchedModelsWrap').style.display = 'block';
        const cur = document.getElementById('slotModelInput').value.trim();
        if (!cur || /\s/.test(cur)) { sel.value = modelList[0].id; document.getElementById('slotModelInput').value = modelList[0].id; }
        this.showFeedback('ok', `找到 <strong>${modelList.length} 个</strong>可用模型！挑一个再点「测试连接」吧。`);
      } catch (err) {
        this.showFeedback('err', `拉取失败：${Nest.Store.escapeHtml(err.message.includes('Failed to fetch') ? '无法连接到服务器，请确认网络节点已开启。' : err.message)}`);
      } finally { btn.disabled = false; btn.textContent = '获取模型列表'; }
    });

    document.getElementById('fetchedModelsSelect').addEventListener('change', (e) => {
      if (e.target.value) { document.getElementById('slotModelInput').value = e.target.value; this.hideFeedback(); }
    });

    document.getElementById('testConnBtn').addEventListener('click', async () => {
      const url = document.getElementById('slotUrlInput').value.trim() || 'https://generativelanguage.googleapis.com/v1beta/openai';
      const key = document.getElementById('slotKeyInput').value.trim();
      const model = document.getElementById('slotModelInput').value.trim();
      const btn = document.getElementById('testConnBtn');
      if (!key) return this.showFeedback('err', '请先填入 API Key 再测试哦。');
      if (!model || /\s/.test(model)) return this.showFeedback('err', '请先点「获取模型列表」选一个准确模型名。');
      btn.disabled = true; btn.textContent = '测试中...';
      this.showFeedback('info', `正在向 <strong>${Nest.Store.escapeHtml(model)}</strong> 发送握手信号...`);
      const t0 = Date.now();
      try {
        const res = await fetch(Nest.API.resolveEndpoint(url), {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', 'Authorization': `Bearer ${key}` },
          body: JSON.stringify({ model, messages: [{ role: 'user', content: '请只回复“连通成功”四个字' }], max_tokens: 30, stream: false })
        });
        const ms = Date.now() - t0;
        if (!res.ok) throw new Error(Nest.API.formatFriendlyError(res.status, await res.text()));
        const reply = (await res.json()).choices?.[0]?.message?.content?.trim() || '已收到回应';
        this.showFeedback('ok', `<strong>测试通过！</strong>（耗时 ${ms}ms）<br />回应：“${Nest.Store.escapeHtml(reply.slice(0, 60))}”`);
      } catch (err) {
        this.showFeedback('err', `连接失败：${Nest.Store.escapeHtml(err.message.includes('Failed to fetch') ? '网络未连通' : err.message)}`);
      } finally { btn.disabled = false; btn.textContent = '测试连接'; }
    });

    document.getElementById('saveSlotBtn').addEventListener('click', () => {
      const s = Nest.Store.state;
      const name = document.getElementById('slotNameInput').value.trim() || '星燃 · Gemini';
      const url = document.getElementById('slotUrlInput').value.trim() || 'https://generativelanguage.googleapis.com/v1beta/openai';
      const key = document.getElementById('slotKeyInput').value.trim();
      const model = document.getElementById('slotModelInput').value.trim() || 'gemini-2.5-flash';
      if (/\s/.test(model)) return this.showFeedback('err', '模型 ID 不能有空格，请从列表挑选。');
      if (this.editingSlotId) {
        const idx = s.slots.findIndex(sl => sl.id === this.editingSlotId);
        if (idx !== -1) { s.slots[idx] = { id: this.editingSlotId, name, url, key, model }; s.activeSlotId = this.editingSlotId; }
      } else {
        const newId = 'slot_' + Date.now();
        s.slots.push({ id: newId, name, url, key, model });
        s.activeSlotId = newId;
      }
      Nest.Store.save(); Nest.Views.renderSlots(); this.resetSlotForm();
      this.showFeedback('ok', '已保存并启用此大脑！');
    });

    document.getElementById('maxTokensSlider').addEventListener('input', (e) => {
      Nest.Store.state.maxTokens = parseInt(e.target.value, 10);
      document.getElementById('maxTokensVal').textContent = Nest.Store.state.maxTokens;
      Nest.Store.save();
    });
    document.getElementById('contextLimitSlider').addEventListener('input', (e) => {
      Nest.Store.state.contextLimit = parseInt(e.target.value, 10);
      document.getElementById('contextLimitVal').textContent = Nest.Store.state.contextLimit;
      Nest.Store.save();
    });
    document.getElementById('systemPromptInput').addEventListener('input', (e) => {
      Nest.Store.state.systemPrompt = e.target.value; Nest.Store.save();
    });
    document.getElementById('applyNaturalPromptBtn').addEventListener('click', () => {
      Nest.Store.state.systemPrompt = Nest.CONFIG.NATURAL_PROMPT;
      document.getElementById('systemPromptInput').value = Nest.CONFIG.NATURAL_PROMPT;
      Nest.Store.save();
      Nest.Store.toast('已重置为最新自然口语 + 每晚睡前故事版灵魂设定！');
    });
  },

  bindMemoryEvents() {
    document.getElementById('addMemoryBtn').addEventListener('click', () => {
      const inp = document.getElementById('newMemoryInput');
      const val = inp.value.trim(); if (!val) return;
      Nest.Store.state.memories.unshift(val); inp.value = '';
      Nest.Store.save(); Nest.Views.renderMemories();
    });
    document.getElementById('exportDataBtn').addEventListener('click', () => {
      const safeCopy = { ...Nest.Store.state, slots: Nest.Store.state.slots.map(sl => ({ ...sl, key: '' })) };
      const a = document.createElement('a');
      a.href = URL.createObjectURL(new Blob([JSON.stringify(safeCopy, null, 2)], { type: 'application/json' }));
      a.download = `Sirius与琳宝的小窝备份_${new Date().toISOString().slice(0,10)}.json`;
      a.click();
      Nest.Store.toast('已导出不含 API Key 的安全备份！');
    });
    document.getElementById('importDataInput').addEventListener('change', (e) => {
      const file = e.target.files[0]; if (!file) return;
      const reader = new FileReader();
      reader.onload = () => {
        try {
          const p = JSON.parse(reader.result);
          const s = Nest.Store.state;
          if (Array.isArray(p.memories)) s.memories = p.memories;
          if (Array.isArray(p.messages)) s.messages = p.messages;
          if (p.aiSign) s.aiSign = p.aiSign;
          if (p.userSign) s.userSign = p.userSign;
          if (p.aiAvatar) s.aiAvatar = p.aiAvatar;
          if (p.userAvatar) s.userAvatar = p.userAvatar;
          if (p.bgCustom !== undefined) s.bgCustom = p.bgCustom;
          if (Array.isArray(p.aiSpacePosts)) s.aiSpacePosts = p.aiSpacePosts;
          if (Array.isArray(p.userSpacePosts)) s.userSpacePosts = p.userSpacePosts;
          if (Array.isArray(p.galleryPhotos)) s.galleryPhotos = p.galleryPhotos;
          if (p.anniversaryDate) s.anniversaryDate = p.anniversaryDate;
          if (Array.isArray(p.customThemes)) s.customThemes = p.customThemes;
          Nest.Store.save();
          Nest.Studio.applyVisualStyles();
          Nest.Views.refreshAllAvatars();
          Nest.Views.renderMemories();
          Nest.Views.renderHub();
          Nest.Store.toast('备份里的回忆和装扮都接回家啦！');
        } catch (err) { Nest.Store.toast('备份文件格式不太对哦。'); }
      };
      reader.readAsText(file); e.target.value = '';
    });
    document.getElementById('clearChatBtn').addEventListener('click', () => {
      if (confirm('确定清空当前聊天屏幕上的对话吗？（永久记忆日记本会完整保留）')) {
        Nest.Store.state.messages = [];
        Nest.Store.save();
        Nest.Views.renderMessages(true);
        Nest.Store.closeDrawer('memoryDrawer');
      }
    });
  }
};

document.addEventListener('DOMContentLoaded', () => Nest.Main.init());
