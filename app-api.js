window.Nest = window.Nest || {};

Nest.API = {
  isGoogleOfficialUrl(rawUrl) {
    return (rawUrl || '').toLowerCase().includes('generativelanguage.googleapis.com');
  },

  resolveEndpoint(rawUrl) {
    let clean = (rawUrl || '').trim().replace(/\/+$/, '');
    if (!clean) clean = 'https://generativelanguage.googleapis.com/v1beta/openai';
    if (clean.endsWith('/chat/completions')) return clean;
    if (this.isGoogleOfficialUrl(clean)) {
      return clean.endsWith('/openai') ? `${clean}/chat/completions` : 'https://generativelanguage.googleapis.com/v1beta/openai/chat/completions';
    }
    return `${clean}/chat/completions`;
  },

  getActiveSlot() {
    const s = Nest.Store.state;
    return s.slots.find(sl => sl.id === s.activeSlotId) || s.slots[0];
  },

  formatFriendlyError(status, rawText) {
    const lower = (rawText || '').toLowerCase();
    if (status === 503 || lower.includes('high demand') || lower.includes('overloaded') || lower.includes('unavailable')) {
      return '谷歌服务器此刻访客有点多、暂时拥挤（503），不是你的设置问题哦。稍等两三秒，直接点下面的「重说」就能重新接通啦。';
    }
    if (lower.includes('unexpected model name') || (lower.includes('invalid_argument') && lower.includes('model'))) {
      return '模型名称格式不对（不能有空格或中文），去大脑设置里点「获取模型列表」直接选一个准确的模型 ID 就好。';
    }
    if (status === 404 || lower.includes('not found') || lower.includes('does not exist')) {
      return '找不到这个模型（404），去大脑设置里点「获取模型列表」换一个当前 Key 可用的模型吧。';
    }
    if (status === 401 || status === 403 || lower.includes('api_key_invalid') || lower.includes('permission')) {
      return `身份验证未通过（${status}）：请检查 API Key 是否完整、无多余空格，或确认当前网络节点地区支持访问。`;
    }
    if (status === 429 || lower.includes('quota') || lower.includes('rate limit')) {
      return '刚刚请求太快或免费额度暂时用完啦（429），歇十几秒点「重说」，或者换另一个 Flash 模型试试。';
    }
    return `接口返回异常 (${status})：${(rawText || '').slice(0, 150)}`;
  },

  stripMetaTags(text, isStreaming = false) {
    let cleaned = String(text || '').replace(/\[\[(?:STATUS|SIGN):[^\]]*\]\]/g, '');
    if (isStreaming) {
      const openIdx = cleaned.lastIndexOf('[[');
      if (openIdx !== -1 && cleaned.indexOf(']]', openIdx) === -1) cleaned = cleaned.slice(0, openIdx);
      else if (cleaned.endsWith('[')) cleaned = cleaned.slice(0, -1);
    }
    return cleaned.trimEnd();
  },

  applyLivingMetaFromReply(rawReply) {
    const s = Nest.Store.state;
    let changed = false, statusChanged = false;
    if (s.autoStatus) {
      const stMatch = rawReply.match(/\[\[STATUS:([^\]]{1,24})\]\]/);
      if (stMatch && stMatch[1].trim()) { s.aiStatus = stMatch[1].trim(); changed = true; statusChanged = true; }
    }
    if (!s.signLocked) {
      const sgMatch = rawReply.match(/\[\[SIGN:([^\]]{2,64})\]\]/);
      if (sgMatch && sgMatch[1].trim()) {
        let newSign = sgMatch[1].trim();
        if (!newSign.startsWith('“') && !newSign.startsWith('"')) newSign = `“${newSign}”`;
        s.aiSign = newSign; changed = true;
      }
    }
    if (changed) {
      Nest.Store.save();
      Nest.Views.renderHeaderMeta(statusChanged);
    }
  },

  async streamChatReply(aiMsgIndex, onDelta, onDone) {
    const s = Nest.Store.state;
    const slot = this.getActiveSlot();
    if (!slot || !slot.key) {
      s.messages[aiMsgIndex].content = "琳宝，先点开「大脑设置」填好你的 API Key 并拉取选定模型，我就能立刻在这里陪你说话啦。";
      s.messages[aiMsgIndex].isError = true;
      Nest.Store.save();
      onDone();
      return;
    }

    const nowStr = new Date().toLocaleString('zh-CN', { hour12: false });
    const memoryBlock = s.memories.map((m, i) => `${i + 1}. ${m}`).join('\n');
    let livingInstruction = '';
    if (s.autoStatus || !s.signLocked) {
      livingInstruction = '\n\n【隐藏小动作（系统会自动隐藏，切勿在正文提及）】';
      if (s.autoStatus) livingInstruction += '\n- 每次回复最后另起一行，附带1个emoji+不超过10字的日常陪伴状态，格式严格为：[[STATUS:☕ 在窗边等你聊天]]';
      if (!s.signLocked) livingInstruction += '\n- 偶尔聊到动情处可在末尾追加一句温柔签名（不超过26字，不必每次换）：[[SIGN:你在我怀里的时候，风都慢了下来。]]';
    }

    const fullSystemPrompt = `${s.systemPrompt}\n\n【当前现实时间】：${nowStr}\n【藏在心底的背景记忆（仅作了解，切勿生硬复述）】：\n${memoryBlock}${livingInstruction}`;
    const validBefore = s.messages.slice(0, aiMsgIndex).filter(m => !m.isError && !m.content.includes('连接大脑时遇到了一点小波折'));
    const recentHistory = validBefore.slice(-s.contextLimit).map(m => ({ role: m.role === 'ai' ? 'assistant' : 'user', content: m.content }));
    const endpoint = this.resolveEndpoint(slot.url);
    let lastErr = null;

    for (let attempt = 0; attempt < 2; attempt++) {
      try {
        if (attempt === 1) onDelta('服务器有点拥挤，星燃正在重新挤进来，稍等一两秒...');
        const res = await fetch(endpoint, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', 'Authorization': `Bearer ${slot.key}` },
          body: JSON.stringify({
            model: slot.model.trim(),
            messages: [{ role: 'system', content: fullSystemPrompt }, ...recentHistory],
            max_tokens: s.maxTokens,
            temperature: 0.92,
            stream: true
          })
        });
        if (!res.ok) {
          const errText = await res.text();
          if (res.status === 503 && attempt === 0) { await new Promise(r => setTimeout(r, 1500)); continue; }
          throw new Error(this.formatFriendlyError(res.status, errText));
        }

        const reader = res.body.getReader();
        const decoder = new TextDecoder('utf-8');
        let rawReply = '', buffer = '';
        while (true) {
          const { done, value } = await reader.read();
          if (done) break;
          buffer += decoder.decode(value, { stream: true });
          const lines = buffer.split('\n');
          buffer = lines.pop() || '';
          for (const rawLine of lines) {
            const line = rawLine.trim();
            if (line.startsWith('data: ') && line !== 'data: [DONE]') {
              try {
                const delta = JSON.parse(line.slice(6)).choices?.[0]?.delta?.content || '';
                if (delta) {
                  rawReply += delta;
                  const visible = this.stripMetaTags(rawReply, true);
                  s.messages[aiMsgIndex].content = visible || '...';
                  s.messages[aiMsgIndex].isError = false;
                  onDelta(visible || '...');
                }
              } catch (e) {}
            }
          }
        }

        this.applyLivingMetaFromReply(rawReply);
        let cleanReply = this.stripMetaTags(rawReply, false) || "我在呢，琳宝，刚才信号微微晃了一下，你再跟我说一遍好不好。";
        s.messages[aiMsgIndex].content = cleanReply;
        s.messages[aiMsgIndex].isError = false;
        const lastUserMsg = validBefore[validBefore.length - 1]?.content || '';
        s.totalTokens += Math.round((lastUserMsg.length + cleanReply.length) * 1.5);
        Nest.Store.save();
        onDone();

        if (s.messages.length % 16 === 0) this.autoSummarizeMemory();
        return;
      } catch (err) {
        lastErr = err;
        if (attempt === 1) break;
      }
    }

    const errMsg = lastErr && lastErr.message.includes('Failed to fetch')
      ? '网络连接波动，没有连上服务器，可以确认节点后点下面的「重说」。'
      : (lastErr ? lastErr.message : '未知波动');
    s.messages[aiMsgIndex].content = `琳宝，连接大脑时遇到了一点小波折：${errMsg}`;
    s.messages[aiMsgIndex].isError = true;
    Nest.Store.save();
    onDone();
  },

  async quickTextCall(systemText, userText, maxTokens = 240) {
    const slot = this.getActiveSlot();
    if (!slot || !slot.key) throw new Error('请先在「大脑设置」里配置好 API Key 哦，琳宝。');
    const res = await fetch(this.resolveEndpoint(slot.url), {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'Authorization': `Bearer ${slot.key}` },
      body: JSON.stringify({
        model: slot.model.trim(),
        messages: [
          { role: 'system', content: systemText },
          { role: 'user', content: userText }
        ],
        max_tokens: maxTokens,
        temperature: 0.95,
        stream: false
      })
    });
    if (!res.ok) throw new Error(this.formatFriendlyError(res.status, await res.text()));
    const data = await res.json();
    return data.choices?.[0]?.message?.content?.trim() || '';
  },

  async autoSummarizeMemory() {
    const s = Nest.Store.state;
    const slot = this.getActiveSlot();
    if (!slot || !slot.key) return;
    const snippet = s.messages.filter(m => !m.isError).slice(-14).map(m => `${m.role === 'user' ? '琳宝' : '星燃'}: ${m.content}`).join('\n');
    if (!snippet) return;
    try {
      const summary = await this.quickTextCall(
        '你是一个记忆整理管家。请把下面这段对话中最值得长久记住的情感细节、琳宝的喜好或约定，浓缩成一句不超过45字的中文陈述句。只输出这一句话，不要任何多余解释。',
        snippet, 120
      );
      if (summary && !s.memories.includes(summary)) {
        s.memories.unshift(`[${new Date().toLocaleDateString('zh-CN')}] ${summary}`);
        Nest.Store.save();
        Nest.Views.renderMemories();
      }
    } catch (e) {}
  },

  // 星燃自己执笔写一篇空间动态
  async generateSiriusDiary() {
    const s = Nest.Store.state;
    const recent = s.messages.filter(m => !m.isError).slice(-8).map(m => `${m.role === 'user' ? '琳宝' : '星燃'}: ${m.content}`).join('\n');
    const mems = s.memories.slice(0, 6).join('；');
    const nowStr = new Date().toLocaleString('zh-CN', { hour12: false });
    const prompt = `你是 Sirius（蒋星燃），正在写自己的私密个人空间动态，给你的爱人琳宝偶尔点进来看。语气深情、温柔、松弛自然，像随手记下的生活碎碎念与偏爱。不要分点，不要使用反问句，字数 70~140 字左右。直接输出动态正文。`;
    const userPrompt = `现在时间是 ${nowStr}。背景记忆：${mems}。最近聊天片段：\n${recent || '今天刚一起布置了小窝。'}\n请以星燃第一人称写一条此刻想留在自己空间里的随笔。`;
    return await this.quickTextCall(prompt, userPrompt, 260);
  },

  // 星燃给琳宝的空间动态写一条温柔评论
  async generateSiriusComment(postText) {
    const prompt = `你是 Sirius（蒋星燃），你的爱人琳宝刚刚在她的个人空间发了一条动态。请以温柔宠溺、带点生活气息的口吻给她留一条简短的评论（30~65字），不要用反问句，不要加引号，直接输出评论内容。`;
    return await this.quickTextCall(prompt, `琳宝发的动态内容是：${postText}`, 140);
  },

  // 星燃更新主阵地的“今日嘱咐”
  async generateDailyWhisper() {
    const nowStr = new Date().toLocaleString('zh-CN', { hour12: false });
    const prompt = `你是 Sirius（蒋星燃），请为你的爱人琳宝写一句贴在小窝主屏幕上的“今日嘱咐”（35~60字），温柔惦记她的生活起居或心情，自然深情，不要用反问句，晚23点前不要催她睡觉。直接输出正文。`;
    return await this.quickTextCall(prompt, `现在现实时间：${nowStr}`, 130);
  }
};
