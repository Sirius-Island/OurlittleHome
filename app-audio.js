window.Nest = window.Nest || {};

Nest.Audio = {
  isPlaying: false,
  audioEl: null,
  audioCtx: null,
  masterGain: null,
  synthTimer: null,
  synthStep: 0,
  ducked: false,
  fadeTimer: null,

  BUILTIN_TRACKS: [
    { id: 'builtin:sirius', name: '星海八音盒 · Sirius Lullaby', desc: '内置柔光星空八音盒（无需联网直接可听）' },
    { id: 'builtin:window', name: '午后花窗 · Rose Breeze', desc: '内置法式午后暖风钢琴韵律' }
  ],

  init() {
    this.audioEl = new Audio();
    this.audioEl.loop = true;
    this.audioEl.crossOrigin = 'anonymous';
    this.audioEl.volume = 0;
  },

  getAllTracks() {
    const custom = (Nest.Store.state.customTracks || []).map(t => ({ ...t, isCustom: true }));
    return [...this.BUILTIN_TRACKS, ...custom];
  },

  ensureContext() {
    if (!this.audioCtx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (AC) {
        this.audioCtx = new AC();
        this.masterGain = this.audioCtx.createGain();
        this.masterGain.gain.value = 0.001;
        this.masterGain.connect(this.audioCtx.destination);
      }
    }
    if (this.audioCtx && this.audioCtx.state === 'suspended') {
      this.audioCtx.resume().catch(() => {});
    }
  },

  playSynthNote(freq, duration, type = 'sine', vol = 0.16) {
    if (!this.audioCtx || !this.masterGain) return;
    const now = this.audioCtx.currentTime;
    const osc = this.audioCtx.createOscillator();
    const g = this.audioCtx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);
    g.gain.setValueAtTime(0.0001, now);
    g.gain.linearRampToValueAtTime(vol, now + 0.06);
    g.gain.exponentialRampToValueAtTime(0.0001, now + duration);
    osc.connect(g);
    g.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + duration + 0.05);
  },

  startSynthLoop(trackId) {
    this.stopSynthLoop();
    this.ensureContext();
    if (!this.audioCtx) return;

    // 温柔慢板和弦与八音盒旋律（C大调/A小调梦境感）
    const melodies = {
      'builtin:sirius': [523.25, 659.25, 783.99, 987.77, 880.00, 783.99, 659.25, 587.33, 440.00, 523.25, 659.25, 783.99, 698.46, 659.25, 587.33, 523.25],
      'builtin:window': [392.00, 493.88, 587.33, 659.25, 783.99, 659.25, 587.33, 493.88, 349.23, 440.00, 523.25, 659.25, 587.33, 523.25, 493.88, 440.00]
    };
    const seq = melodies[trackId] || melodies['builtin:sirius'];
    const tempo = trackId === 'builtin:window' ? 920 : 1080;

    const tick = () => {
      if (!this.isPlaying) return;
      const note = seq[this.synthStep % seq.length];
      this.playSynthNote(note, 2.6, 'sine', 0.14);
      if (this.synthStep % 4 === 0) {
        this.playSynthNote(note / 2, 3.8, 'triangle', 0.06);
      }
      this.synthStep++;
    };
    tick();
    this.synthTimer = setInterval(tick, tempo);
    this.fadeTo(this.getTargetVol(), 650);
  },

  stopSynthLoop() {
    if (this.synthTimer) {
      clearInterval(this.synthTimer);
      this.synthTimer = null;
    }
  },

  getTargetVol() {
    const base = Nest.Store.state.musicVolume || 0.45;
    return this.ducked ? Math.min(0.08, base * 0.2) : base;
  },

  fadeTo(targetVol, durationMs = 550, onDone = null) {
    clearInterval(this.fadeTimer);
    const trackId = Nest.Store.state.musicTrackId;
    if (trackId.startsWith('builtin:')) {
      if (this.audioCtx && this.masterGain) {
        const now = this.audioCtx.currentTime;
        this.masterGain.gain.cancelScheduledValues(now);
        this.masterGain.gain.setValueAtTime(Math.max(0.0001, this.masterGain.gain.value), now);
        this.masterGain.gain.linearRampToValueAtTime(Math.max(0.0001, targetVol), now + durationMs / 1000);
      }
      if (onDone) setTimeout(onDone, durationMs);
      return;
    }

    const steps = 16;
    const stepMs = Math.max(20, Math.round(durationMs / steps));
    const startVol = this.audioEl.volume;
    let cur = 0;
    this.fadeTimer = setInterval(() => {
      cur++;
      const next = startVol + (targetVol - startVol) * (cur / steps);
      this.audioEl.volume = Math.max(0, Math.min(1, next));
      if (cur >= steps) {
        clearInterval(this.fadeTimer);
        if (onDone) onDone();
      }
    }, stepMs);
  },

  play() {
    const trackId = Nest.Store.state.musicTrackId;
    this.isPlaying = true;

    if (trackId.startsWith('builtin:')) {
      this.audioEl.pause();
      this.startSynthLoop(trackId);
    } else {
      this.stopSynthLoop();
      const track = this.getAllTracks().find(t => t.id === trackId);
      if (!track || !track.src) {
        Nest.Store.state.musicTrackId = 'builtin:sirius';
        this.startSynthLoop('builtin:sirius');
      } else {
        if (this.audioEl.src !== track.src) {
          this.audioEl.src = track.src;
        }
        this.audioEl.play().then(() => {
          this.fadeTo(this.getTargetVol(), 600);
        }).catch(() => {
          this.isPlaying = false;
          Nest.Store.toast('请再轻点一下音符即可唤醒播放，或检查音频链接是否可访问哦。');
          this.syncButtons();
        });
      }
    }
    this.syncButtons();
  },

  pause(smooth = true) {
    if (!this.isPlaying) { this.syncButtons(); return; }
    this.isPlaying = false;
    if (smooth) {
      this.fadeTo(0.0001, 450, () => {
        if (!this.isPlaying) {
          this.stopSynthLoop();
          this.audioEl.pause();
        }
      });
    } else {
      this.stopSynthLoop();
      this.audioEl.pause();
    }
    this.syncButtons();
  },

  // 当前界面单独切换开关，并记住该界面的偏好
  toggleForCurrentRoom() {
    const room = Nest.Store.state.currentView;
    const roomNames = { splash: '落地花窗', hub: '主阵地', chat: '聊天室', space: '个人空间' };
    if (this.isPlaying) {
      Nest.Store.state.roomAudioPref[room] = false;
      Nest.Store.save();
      this.pause(true);
      Nest.Store.toast(`已记住：进入「${roomNames[room] || room}」时暂停音乐`, 2200);
    } else {
      Nest.Store.state.roomAudioPref[room] = true;
      Nest.Store.save();
      this.play();
      Nest.Store.toast(`已开启全屋音乐 · 正在播放当前曲目`, 2200);
    }
    this.renderMusicDrawer();
  },

  // 切换房间时自动尊重该房间的播放记忆（如果从未手动开启过音乐，则只在推门或点音符时启动）
  onRoomChange(roomName, unlockedByGesture = false) {
    const pref = Nest.Store.state.roomAudioPref[roomName] !== false;
    if (pref) {
      if (this.isPlaying) {
        this.fadeTo(this.getTargetVol(), 400);
      } else if (unlockedByGesture && this.hasEverStarted) {
        this.play();
      }
    } else {
      if (this.isPlaying) this.pause(true);
    }
    this.syncButtons();
  },

  duck(enable) {
    this.ducked = enable;
    if (this.isPlaying) this.fadeTo(this.getTargetVol(), 300);
  },

  selectTrack(trackId) {
    Nest.Store.state.musicTrackId = trackId;
    Nest.Store.save();
    this.hasEverStarted = true;
    const room = Nest.Store.state.currentView;
    Nest.Store.state.roomAudioPref[room] = true;
    this.play();
    this.renderMusicDrawer();
  },

  setVolume(vol) {
    Nest.Store.state.musicVolume = vol;
    Nest.Store.save();
    if (this.isPlaying) this.fadeTo(this.getTargetVol(), 120);
  },

  syncButtons() {
    if (this.isPlaying) this.hasEverStarted = true;
    document.querySelectorAll('.music-btn').forEach(btn => {
      btn.classList.toggle('playing', this.isPlaying);
      btn.title = this.isPlaying ? '当前界面正在播放（点击可在此界面静音）' : '点击播放音乐（并记住当前界面偏好）';
    });
  },

  renderMusicDrawer() {
    const s = Nest.Store.state;
    const list = document.getElementById('musicTrackList');
    if (!list) return;
    list.innerHTML = '';

    this.getAllTracks().forEach(t => {
      const active = s.musicTrackId === t.id;
      const card = document.createElement('div');
      card.className = 'slot-card';
      card.style.borderColor = active ? 'var(--accent)' : '';
      card.innerHTML = `
        <div style="min-width:0;cursor:pointer;flex:1;" onclick="Nest.Audio.selectTrack('${t.id}')">
          <div style="font-weight:600;color:${active ? 'var(--accent)' : 'var(--text-main)'};">${active && this.isPlaying ? '♪ ' : ''}${Nest.Store.escapeHtml(t.name)}</div>
          <div style="font-size:11px;color:var(--text-sub);margin-top:2px;">${Nest.Store.escapeHtml(t.desc || '自定义音乐')}</div>
        </div>
        <div style="display:flex;gap:6px;flex-shrink:0;">
          <button class="icon-btn ${active && this.isPlaying ? 'active' : ''}" onclick="${active && this.isPlaying ? 'Nest.Audio.pause(true);Nest.Audio.renderMusicDrawer()' : `Nest.Audio.selectTrack('${t.id}')`}">${active && this.isPlaying ? '暂停' : '播放'}</button>
          ${t.isCustom ? `<button class="icon-btn" style="color:#d9534f;" onclick="Nest.Audio.removeTrack('${t.id}')">删</button>` : ''}
        </div>
      `;
      list.appendChild(card);
    });

    document.getElementById('musicVolSlider').value = Math.round(s.musicVolume * 100);
    document.getElementById('musicVolVal').textContent = Math.round(s.musicVolume * 100) + '%';

    ['splash', 'hub', 'chat', 'space'].forEach(r => {
      const el = document.getElementById(`roomAudio_${r}`);
      if (el) el.checked = s.roomAudioPref[r] !== false;
    });
  },

  removeTrack(id) {
    const s = Nest.Store.state;
    s.customTracks = s.customTracks.filter(t => t.id !== id);
    if (s.musicTrackId === id) {
      s.musicTrackId = 'builtin:sirius';
      if (this.isPlaying) this.play();
    }
    Nest.Store.save();
    this.renderMusicDrawer();
  }
};
