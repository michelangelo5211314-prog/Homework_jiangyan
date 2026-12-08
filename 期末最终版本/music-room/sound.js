/* Web Audio 读取麦克风或本机音乐。音乐与原始麦克风数据只在本机处理。 */
(() => {
  const clamp = (value, lo = 0, hi = 1) => Math.min(hi, Math.max(lo, value));
  const tau = 2 * Math.PI;
  const tracks = [
    {
      id: 'night',
      title: '밤바다',
      bpm: 83,
      root: 48,
      chords: [
        [0, 3, 7, 10],
        [5, 8, 12, 15],
        [3, 7, 10, 14],
        [7, 10, 14, 17],
      ],
      drum: 0.34,
      shimmer: 0.66,
    },
    {
      id: 'tide',
      title: '밀물',
      bpm: 116,
      root: 45,
      chords: [
        [0, 3, 7, 10],
        [3, 7, 10, 14],
        [5, 8, 12, 15],
        [7, 10, 14, 17],
      ],
      drum: 0.83,
      shimmer: 0.42,
    },
    {
      id: 'pond',
      title: '연못 빛',
      bpm: 68,
      root: 50,
      chords: [
        [0, 4, 7, 11],
        [5, 9, 12, 16],
        [2, 5, 9, 12],
        [7, 11, 14, 17],
      ],
      drum: 0.12,
      shimmer: 0.86,
    },
    {
      id: 'starlight', title: '별빛 · 星光', bpm: 76, root: 48,
      chords: [[0,4,7,11],[7,11,14,18],[5,9,12,16],[2,5,9,12]],
      drum: 0.16, shimmer: 0.78,
    },
    {
      id: 'rain', title: '빗소리 · 雨夜', bpm: 92, root: 45,
      chords: [[0,3,7,10],[5,8,12,15],[10,14,17,21],[7,10,14,17]],
      drum: 0.38, shimmer: 0.5,
    },
    {
      id: 'morning', title: '아침 햇살 · 晨光', bpm: 104, root: 50,
      chords: [[0,4,7,11],[5,9,12,16],[9,12,16,19],[7,11,14,17]],
      drum: 0.48, shimmer: 0.7,
    },
  ];

  function synthesize(context, track) {
    const sampleRate = 22050,
      beat = 60 / track.bpm,
      beats = 24;
    const buffer = context.createBuffer(1, Math.round(beats * beat * sampleRate), sampleRate);
    const output = buffer.getChannelData(0);
    const frequency = (note) => 440 * 2 ** ((note - 69) / 12);
    function addNote(at, length, midi, amplitude, bass) {
      const start = Math.round(at * sampleRate),
        end = Math.min(output.length, start + Math.round(length * sampleRate));
      const f = frequency(midi);
      for (let i = start; i < end; i++) {
        const t = (i - start) / sampleRate;
        const attack = Math.min(1, t / (bass ? 0.018 : 0.009)),
          release = clamp((length - t) / 0.15);
        const decay = Math.exp(-t * (bass ? 1.15 : 2.45));
        const phase = t * tau * f;
        const signal =
          Math.sin(phase + 0.052 * Math.sin(t * 18)) +
          track.shimmer * 0.19 * Math.sin(phase * 2 + 0.1) +
          0.065 * Math.sin(phase * 3);
        output[i] += signal * amplitude * attack * release * decay;
      }
    }
    function kick(at) {
      const start = Math.round(at * sampleRate),
        end = Math.min(output.length, start + Math.round(0.32 * sampleRate));
      for (let i = start; i < end; i++) {
        const t = (i - start) / sampleRate;
        const phase = tau * (42 * t + 4.5 * (1 - Math.exp(-t * 33)));
        output[i] += Math.sin(phase) * Math.exp(-t * 18) * Math.min(1, t * 160) * track.drum * 0.2;
      }
    }
    for (let bar = 0; bar < beats / 4; bar++) {
      const chord = track.chords[bar % track.chords.length];
      const offset = bar * 4 * beat;
      for (let j = 0; j < 4; j++)
        addNote(offset, 3.92 * beat, track.root + chord[j], 0.064 - j * 0.006, true);
      for (let i = 0; i < 8; i++) {
        const note = chord[[0, 2, 1, 3, 1, 2, 3, 2][i]] + 12 + (i === 5 && bar % 2 ? 12 : 0);
        addNote(
          offset + i * beat * 0.5,
          beat * (i % 4 === 0 ? 1.2 : 0.75),
          track.root + note,
          i % 2 === 0 ? 0.102 : 0.06,
          false,
        );
      }
      kick(offset);
      kick(offset + beat * (track.drum > 0.6 ? 2 : 2.5));
    }
    const edge = Math.floor(sampleRate * 0.026);
    for (let i = 0; i < output.length; i++) {
      const fade = Math.min(1, i / edge, (output.length - i - 1) / edge);
      output[i] = Math.tanh(output[i] * 1.3) * fade;
    }
    return buffer;
  }

  class AudioEngine {
    constructor() {
      this.context = null;
      this.active = null;
      this.pausedMusic = null;
      this.generation = 0;
      this.cache = new Map();
    }

    async prepare() {
      if (!this.context) {
        const Context = window.AudioContext || window.webkitAudioContext;
        if (!Context) throw new Error('현재 브라우저는 Web Audio를 지원하지 않아요.');
        this.context = new Context();
        this.analyser = this.context.createAnalyser();
        this.analyser.fftSize = 1024;
        this.samples = new Float32Array(this.analyser.fftSize);
      }
      if (this.context.state !== 'running') await this.context.resume();
    }

    disconnect() {
      if (!this.active) return;
      const { node, monitor, stream, kind } = this.active;
      this.active = null;
      if (kind === 'music')
        try {
          node.stop();
        } catch {}
      node.disconnect();
      monitor?.disconnect();
      stream?.getTracks().forEach((track) => track.stop());
    }

    stop() {
      this.generation++;
      this.disconnect();
      this.pausedMusic = null;
    }

    startBuffer(buffer, label, offset = 0) {
      const node = this.context.createBufferSource();
      node.buffer = buffer;
      node.loop = true;
      const monitor = this.context.createGain();
      monitor.gain.value = 0.82;
      node.connect(this.analyser);
      node.connect(monitor);
      monitor.connect(this.context.destination);
      node.start(0, offset);
      this.active = {
        kind: 'music',
        label,
        node,
        monitor,
        buffer,
        start: this.context.currentTime,
        offset,
      };
    }

    async playMusic(input, offset = 0) {
      const token = ++this.generation;
      this.disconnect();
      this.pausedMusic = null;
      await this.prepare();
      if (token !== this.generation) return null;
      let buffer, label;
      if (input instanceof File) {
        label = input.name;
        buffer = await this.context.decodeAudioData(await input.arrayBuffer());
      } else {
        label = input.title;
        if (!this.cache.has(input.id)) this.cache.set(input.id, synthesize(this.context, input));
        buffer = this.cache.get(input.id);
      }
      if (token !== this.generation) return null;
      if (!buffer.duration) throw new Error('재생할 수 있는 음원이 없어요.');
      this.startBuffer(buffer, label, ((offset % buffer.duration) + buffer.duration) % buffer.duration);
      return this.active;
    }

    pause() {
      if (this.active?.kind !== 'music') return;
      const { buffer, label, offset, start } = this.active;
      const elapsed = this.context.currentTime - start;
      this.pausedMusic = { buffer, label, offset: (elapsed + offset) % buffer.duration };
      this.generation++;
      this.disconnect();
    }

    async resume() {
      if (!this.pausedMusic) return null;
      const token = ++this.generation,
        saved = this.pausedMusic;
      await this.prepare();
      if (token !== this.generation) return null;
      this.pausedMusic = null;
      this.startBuffer(saved.buffer, saved.label, saved.offset);
      return this.active;
    }

    async startMic(onEnded) {
      if (!navigator.mediaDevices?.getUserMedia)
        throw new Error('localhost 또는 HTTPS로 열고 마이크를 켜 주세요.');
      const token = ++this.generation;
      this.disconnect();
      this.pausedMusic = null;
      await this.prepare();
      if (token !== this.generation) return null;
      const stream = await navigator.mediaDevices.getUserMedia({
        video: false,
        audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: false },
      });
      if (token !== this.generation) {
        stream.getTracks().forEach((track) => track.stop());
        return null;
      }
      const node = this.context.createMediaStreamSource(stream);
      node.connect(this.analyser);
      this.active = { kind: 'mic', label: '현장 소리', node, stream };
      stream.getAudioTracks()[0]?.addEventListener(
        'ended',
        () => {
          if (this.active?.stream !== stream) return;
          this.stop();
          onEnded();
        },
        { once: true },
      );
      return this.active;
    }

    level() {
      if (!this.active) return 0;
      this.analyser.getFloatTimeDomainData(this.samples);
      let energy = 0;
      for (const value of this.samples) energy += value * value;
      const rms = Math.sqrt(energy / this.samples.length);
      const db = 20 * Math.log10(Math.max(rms, 1e-8));
      return clamp((db + 52) / 36);
    }
  }
  window.GallerySound = { AudioEngine, tracks };
})();
