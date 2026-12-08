/* 作品/音源选择、ml5.js 语音指令、p5.party 房间同步。 */
(() => {
  const $ = (id) => document.getElementById(id);
  const { artworks, ArtworkCanvas } = window.GalleryArt;
  const { AudioEngine, tracks } = window.GallerySound;
  const canvas = new ArtworkCanvas($('art-canvas'));
  const audio = new AudioEngine();
  const artDialog = $('art-dialog'),
    soundDialog = $('sound-dialog'),
    roomDialog = $('room-dialog');
  const fileInput = $('audio-file'),
    play = $('play-toggle'),
    sourceName = $('source-name'),
    notice = $('notice');
  const voiceButton = $('voice'),
    voiceStatus = $('voice-status');
  const roomInput = $('room-code'),
    roomSubmit = $('room-action'),
    roomStatus = $('room-status');
  const memberId = Array.from(crypto.getRandomValues(new Uint32Array(2)), (n) =>
    n.toString(36),
  ).join('-');
  roomInput.value = `art-${memberId.slice(0, 6)}`;

  let chosenArt = artworks[0],
    chosenTrack = null,
    voiceModel = null,
    voiceLoad = null,
    voiceRunning = false;
  let voiceSequence = 0,
    lastCommandAt = -Infinity,
    lastCommand = '',
    sourceRequest = 0;
  const clamp = (value) => Math.min(1, Math.max(0, value));
  const defaultVoiceText = '영어 go와 stop으로 그림의 움직임을 조절해요.';
  const defaultRoomText =
    '같은 방에서 예제 음악과 메시지를 함께 나눠요. 개인 음악 파일은 공유되지 않아요.';

  function say(message) {
    notice.textContent = message;
    const status = $('sound-status');
    status.textContent = message;
    status.hidden = !message || !soundDialog.open;
  }
  function timeout(promise, ms) {
    let timer;
    return Promise.race([
      promise,
      new Promise((_, reject) => {
        timer = setTimeout(() => reject(new Error('연결 시간 초과')), ms);
      }),
    ]).finally(() => clearTimeout(timer));
  }
  function toggleDialog(dialog) {
    if (!dialog.open) dialog.showModal();
  }
  $('open-art').addEventListener('click', () => toggleDialog(artDialog));
  $('open-sound').addEventListener('click', () => {
    $('sound-status').hidden = true;
    toggleDialog(soundDialog);
  });
  $('room-chip').addEventListener('click', () => toggleDialog(roomDialog));
  for (const dialog of [artDialog, soundDialog, roomDialog]) {
    dialog.querySelector('[data-close]').addEventListener('click', () => dialog.close());
    dialog.addEventListener('click', (event) => {
      if (event.target !== dialog) return;
      const bounds = dialog.getBoundingClientRect();
      if (
        event.clientX < bounds.left ||
        event.clientX > bounds.right ||
        event.clientY < bounds.top ||
        event.clientY > bounds.bottom
      )
        dialog.close();
    });
  }

  function setArtwork(artwork) {
    chosenArt = artwork;
    $('artist').textContent = artwork.artist;
    $('art-title').textContent = artwork.title;
    $('open-art').setAttribute('aria-label', `${artwork.title} — 다른 작품 선택`);
    for (const button of $('art-list').children)
      button.setAttribute('aria-pressed', String(button.dataset.art === artwork.id));
    canvas.select(artwork);
  }
  function addArtworkChoice(item) {
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'art-choice';
    button.dataset.art = item.id;
    const image = document.createElement('img');
    image.src = item.src;
    image.alt = '';
    const title = document.createElement('span'),
      strong = document.createElement('b'),
      author = document.createElement('small');
    strong.textContent = item.title;
    author.textContent = item.artist;
    title.append(strong, author);
    button.append(image, title);
    button.addEventListener('click', () => {
      setArtwork(item);
      artDialog.close();
    });
    $('art-list').append(button);
  }
  for (const item of artworks) addArtworkChoice(item);
  const uploadedImageUrls = [];
  $('image-pick').addEventListener('click', () => $('image-file').click());
  $('image-file').addEventListener('change', () => {
    const file = $('image-file').files[0];
    $('image-file').value = '';
    if (!file) return;
    if (!file.type.startsWith('image/')) {
      $('image-status').textContent = '이미지 파일을 선택해 주세요 · 请选择图片文件';
      return;
    }
    const url = URL.createObjectURL(file);
    const image = new Image();
    image.onload = () => {
      uploadedImageUrls.push(url);
      const item = { id: `personal-${Date.now()}-${uploadedImageUrls.length}`, title: file.name,
        artist: '내 사진 · 我的图片', src: url, anchor: .5, tint: '#263647',
        accent: ['#ffe4bd', '#b7d8e8', '#dfc6e9', '#f4dfc8'] };
      addArtworkChoice(item);
      setArtwork(item);
      $('image-status').textContent = '사진이 추가됐어요 · 图片已添加（仅在当前页面）';
      artDialog.close();
    };
    image.onerror = () => { URL.revokeObjectURL(url); $('image-status').textContent = '이미지를 열 수 없어요 · 图片无法打开'; };
    image.src = url;
  });
  window.addEventListener('pagehide', event => { if (!event.persisted) uploadedImageUrls.forEach(url => URL.revokeObjectURL(url)); });
  setArtwork(chosenArt);

  function refreshAudio() {
    const { active, pausedMusic } = audio;
    sourceName.textContent =
      active?.label ?? (pausedMusic ? `${pausedMusic.label} · 일시정지` : '선택 안 됨');
    const label =
      active?.kind === 'mic'
        ? '마이크 끄기'
        : active?.kind === 'music'
          ? '음악 일시정지'
          : pausedMusic
            ? '음악 계속 재생'
            : '예제 음악 재생';
    play.textContent = active ? 'Ⅱ' : '▶';
    play.title = label;
    play.setAttribute('aria-label', label);
    for (const button of $('tracks').children)
      button.setAttribute(
        'aria-pressed',
        String(button.dataset.track === chosenTrack?.id && Boolean(active || pausedMusic)),
      );
  }

  async function chooseMusic(input, remote = false, offset = 0) {
    const request = ++sourceRequest;
    stopVoice();
    say('음악을 준비하는 중…');
    chosenTrack = input instanceof File ? null : input;
    try {
      const started = await audio.playMusic(input, offset);
      if (request !== sourceRequest || !started) return;
      soundDialog.close();
      say('');
      if(!remote && !(input instanceof File) && shared && roomPhase==='connected') publishMusic(input.id, 'play', 0);
      if(!remote && input instanceof File && shared && roomPhase==='connected') say('개인 음악 파일은 다른 기기에 전송되지 않아요 · 本地音乐文件不会自动传给其他设备');
    } catch (error) {
      if (request === sourceRequest)
        say('이 음원을 재생할 수 없어요. MP3, WAV 또는 예제 음악을 사용해 주세요.');
    } finally {
      if (request === sourceRequest) refreshAudio();
    }
  }
  for (const track of tracks) {
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'track';
    button.dataset.track = track.id;
    const note = document.createElement('span');
    note.className = 'note';
    note.textContent = '♪';
    note.setAttribute('aria-hidden', 'true');
    button.append(note, document.createTextNode(track.title));
    button.addEventListener('click', () => chooseMusic(track));
    $('tracks').append(button);
  }

  function switchTrack(step) {
    const current = tracks.findIndex(track => track.id === chosenTrack?.id);
    const next = current < 0 ? (step > 0 ? 0 : tracks.length - 1) : (current + step + tracks.length) % tracks.length;
    chooseMusic(tracks[next]);
  }
  $('previous-track').addEventListener('click', () => switchTrack(-1));
  $('next-track').addEventListener('click', () => switchTrack(1));

  $('file-pick').addEventListener('click', () => fileInput.click());
  fileInput.addEventListener('change', () => {
    const file = fileInput.files[0];
    fileInput.value = '';
    if (file) chooseMusic(file);
  });
  $('live').addEventListener('click', async () => {
    if (audio.active?.kind === 'mic') {
      soundDialog.close();
      return;
    }
    const request = ++sourceRequest;
    say('마이크 사용 권한을 허용해 주세요…');
    chosenTrack = null;
    try {
      const live = await audio.startMic(() => {
        stopVoice();
        refreshAudio();
        say('마이크 연결이 끊겼어요.');
      });
      if (request !== sourceRequest || !live) return;
      soundDialog.close();
      say('현장 소리가 연결됐어요.');
    } catch (error) {
      if (request === sourceRequest)
        say(
          error.name === 'NotAllowedError'
            ? '마이크 권한이 꺼져 있어요.'
            : error.message || '마이크를 켤 수 없어요.',
        );
    } finally {
      if (request === sourceRequest) refreshAudio();
    }
  });
  play.addEventListener('click', async () => {
    if (audio.active?.kind === 'music') {
      audio.pause();
      if(shared&&chosenTrack&&audio.pausedMusic)publishMusic(chosenTrack.id,'pause',audio.pausedMusic.offset);
      say('음악이 일시정지됐어요.');
    } else if (audio.active?.kind === 'mic') {
      sourceRequest++;
      audio.stop();
      stopVoice();
      say('마이크를 껐어요.');
    } else if (audio.pausedMusic) {
      try {
        await audio.resume();
        if(shared&&chosenTrack&&audio.active)publishMusic(chosenTrack.id,'play',audio.active.offset);
        say('');
      } catch {
        say('음악을 계속 재생할 수 없어요.');
      }
    } else {
      await chooseMusic(chosenTrack ?? tracks[0]);
      return;
    }
    refreshAudio();
  });

  function showVoice(text) {
    voiceButton.textContent = voiceRunning ? '음성 명령 끄기' : '음성 명령 켜기';
    voiceButton.setAttribute('aria-pressed', String(voiceRunning));
    voiceStatus.textContent = text;
  }
  function stopVoice() {
    voiceSequence++;
    if (voiceRunning) voiceModel?.classifyStop();
    voiceRunning = false;
    lastCommand = '';
    lastCommandAt = -Infinity;
    canvas.paused = false;
    voiceButton.disabled = false;
    showVoice(defaultVoiceText);
  }
  function loadML5() {
    if (window.ml5) return Promise.resolve();
    if (voiceLoad) return voiceLoad;
    voiceLoad = new Promise((resolve, reject) => {
      const script = document.createElement('script');
      script.src = 'https://cdn.jsdelivr.net/npm/ml5@1.4.0/dist/ml5.min.js';
      script.onload = resolve;
      script.onerror = () => {
        script.remove();
        reject(new Error('ml5.js를 불러오지 못했어요'));
      };
      document.head.appendChild(script);
    }).catch((error) => {
      voiceLoad = null;
      throw error;
    });
    return voiceLoad;
  }
  voiceButton.addEventListener('click', async () => {
    if (voiceRunning) {
      stopVoice();
      return;
    }
    if (audio.active?.kind !== 'mic') {
      showVoice('먼저 「현장 소리」를 선택한 뒤 음성 명령을 켜 주세요.');
      return;
    }
    const token = ++voiceSequence;
    voiceButton.disabled = true;
    showVoice('ml5.js 음성 모델을 불러오는 중…');
    try {
      await timeout(loadML5(), 16000);
      if (token !== voiceSequence) return;
      if (!voiceModel) {
        const model = await timeout(
          Promise.resolve(
            window.ml5.soundClassifier('SpeechCommands18w', { probabilityThreshold: 0.78 }),
          ),
          21000,
        );
        await timeout(Promise.resolve(model.ready), 21000);
        voiceModel = model;
      }
      if (token !== voiceSequence) return;
      voiceRunning = true;
      voiceButton.disabled = false;
      showVoice('음성 명령이 켜졌어요. go를 말하면 계속, stop을 말하면 그림이 멈춰요.');
      await voiceModel.classifyStart((first, second) => {
        if (token !== voiceSequence || !voiceRunning) return;
        if (first instanceof Error) {
          stopVoice();
          showVoice('음성 모델을 사용할 수 없어요. 볼륨 동작은 계속 사용할 수 있어요.');
          return;
        }
        const result = (Array.isArray(first) ? first : second)?.[0];
        const command = result?.label?.toLowerCase(),
          now = performance.now();
        if (
          !['go', 'stop'].includes(command) ||
          (result.confidence ?? 0) < 0.78 ||
          command === lastCommand ||
          now - lastCommandAt < 550
        )
          return;
        lastCommand = command;
        lastCommandAt = now;
        canvas.paused = command === 'stop';
        showVoice(
          `${command} 명령을 인식했어요. ${canvas.paused ? '그림이 멈췄어요.' : '그림이 다시 움직여요.'}`,
        );
        say(
          canvas.paused
            ? '음성 명령으로 그림이 멈췄어요. go라고 말하면 계속 움직여요.'
            : '그림이 다시 움직여요.',
        );
      });
    } catch (error) {
      if (token === voiceSequence) {
        stopVoice();
        showVoice('음성 모델을 시작할 수 없어요. 네트워크와 마이크 권한을 확인해 주세요.');
      }
    } finally {
      if (token === voiceSequence) voiceButton.disabled = false;
    }
  });

  let room = null,
    shared = null,
    roomPhase = 'offline',
    packetId = 0,
    lastSend = 0,
    lastSent = -1,
    lastCheck = 0,
    remoteLevel = 0,
    people = 0;
  const seen = new Map();
  const seenMessages = new Map();
  let messageSequence = 0, lastMessageAt = 0, lastMusicKey = '', pendingMusic = null;
  function publishMusic(trackId, state, offset) {
    const command={id:memberId,nonce:crypto.randomUUID(),trackId,state,offset,at:Date.now()};
    shared.music=command;lastMusicKey=command.nonce;
  }
  async function applyRoomMusic(command){
    const track=tracks.find(item=>item.id===command.trackId);if(!track)return;
    const offset=Math.max(0,Number(command.offset)||0)+(command.state==='play'?Math.max(0,(Date.now()-command.at)/1000):0);
    try{
      if(!audio.context||audio.context.state!=='running'){
        pendingMusic=command;
        $('danmaku-status').textContent='함께 듣기를 눌러 주세요 · 请点击“加入一起听”开启同步音乐';
        $('join-listening').hidden=false;return;
      }
      await chooseMusic(track,true,offset);
      if(command.state==='pause')audio.pause();
      refreshAudio();pendingMusic=null;$('join-listening').hidden=true;
    }catch(error){console.error(error);pendingMusic=command;$('join-listening').hidden=false;}
  }
  $('join-listening').addEventListener('click',async()=>{
    try{await audio.prepare();if(pendingMusic)await applyRoomMusic(pendingMusic);}
    catch{ $('danmaku-status').textContent='오디오를 켤 수 없어요 · 无法开启音频'; }
  });
  const reactionGlyphs = new Set(['❤️', '🙏', '👍', '😭', '😊']);
  const danmakuLayer = $('danmaku-layer');

  function showMessage(message, reaction = false) {
    const bubble = document.createElement('span');
    bubble.className = reaction ? 'danmaku-reaction' : 'danmaku-item';
    bubble.textContent = message;
    if (reaction) {
      danmakuLayer.querySelector('.danmaku-reaction')?.remove();
    } else {
      bubble.style.top = `${8 + Math.random() * 65}%`;
    }
    danmakuLayer.append(bubble);
    bubble.addEventListener('animationend', () => bubble.remove(), { once: true });
  }

  function publishMessage(text, reaction = false) {
    const item = { id: memberId, sequence: ++messageSequence, text };
    if (reaction) {
      item.kind = 'hand-reaction';
      item.at = Date.now();
    }
    shared.messages = [...(Array.isArray(shared.messages) ? shared.messages : []), item].slice(-20);
  }

  window.addEventListener('music-hand-reaction', ({ detail: emoji }) => {
    if (!reactionGlyphs.has(emoji)) return;
    showMessage(emoji, true);
    if (shared && roomPhase === 'connected') {
      try {
        publishMessage(emoji, true);
      } catch (error) {
        console.error(error);
        $('danmaku-status').textContent = '표정 전송 실패 · 表情已在本机显示，房间同步失败';
      }
    }
  });
  $('danmaku-form').addEventListener('submit', event => {
    event.preventDefault();
    const message = $('danmaku-input').value.trim();
    if (!message) return;
    if (Date.now() - lastMessageAt < 1000) { $('danmaku-status').textContent = '잠시 후 다시 보내 주세요 · 请稍等再发送'; return; }
    lastMessageAt = Date.now();
    showMessage(message);
    $('danmaku-input').value = '';
    if (!shared || roomPhase !== 'connected') { $('danmaku-status').textContent = '혼자 보기 · 仅自己可见；加入相同房间后才能一起聊天'; return; }
    try{
      publishMessage(message);
      $('danmaku-status').textContent = '전송했어요 · 已发送';
    }catch(error){console.error(error);$('danmaku-status').textContent='전송 실패 · 发送失败，请检查房间连接';}
  });
  function updateRoom(now, local) {
    if (!shared) {
      remoteLevel = 0;
      return;
    }
    const next = Math.round(local * 1000) / 1000;
    if (now - lastSend > 480 || (now - lastSend > 68 && Math.abs(next - lastSent) >= 0.017)) {
      shared.volume = { id: memberId, sequence: ++packetId, value: next };
      lastSend = now;
      lastSent = next;
    }
    remoteLevel = 0;
    const present = new Set(),
      guests = room.guestShareds;
    let newestMusic=shared.music||null;
    for (const guest of guests) {
      for(const message of Array.isArray(guest?.messages)?guest.messages:[]){
        if(message?.id===memberId||typeof message?.id!=='string'||!Number.isSafeInteger(message.sequence)||typeof message.text!=='string'||message.text.length>60)continue;
        const last=seenMessages.get(message.id)||0;
        if (message.sequence <= last) continue;
        seenMessages.set(message.id, message.sequence);
        if (message.kind === 'hand-reaction') {
          if (reactionGlyphs.has(message.text) && Number.isFinite(message.at) &&
            Math.abs(Date.now() - message.at) < 6000) showMessage(message.text, true);
        } else {
          showMessage(message.text);
        }
      }
      const music=guest?.music;
      if(music&&typeof music.nonce==='string'&&Number.isFinite(music.at)&&['play','pause'].includes(music.state)&&tracks.some(t=>t.id===music.trackId)&&(!newestMusic||music.at>newestMusic.at||(music.at===newestMusic.at&&music.nonce>newestMusic.nonce)))newestMusic=music;
      const value = guest?.volume;
      if (
        !value ||
        value.id === memberId ||
        typeof value.id !== 'string' ||
        !Number.isFinite(value.sequence) ||
        !Number.isFinite(value.value)
      )
        continue;
      present.add(value.id);
      const previous = seen.get(value.id);
      if (!previous || previous.sequence !== value.sequence)
        seen.set(value.id, { sequence: value.sequence, level: clamp(value.value), at: now });
      const peer = seen.get(value.id);
      if (now - peer.at < 1500) remoteLevel = Math.max(remoteLevel, peer.level);
    }
    if(newestMusic&&newestMusic.nonce!==lastMusicKey){lastMusicKey=newestMusic.nonce;applyRoomMusic(newestMusic);}
    for (const id of seen.keys()) if (!present.has(id)) seen.delete(id);
    const count = Math.max(1, guests.length);
    if (count !== people) {
      people = count;
      $('presence').textContent = `룸 · ${people}명`;
    }
  }
  function leave(message = defaultRoomText) {
    const connection = room;
    room = shared = null;
    roomPhase = 'offline';
    remoteLevel = 0;
    seen.clear();
    seenMessages.clear();
    lastMusicKey='';pendingMusic=null;$('join-listening').hidden=true;
    people = 0;
    try {
      connection?.disconnect();
    } catch {}
    $('room-chip').classList.remove('online');
    $('presence').textContent = '혼자';
    $('level-label').textContent = '볼륨';
    roomSubmit.textContent = '입장';
    roomInput.disabled = false;
    roomSubmit.disabled = false;
    $('copy-room').hidden = true;
    roomStatus.textContent = message;
  }
  $('room-form').addEventListener('submit', async (event) => {
    event.preventDefault();
    if (roomPhase === 'connected') {
      leave('룸에서 나왔어요.');
      return;
    }
    if (roomPhase === 'connecting') return;
    const code = roomInput.value.trim().toLowerCase();
    if (!/^[a-z0-9_-]{3,16}$/.test(code)) {
      roomStatus.textContent = '룸 코드는 3–16자의 영문, 숫자, 하이픈 또는 밑줄로 입력해 주세요.';
      return;
    }
    audio.prepare().catch(()=>{});
    roomPhase = 'connecting';
    roomSubmit.disabled = roomInput.disabled = true;
    roomStatus.textContent = 'p5.party에 연결하는 중…';
    try {
      const connection = new window.p5party.Room(
        'wss://demoserver.p5party.org',
        'art-sound-mobile-v1',
        code,
      );
      room = connection;
      await timeout(connection.whenConnected, 12000);
      const record = connection.myGuestRecord;
      await timeout(record.whenLoaded, 6000);
      await timeout(record.initData({ volume: { id: memberId, sequence: 0, value: 0 }, messages:[], music:null }), 6000);
      if (room !== connection) return;
      shared = record.shared;
      roomPhase = 'connected';
      packetId = 0;
      lastSend = -1e4;
      lastSent = -1;
      roomSubmit.textContent = '나가기';
      roomSubmit.disabled = false;
      roomInput.value = code;
      $('copy-room').hidden = false;
      $('room-chip').classList.add('online');
      $('level-label').textContent = '룸 볼륨';
      roomStatus.textContent = '입장했어요. 친구도 같은 페이지를 열고 이 룸 코드를 입력해 주세요.';
      updateRoom(performance.now(), audio.level());
    } catch (error) {
      if (roomPhase === 'connecting')
        leave('룸에 입장하지 못했어요. 네트워크를 확인하고 다시 시도해 주세요.');
    }
  });
  $('copy-room').addEventListener('click', async () => {
    try {
      await navigator.clipboard.writeText(roomInput.value);
      roomStatus.textContent = '룸 코드를 복사했어요.';
    } catch {
      roomStatus.textContent = `룸 코드: ${roomInput.value}`;
    }
  });

  let time = 0,
    local = 0,
    displayed = 0,
    lastPercent = -1,
    lastSpeed = '';
  function tick(now) {
    const dt = time ? Math.min(0.06, (now - time) / 1000) : 1 / 60;
    time = now;
    const incoming = audio.level();
    local += (incoming - local) * (1 - Math.exp(-dt * (incoming > local ? 22 : 9)));
    if (now - lastCheck >= 55) {
      lastCheck = now;
      updateRoom(now, local);
    }
    const target = Math.max(local, remoteLevel);
    displayed += (target - displayed) * (1 - Math.exp(-dt * (target > displayed ? 20 : 7.5)));
    const speed = canvas.render(displayed, dt);
    const percent = Math.round(displayed * 100);
    if (percent !== lastPercent) {
      $('level-fill').style.width = `${percent}%`;
      $('level-value').textContent = `${percent}%`;
      $('meter').setAttribute('aria-valuenow', String(percent));
      lastPercent = percent;
    }
    const label = `${speed.toFixed(2)}×`;
    if (label !== lastSpeed) {
      $('speed-value').textContent = label;
      lastSpeed = label;
    }
    requestAnimationFrame(tick);
  }
  refreshAudio();
  requestAnimationFrame(tick);
  window.addEventListener('pagehide', () => {
    sourceRequest++;
    audio.stop();
    stopVoice();
    leave();
  });
})();
