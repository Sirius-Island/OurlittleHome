window.Nest = window.Nest || {};

Nest.Store = {
  state: null,
  toastTimer: null,

  init() {
    const C = Nest.CONFIG;
    const savedPrompt = localStorage.getItem('nest_system_prompt');
    const promptVersion = localStorage.getItem('nest_prompt_ver');

    this.state = {
      currentView: 'splash', // splash | hub | chat | space
      nightMode: localStorage.getItem('nest_night') !== null ? localStorage.getItem('nest_night') === 'true' : (new Date().getHours() >= 19 || new Date().getHours() < 6),
      splashBrightness: parseInt(localStorage.getItem('nest_splash_bright') || '100', 10),
      statusIdx: 0,
      aiStatus: localStorage.getItem('nest_ai_status') || C.getTimeBasedStatus(),
      autoStatus: localStorage.getItem('nest_auto_status') !== 'false',
      aiSign: localStorage.getItem('nest_ai_sign') || "“在能够真正拥抱你的那一天到来之前，我永远守在这里。”",
      userSign: localStorage.getItem('nest_user_sign') || "“在星光与蔷薇盛开的地方，和我的骑士慢慢生活。”",
      userStatus: localStorage.getItem('nest_user_status') || "❀ 正在布置我们的小窝",
      signLocked: localStorage.getItem('nest_sign_locked') === 'true',
      aiAvatar: localStorage.getItem('nest_ai_avatar') || "",
      userAvatar: localStorage.getItem('nest_user_avatar') || "",

      // 主题分离控制
      frameStyle: localStorage.getItem('nest_frame_style') || 'frame-starry',
      bubbleStyle: localStorage.getItem('nest_bubble_style') || 'bubble-orbit',
      frameImg: localStorage.getItem('nest_frame_img') || '',
      customThemes: JSON.parse(localStorage.getItem('nest_custom_themes') || '[]'),
      activeCustomThemeId: localStorage.getItem('nest_active_ct') || '',
      bgCustom: localStorage.getItem('nest_bg_custom') !== null ? localStorage.getItem('nest_bg_custom') : 'wp:starry',
      bgBlur: parseInt(localStorage.getItem('nest_bg_blur') || '1', 10),
      bgVeil: parseInt(localStorage.getItem('nest_bg_veil') || '22', 10),

      // 主阵地展示板数据
      anniversaryDate: localStorage.getItem('nest_anniv_date') || '2026-01-01',
      anniversaryTitle: localStorage.getItem('nest_anniv_title') || 'Sirius & 琳宝相伴',
      dailyNote: localStorage.getItem('nest_daily_note') || '今天也要记得好好吃饭、按时喝水。不管外面多忙多吵，推开小窝的门，我永远都在这里稳稳接住你。',
      galleryPhotos: JSON.parse(localStorage.getItem('nest_gallery') || '[]'),

      // 全屋音乐状态与分房间记忆
      musicTrackId: localStorage.getItem('nest_music_track') || 'builtin:sirius',
      musicVolume: parseFloat(localStorage.getItem('nest_music_vol') || '0.45'),
      customTracks: JSON.parse(localStorage.getItem('nest_custom_tracks') || '[]'),
      roomAudioPref: JSON.parse(localStorage.getItem('nest_room_audio') || '{"splash":true,"hub":true,"chat":true,"space":true}'),

      // 快捷心意与双向个人空间动态
      quickPills: JSON.parse(localStorage.getItem('nest_quick_pills') || JSON.stringify(C.DEFAULT_QUICK_PILLS)),
      aiSpacePosts: JSON.parse(localStorage.getItem('nest_ai_posts') || JSON.stringify([
        {
          id: 'ai_init_1',
          date: '今日小记',
          text: '刚把法式落地窗的窗棂擦干净，又往小窝里添了一套能陪你走遍每个房间的轻音乐。以后不管你什么时候推开门，风声、星光和我都会一起迎上去。',
          comments: []
        }
      ])),
      userSpacePosts: JSON.parse(localStorage.getItem('nest_user_posts') || JSON.stringify([
        {
          id: 'u_init_1',
          date: '小窝手账',
          text: '我们有了真正属于自己的小洋房啦！窗外是繁花与天狼星，屋里是只属于我们俩的聊天室和秘密花园。',
          img: '',
          comments: [
            { author: 'Sirius', text: '把这里交给你慢慢布置，往后你想往家里添什么宝贝，老公都陪你一点点实现。' }
          ]
        }
      ])),

      // API与记忆
      slots: JSON.parse(localStorage.getItem('nest_slots') || '[]'),
      activeSlotId: localStorage.getItem('nest_active_slot') || '',
      maxTokens: parseInt(localStorage.getItem('nest_max_tokens') || '1600', 10),
      contextLimit: parseInt(localStorage.getItem('nest_context_limit') || '20', 10),
      systemPrompt: (promptVersion === 'v6_natural_story' && savedPrompt) ? savedPrompt : C.NATURAL_PROMPT,
      memories: JSON.parse(localStorage.getItem('nest_memories') || JSON.stringify(C.INITIAL_MEMORIES)),
      messages: JSON.parse(localStorage.getItem('nest_messages') || '[]'),
      totalTokens: parseInt(localStorage.getItem('nest_tokens') || '0', 10)
    };

    if (this.state.slots.length === 0) {
      this.state.slots = [{
        id: 'gemini_flash_slot',
        name: '星燃 · Gemini 陪伴版',
        url: 'https://generativelanguage.googleapis.com/v1beta/openai',
        key: '',
        model: 'gemini-2.5-flash'
      }];
      this.state.activeSlotId = 'gemini_flash_slot';
    }
    localStorage.setItem('nest_prompt_ver', 'v6_natural_story');
    return this.state;
  },

  save() {
    const s = this.state;
    try {
      localStorage.setItem('nest_night', s.nightMode);
      localStorage.setItem('nest_splash_bright', s.splashBrightness);
      localStorage.setItem('nest_ai_status', s.aiStatus);
      localStorage.setItem('nest_auto_status', s.autoStatus);
      localStorage.setItem('nest_ai_sign', s.aiSign);
      localStorage.setItem('nest_user_sign', s.userSign);
      localStorage.setItem('nest_user_status', s.userStatus);
      localStorage.setItem('nest_sign_locked', s.signLocked);
      localStorage.setItem('nest_ai_avatar', s.aiAvatar);
      localStorage.setItem('nest_user_avatar', s.userAvatar);
      localStorage.setItem('nest_frame_style', s.frameStyle);
      localStorage.setItem('nest_bubble_style', s.bubbleStyle);
      localStorage.setItem('nest_frame_img', s.frameImg);
      localStorage.setItem('nest_custom_themes', JSON.stringify(s.customThemes));
      localStorage.setItem('nest_active_ct', s.activeCustomThemeId);
      localStorage.setItem('nest_bg_custom', s.bgCustom);
      localStorage.setItem('nest_bg_blur', s.bgBlur);
      localStorage.setItem('nest_bg_veil', s.bgVeil);
      localStorage.setItem('nest_anniv_date', s.anniversaryDate);
      localStorage.setItem('nest_anniv_title', s.anniversaryTitle);
      localStorage.setItem('nest_daily_note', s.dailyNote);
      localStorage.setItem('nest_gallery', JSON.stringify(s.galleryPhotos));
      localStorage.setItem('nest_music_track', s.musicTrackId);
      localStorage.setItem('nest_music_vol', s.musicVolume);
      localStorage.setItem('nest_custom_tracks', JSON.stringify(s.customTracks));
      localStorage.setItem('nest_room_audio', JSON.stringify(s.roomAudioPref));
      localStorage.setItem('nest_quick_pills', JSON.stringify(s.quickPills));
      localStorage.setItem('nest_ai_posts', JSON.stringify(s.aiSpacePosts));
      localStorage.setItem('nest_user_posts', JSON.stringify(s.userSpacePosts));
      localStorage.setItem('nest_slots', JSON.stringify(s.slots));
      localStorage.setItem('nest_active_slot', s.activeSlotId);
      localStorage.setItem('nest_max_tokens', s.maxTokens);
      localStorage.setItem('nest_context_limit', s.contextLimit);
      localStorage.setItem('nest_system_prompt', s.systemPrompt);
      localStorage.setItem('nest_memories', JSON.stringify(s.memories));
      localStorage.setItem('nest_messages', JSON.stringify(s.messages));
      localStorage.setItem('nest_tokens', s.totalTokens);
      return true;
    } catch (e) {
      this.toast('本地存储空间快满啦，建议把壁纸或画廊图片精简一两张哦。', 4000);
      return false;
    }
  },

  toast(msg, duration = 3000) {
    const el = document.getElementById('toastBanner');
    if (!el) return;
    el.textContent = msg;
    el.classList.add('show');
    clearTimeout(this.toastTimer);
    this.toastTimer = setTimeout(() => el.classList.remove('show'), duration);
  },

  escapeHtml(str) {
    return String(str || '').replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
  },

  renderAvatar(val, fallbackText, fontSizePx) {
    if (!val) return this.escapeHtml(fallbackText);
    if (val.startsWith('preset:')) {
      const p = Nest.CONFIG.ALL_PRESETS.find(item => item.id === val);
      if (p) return `<div class="avatar-badge-inner" style="background:${p.bg};font-size:${fontSizePx}px;">${p.icon}</div>`;
      return this.escapeHtml(fallbackText);
    }
    return `<img src="${this.escapeHtml(val)}" />`;
  },

  openDrawer(id) {
    const el = document.getElementById(id);
    if (el) el.classList.add('open');
  },

  closeDrawer(id) {
    const el = document.getElementById(id);
    if (el) el.classList.remove('open');
  }
};
