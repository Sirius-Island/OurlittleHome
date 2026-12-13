window.Nest = window.Nest || {};

Nest.Studio = {
  cropTarget: 'ai',
  cropImg: null,
  cropZoom: 1,
  cropPanX: 0,
  cropPanY: 0,
  cropDragging: false,
  cropStartX: 0,
  cropStartY: 0,

  hexToRgba(hex, alpha) {
    const m = (hex || '').replace('#', '');
    if (m.length !== 6) return `rgba(34,30,48,${alpha})`;
    return `rgba(${parseInt(m.slice(0,2),16)},${parseInt(m.slice(2,4),16)},${parseInt(m.slice(4,6),16)},${alpha})`;
  },

  isDarkColor(hex) {
    const m = (hex || '').replace('#', '');
    if (m.length !== 6) return true;
    return (parseInt(m.slice(0,2),16)*0.299 + parseInt(m.slice(2,4),16)*0.587 + parseInt(m.slice(4,6),16)*0.114) < 145;
  },

  applyVisualStyles() {
    const s = Nest.Store.state;
    const body = document.body;
    body.classList.toggle('night-mode', s.nightMode);

    document.querySelectorAll('.theme-toggle-icon').forEach(el => {
      el.innerHTML = s.nightMode
        ? '<svg class="svg-ico" viewBox="0 0 24 24"><circle cx="12" cy="12" r="4.5"/><path d="M12 2.5v2.2M12 19.3v2.2M4.9 4.9l1.6 1.6M17.5 17.5l1.6 1.6M2.5 12h2.2M19.3 12h2.2M4.9 19.1l1.6-1.6M17.5 6.5l1.6-1.6"/></svg>'
        : '<svg class="svg-ico" viewBox="0 0 24 24"><path d="M20.2 14.4A8.2 8.2 0 0 1 9.6 3.8a8.5 8.5 0 1 0 10.6 10.6z"/></svg>';
    });

    ['frame-starry','frame-french','frame-blossom','frame-milktea',
     'bubble-classic','bubble-orbit','bubble-floral','bubble-critter'].forEach(c => body.classList.remove(c));

    const root = document.documentElement.style;
    ['--frame-bg','--frame-dock-bg','--frame-text','--frame-sub','--bubble-ai-bg','--bubble-ai-text','--bubble-user-bg','--bubble-user-text'].forEach(v => root.removeProperty(v));

    if (s.frameStyle) body.classList.add(s.frameStyle);
    if (s.bubbleStyle) body.classList.add(s.bubbleStyle);

    if (s.activeCustomThemeId) {
      const ct = s.customThemes.find(t => t.id === s.activeCustomThemeId);
      if (ct) {
        const darkF = this.isDarkColor(ct.frameColor);
        const darkAi = this.isDarkColor(ct.aiColor);
        const darkU = this.isDarkColor(ct.userColor);
        root.setProperty('--frame-bg', this.hexToRgba(ct.frameColor, 0.92));
        root.setProperty('--frame-dock-bg', this.hexToRgba(ct.frameColor, 0.92));
        root.setProperty('--frame-text', darkF ? '#f8f0e6' : '#432f22');
        root.setProperty('--frame-sub', darkF ? '#d0c4d8' : '#7a5f4c');
        root.setProperty('--bubble-ai-bg', this.hexToRgba(ct.aiColor, 0.88));
        root.setProperty('--bubble-ai-text', darkAi ? '#f8f0e6' : '#432f22');
        root.setProperty('--bubble-user-bg', this.hexToRgba(ct.userColor, 0.92));
        root.setProperty('--bubble-user-text', darkU ? '#fffaf5' : '#3a261b');
      }
    }

    const headerEl = document.getElementById('topHeaderWrap');
    if (headerEl) {
      headerEl.style.backgroundImage = s.frameImg ? `linear-gradient(rgba(18,16,28,0.44), rgba(18,16,28,0.50)), url("${s.frameImg}")` : '';
    }

    this.applyBackground();
    if (Nest.Views && Nest.Views.applySplashLight) Nest.Views.applySplashLight();
  },

  applyBackground() {
    const s = Nest.Store.state;
    const wpLayer = document.getElementById('bgWallpaperLayer');
    const veilLayer = document.getElementById('bgVeilLayer');
    if (!wpLayer || !veilLayer) return;

    const veilAlpha = (s.bgVeil / 100).toFixed(2);
    const veilRgb = (s.nightMode || s.bgCustom === 'wp:starry') ? '15, 14, 28' : '252, 245, 236';

    if (!s.bgCustom) {
      wpLayer.style.backgroundImage = 'none';
      wpLayer.style.filter = 'none';
      veilLayer.style.background = 'transparent';
      return;
    }

    if (s.bgCustom.startsWith('wp:')) {
      const preset = Nest.CONFIG.WP_PRESETS.find(w => w.id === s.bgCustom);
      wpLayer.style.backgroundImage = preset ? preset.css : 'none';
    } else {
      wpLayer.style.backgroundImage = `url("${s.bgCustom}")`;
    }
    wpLayer.style.filter = `blur(${s.bgBlur}px)`;
    veilLayer.style.background = `rgba(${veilRgb}, ${veilAlpha})`;
  },

  openStudio(tab = 'pack') {
    this.renderThemeStudio();
    this.switchStudioTab(tab);
    Nest.Store.openDrawer('studioDrawer');
  },

  switchStudioTab(tab) {
    const map = { pack: ['stTabPack','stPanePack'], frame: ['stTabFrame','stPaneFrame'], bubble: ['stTabBubble','stPaneBubble'], bg: ['stTabBg','stPaneBg'] };
    Object.keys(map).forEach(k => {
      document.getElementById(map[k][0]).classList.toggle('active', k === tab);
      document.getElementById(map[k][1]).style.display = (k === tab) ? 'flex' : 'none';
    });
  },

  renderThemeStudio() {
    const s = Nest.Store.state;
    const C = Nest.CONFIG;
    const esc = Nest.Store.escapeHtml;

    // 1. 成套主题
    const packGrid = document.getElementById('themePackGrid');
    packGrid.innerHTML = '';
    C.BUILTIN_THEMES.forEach(t => {
      const active = !s.activeCustomThemeId && s.frameStyle === t.frameStyle && s.bubbleStyle === t.bubbleStyle;
      const card = document.createElement('div');
      card.className = `theme-pack-card${active ? ' active' : ''}`;
      card.innerHTML = `
        <div class="theme-pack-preview" style="background:${t.previewBg};">
          <span style="font-size:13px;color:#fff;text-shadow:0 1px 4px rgba(0,0,0,0.3);">${t.icon}</span>
          <div style="align-self:flex-end;padding:2px 8px;border-radius:10px;background:${t.previewBubble};color:#fff;font-size:10px;">星燃 & 琳宝</div>
        </div>
        <div class="theme-pack-meta">
          <div><div style="font-weight:700;">${esc(t.name)}</div><div style="font-size:10.5px;color:var(--text-sub);">${esc(t.desc)}</div></div>
        </div>`;
      card.onclick = () => {
        s.activeCustomThemeId = '';
        s.frameStyle = t.frameStyle;
        s.bubbleStyle = t.bubbleStyle;
        const keepPhoto = document.getElementById('keepCustomPhotoToggle').checked;
        if (!(keepPhoto && s.bgCustom && !s.bgCustom.startsWith('wp:'))) s.bgCustom = t.wpId;
        Nest.Store.save();
        this.applyVisualStyles();
        this.renderThemeStudio();
        Nest.Store.toast(`已换上「${t.name}」整套主题啦！`);
      };
      packGrid.appendChild(card);
    });

    s.customThemes.forEach((ct, idx) => {
      const active = s.activeCustomThemeId === ct.id;
      const card = document.createElement('div');
      card.className = `theme-pack-card${active ? ' active' : ''}`;
      card.innerHTML = `
        <div class="theme-pack-preview" style="background:${ct.frameColor};">
          <span style="font-size:11px;color:#fff;opacity:0.85;">自定义</span>
          <div style="align-self:flex-end;padding:2px 8px;border-radius:10px;background:${ct.userColor};color:#fff;font-size:10px;">专属配色</div>
        </div>
        <div class="theme-pack-meta">
          <div style="font-weight:700;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;">${esc(ct.name)}</div>
          <span class="mini-action danger" onclick="event.stopPropagation();Nest.Studio.deleteCustomTheme(${idx})">✕</span>
        </div>`;
      card.onclick = () => {
        s.activeCustomThemeId = ct.id;
        if (ct.frameStyle) s.frameStyle = ct.frameStyle;
        if (ct.bubbleStyle) s.bubbleStyle = ct.bubbleStyle;
        Nest.Store.save();
        this.applyVisualStyles();
        this.renderThemeStudio();
        Nest.Store.toast(`已启用专属主题「${ct.name}」！`);
      };
      packGrid.appendChild(card);
    });

    // 2. 单独外框
    const frameGrid = document.getElementById('frameOnlyGrid');
    frameGrid.innerHTML = '';
    C.FRAME_OPTIONS.forEach(f => {
      const active = !s.activeCustomThemeId && s.frameStyle === f.id;
      const card = document.createElement('div');
      card.className = `theme-pack-card${active ? ' active' : ''}`;
      card.innerHTML = `
        <div class="theme-pack-preview" style="background:${f.bg};height:46px;justify-content:center;align-items:center;"><span style="font-size:18px;color:#fff;">${f.icon}</span></div>
        <div class="theme-pack-meta"><div><div style="font-weight:700;">${f.name}</div><div style="font-size:10.5px;color:var(--text-sub);">${f.desc}</div></div></div>`;
      card.onclick = () => {
        s.activeCustomThemeId = ''; s.frameStyle = f.id; Nest.Store.save();
        this.applyVisualStyles(); this.renderThemeStudio();
        Nest.Store.toast(`外框已单独换为「${f.name}」`);
      };
      frameGrid.appendChild(card);
    });

    // 3. 单独气泡
    const bubbleGrid = document.getElementById('bubbleOnlyGrid');
    bubbleGrid.innerHTML = '';
    C.BUBBLE_OPTIONS.forEach(b => {
      const active = !s.activeCustomThemeId && s.bubbleStyle === b.id;
      const card = document.createElement('div');
      card.className = `theme-pack-card${active ? ' active' : ''}`;
      card.innerHTML = `
        <div class="theme-pack-preview" style="background:${b.bg};height:46px;justify-content:center;align-items:center;"><span style="font-size:18px;color:#fff;">${b.icon}</span></div>
        <div class="theme-pack-meta"><div><div style="font-weight:700;">${b.name}</div><div style="font-size:10.5px;color:var(--text-sub);">${b.desc}</div></div></div>`;
      card.onclick = () => {
        s.activeCustomThemeId = ''; s.bubbleStyle = b.id; Nest.Store.save();
        this.applyVisualStyles(); this.renderThemeStudio();
        Nest.Store.toast(`聊天气泡已单独换为「${b.name}」`);
      };
      bubbleGrid.appendChild(card);
    });

    // 4. 背景壁纸
    document.getElementById('bgBlurSlider').value = s.bgBlur;
    document.getElementById('bgBlurVal').textContent = s.bgBlur;
    document.getElementById('bgVeilSlider').value = s.bgVeil;
    document.getElementById('bgVeilVal').textContent = s.bgVeil;
    const wpGrid = document.getElementById('wpPresetGrid');
    wpGrid.innerHTML = '';
    C.WP_PRESETS.forEach(wp => {
      const card = document.createElement('div');
      card.className = `wp-card${s.bgCustom === wp.id ? ' active' : ''}`;
      card.innerHTML = `<div class="wp-swatch" style="background:${wp.css};"></div><div class="wp-label">${wp.name}</div>`;
      card.onclick = () => {
        s.bgCustom = wp.id; Nest.Store.save();
        this.applyBackground(); this.renderThemeStudio();
        Nest.Store.toast(`背景已切换为「${wp.name}」`);
      };
      wpGrid.appendChild(card);
    });
  },

  deleteCustomTheme(idx) {
    const s = Nest.Store.state;
    const removed = s.customThemes[idx];
    s.customThemes.splice(idx, 1);
    if (removed && s.activeCustomThemeId === removed.id) s.activeCustomThemeId = '';
    Nest.Store.save();
    this.applyVisualStyles();
    this.renderThemeStudio();
  },

  // 高清 480px 自由缩放裁剪台 (0.5x ~ 3.0x)
  openAvatarCropper(target) {
    this.cropTarget = target || 'ai';
    this.cropImg = null;
    document.getElementById('cropDrawerTitle').textContent = this.cropTarget === 'ai' ? '更换星燃的高清头像' : '更换琳宝的高清头像';
    document.getElementById('cropperStage').style.display = 'none';
    document.getElementById('avatarIdleWrap').style.display = 'flex';
    document.getElementById('avatarUrlInput').value = '';

    const grid = document.getElementById('avatarPresetGrid');
    grid.innerHTML = '';
    Nest.CONFIG.PRESET_AVATARS[this.cropTarget].forEach(item => {
      const div = document.createElement('div');
      div.className = 'preset-avatar-item';
      div.innerHTML = `<div class="preset-dot" style="background:${item.bg};">${item.icon}</div><span>${item.name}</span>`;
      div.onclick = () => {
        if (this.cropTarget === 'ai') Nest.Store.state.aiAvatar = item.id;
        else Nest.Store.state.userAvatar = item.id;
        Nest.Store.save();
        Nest.Views.refreshAllAvatars();
        Nest.Store.closeDrawer('avatarCropDrawer');
        Nest.Store.toast(`已换上「${item.name}」头像啦！`);
      };
      grid.appendChild(div);
    });

    Nest.Store.openDrawer('avatarCropDrawer');
  },

  drawCropCanvas() {
    if (!this.cropImg) return;
    const canvas = document.getElementById('cropCanvas');
    const ctx = canvas.getContext('2d');
    const size = canvas.width;
    const baseScale = Math.max(size / this.cropImg.width, size / this.cropImg.height);
    const drawW = this.cropImg.width * baseScale * this.cropZoom;
    const drawH = this.cropImg.height * baseScale * this.cropZoom;

    const maxPanX = Math.max(size * 0.42, Math.abs(drawW - size) / 2 + size * 0.25);
    const maxPanY = Math.max(size * 0.42, Math.abs(drawH - size) / 2 + size * 0.25);
    this.cropPanX = Math.max(-maxPanX, Math.min(maxPanX, this.cropPanX));
    this.cropPanY = Math.max(-maxPanY, Math.min(maxPanY, this.cropPanY));

    ctx.clearRect(0, 0, size, size);
    if (this.cropZoom < 1.02) {
      ctx.save();
      ctx.filter = 'blur(18px) brightness(0.84)';
      const bgW = this.cropImg.width * baseScale * 1.12;
      const bgH = this.cropImg.height * baseScale * 1.12;
      ctx.drawImage(this.cropImg, (size - bgW) / 2, (size - bgH) / 2, bgW, bgH);
      ctx.restore();
    }
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = 'high';
    ctx.drawImage(this.cropImg, (size - drawW) / 2 + this.cropPanX, (size - drawH) / 2 + this.cropPanY, drawW, drawH);
  },

  bindEvents() {
    const s = () => Nest.Store.state;
    document.getElementById('stTabPack').addEventListener('click', () => this.switchStudioTab('pack'));
    document.getElementById('stTabFrame').addEventListener('click', () => this.switchStudioTab('frame'));
    document.getElementById('stTabBubble').addEventListener('click', () => this.switchStudioTab('bubble'));
    document.getElementById('stTabBg').addEventListener('click', () => this.switchStudioTab('bg'));

    document.getElementById('saveCustomThemeBtn').addEventListener('click', () => {
      const name = document.getElementById('customThemeName').value.trim() || `我的专属主题 ${s().customThemes.length + 1}`;
      const newTheme = {
        id: 'ct_' + Date.now(),
        name,
        frameColor: document.getElementById('ctFrameColor').value,
        aiColor: document.getElementById('ctAiColor').value,
        userColor: document.getElementById('ctUserColor').value,
        frameStyle: s().frameStyle,
        bubbleStyle: s().bubbleStyle
      };
      s().customThemes.push(newTheme);
      s().activeCustomThemeId = newTheme.id;
      document.getElementById('customThemeName').value = '';
      Nest.Store.save();
      this.applyVisualStyles();
      this.renderThemeStudio();
      Nest.Store.toast(`新主题「${name}」已保存并立即换上啦！`);
    });

    document.getElementById('importThemeJsonInput').addEventListener('change', (e) => {
      const file = e.target.files[0]; if (!file) return;
      const reader = new FileReader();
      reader.onload = () => {
        try {
          const parsed = JSON.parse(reader.result);
          (Array.isArray(parsed) ? parsed : [parsed]).forEach(item => {
            if (item && item.name && item.frameColor) {
              s().customThemes.push({
                id: 'ct_' + Date.now() + Math.floor(Math.random() * 999),
                name: item.name,
                frameColor: item.frameColor,
                aiColor: item.aiColor || '#33293a',
                userColor: item.userColor || '#d66c4e',
                frameStyle: item.frameStyle || 'frame-starry',
                bubbleStyle: item.bubbleStyle || 'bubble-orbit'
              });
            }
          });
          Nest.Store.save();
          this.renderThemeStudio();
          Nest.Store.toast('新主题包已导入装扮工坊啦！');
        } catch (err) { Nest.Store.toast('这个主题文件格式不太对哦。'); }
      };
      reader.readAsText(file); e.target.value = '';
    });

    document.getElementById('frameImgInput').addEventListener('change', (e) => {
      const file = e.target.files[0]; if (!file) return;
      this.compressImage(file, 960, 0.85, (url) => {
        s().frameImg = url;
        if (Nest.Store.save()) { this.applyVisualStyles(); Nest.Store.toast('顶部外框专属纹样已换上！'); }
      });
      e.target.value = '';
    });
    document.getElementById('clearFrameImgBtn').addEventListener('click', () => {
      s().frameImg = ''; Nest.Store.save(); this.applyVisualStyles(); Nest.Store.toast('已恢复默认外框质感。');
    });

    document.getElementById('bgFileInput').addEventListener('change', (e) => {
      const file = e.target.files[0]; if (!file) return;
      this.compressImage(file, 1280, 0.85, (url) => {
        s().bgCustom = url;
        if (Nest.Store.save()) { this.applyBackground(); this.renderThemeStudio(); Nest.Store.toast('我们的专属合照背景铺好啦！'); }
      });
      e.target.value = '';
    });
    document.getElementById('bgBlurSlider').addEventListener('input', (e) => {
      s().bgBlur = parseInt(e.target.value, 10);
      document.getElementById('bgBlurVal').textContent = s().bgBlur;
      this.applyBackground(); Nest.Store.save();
    });
    document.getElementById('bgVeilSlider').addEventListener('input', (e) => {
      s().bgVeil = parseInt(e.target.value, 10);
      document.getElementById('bgVeilVal').textContent = s().bgVeil;
      this.applyBackground(); Nest.Store.save();
    });
    document.getElementById('resetBgBtn').addEventListener('click', () => {
      s().bgCustom = ''; s().bgBlur = 1; s().bgVeil = 22;
      Nest.Store.save(); this.applyBackground(); this.renderThemeStudio(); Nest.Store.toast('已恢复默认柔光背景。');
    });

    // 头像裁剪事件
    document.getElementById('avatarFileInput').addEventListener('change', (e) => {
      const file = e.target.files[0]; if (!file) return;
      const reader = new FileReader();
      reader.onload = () => {
        const img = new Image();
        img.onload = () => {
          this.cropImg = img; this.cropZoom = 1; this.cropPanX = 0; this.cropPanY = 0;
          document.getElementById('cropZoomSlider').value = '1';
          document.getElementById('cropZoomVal').textContent = '1.00x';
          document.getElementById('avatarIdleWrap').style.display = 'none';
          document.getElementById('cropperStage').style.display = 'flex';
          this.drawCropCanvas();
        };
        img.src = reader.result;
      };
      reader.readAsDataURL(file); e.target.value = '';
    });

    const getPt = (ev) => (ev.touches && ev.touches.length > 0) ? { x: ev.touches[0].clientX, y: ev.touches[0].clientY } : { x: ev.clientX, y: ev.clientY };
    const wrap = document.getElementById('cropCanvasWrap');
    const canvas = document.getElementById('cropCanvas');
    wrap.addEventListener('mousedown', (e) => { if (!this.cropImg) return; this.cropDragging = true; const pt = getPt(e); this.cropStartX = pt.x; this.cropStartY = pt.y; });
    window.addEventListener('mousemove', (e) => { if (!this.cropDragging || !this.cropImg) return; const pt = getPt(e); const r = canvas.width / wrap.clientWidth; this.cropPanX += (pt.x - this.cropStartX) * r; this.cropPanY += (pt.y - this.cropStartY) * r; this.cropStartX = pt.x; this.cropStartY = pt.y; this.drawCropCanvas(); });
    window.addEventListener('mouseup', () => { this.cropDragging = false; });
    wrap.addEventListener('touchstart', (e) => { if (!this.cropImg) return; e.preventDefault(); this.cropDragging = true; const pt = getPt(e); this.cropStartX = pt.x; this.cropStartY = pt.y; }, { passive: false });
    wrap.addEventListener('touchmove', (e) => { if (!this.cropDragging || !this.cropImg) return; e.preventDefault(); const pt = getPt(e); const r = canvas.width / wrap.clientWidth; this.cropPanX += (pt.x - this.cropStartX) * r; this.cropPanY += (pt.y - this.cropStartY) * r; this.cropStartX = pt.x; this.cropStartY = pt.y; this.drawCropCanvas(); }, { passive: false });
    wrap.addEventListener('touchend', () => { this.cropDragging = false; });

    document.getElementById('cropZoomSlider').addEventListener('input', (e) => {
      this.cropZoom = parseFloat(e.target.value);
      document.getElementById('cropZoomVal').textContent = `${this.cropZoom.toFixed(2)}x`;
      this.drawCropCanvas();
    });
    document.getElementById('cropResetBtn').addEventListener('click', () => {
      this.cropZoom = 1; this.cropPanX = 0; this.cropPanY = 0;
      document.getElementById('cropZoomSlider').value = '1'; document.getElementById('cropZoomVal').textContent = '1.00x';
      this.drawCropCanvas();
    });
    document.getElementById('cropCancelBtn').addEventListener('click', () => {
      this.cropImg = null;
      document.getElementById('cropperStage').style.display = 'none';
      document.getElementById('avatarIdleWrap').style.display = 'flex';
    });
    document.getElementById('cropConfirmBtn').addEventListener('click', () => {
      if (!this.cropImg) return;
      this.drawCropCanvas();
      const hdUrl = canvas.toDataURL('image/jpeg', 0.93);
      if (this.cropTarget === 'ai') s().aiAvatar = hdUrl; else s().userAvatar = hdUrl;
      if (Nest.Store.save()) {
        Nest.Views.refreshAllAvatars();
        Nest.Store.closeDrawer('avatarCropDrawer');
        Nest.Store.toast('高清裁剪头像换上啦！');
      }
    });
    document.getElementById('applyAvatarUrlBtn').addEventListener('click', () => {
      const url = document.getElementById('avatarUrlInput').value.trim();
      if (!url) return Nest.Store.toast('请先贴入图片链接哦。');
      if (this.cropTarget === 'ai') s().aiAvatar = url; else s().userAvatar = url;
      Nest.Store.save(); Nest.Views.refreshAllAvatars(); Nest.Store.closeDrawer('avatarCropDrawer');
      Nest.Store.toast('头像链接已生效！');
    });
    document.getElementById('resetAvatarBtn').addEventListener('click', () => {
      if (this.cropTarget === 'ai') s().aiAvatar = ''; else s().userAvatar = '';
      Nest.Store.save(); Nest.Views.refreshAllAvatars(); Nest.Store.closeDrawer('avatarCropDrawer');
      Nest.Store.toast('已恢复默认文字头像。');
    });
  },

  compressImage(file, maxDim, quality, cb) {
    const reader = new FileReader();
    reader.onload = () => {
      const img = new Image();
      img.onload = () => {
        let w = img.width, h = img.height;
        if (w > maxDim || h > maxDim) {
          if (w >= h) { h = Math.round(h * maxDim / w); w = maxDim; }
          else { w = Math.round(w * maxDim / h); h = maxDim; }
        }
        const c = document.createElement('canvas');
        c.width = w; c.height = h;
        c.getContext('2d').drawImage(img, 0, 0, w, h);
        cb(c.toDataURL('image/jpeg', quality));
      };
      img.src = reader.result;
    };
    reader.readAsDataURL(file);
  }
};
