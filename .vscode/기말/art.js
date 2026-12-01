/* 绘画、图像切片和粒子渲染。调整 SPEED_RANGE 可改变音量对应的速度。 */
(() => {
  const media = window.GALLERY_ASSETS ?? {};
  const artworks = [
    {
      id: 'starry-night',
      title: '별이 빛나는 밤',
      artist: '빈센트 반 고흐',
      anchor: 0.49,
      tint: '#162b51',
      accent: ['#ffde8c', '#9ad0ef', '#bedcee', '#6d97d5'],
    },
    {
      id: 'great-wave',
      title: '가나가와 해변의 높은 파도 아래',
      artist: '가쓰시카 호쿠사이',
      anchor: 0.39,
      tint: '#21475d',
      accent: ['#f9efdb', '#add5db', '#74a9cb', '#d5e8df'],
    },
    {
      id: 'water-lilies',
      title: '수련',
      artist: '클로드 모네',
      anchor: 0.61,
      tint: '#29433a',
      accent: ['#ffe0c7', '#b8d67f', '#9ed6bc', '#f4d9e5'],
    },
  ].map((item) => ({ ...item, src: media[item.id] ?? `assets/${item.id}.jpg` }));
  const SPEED_RANGE = { quiet: 0.35, loud: 3.8 };
  const tau = Math.PI * 2;
  const clamp = (value) => Math.max(0, Math.min(1, value));
  const speedForLevel = (value) =>
    SPEED_RANGE.quiet + (SPEED_RANGE.loud - SPEED_RANGE.quiet) * clamp(value) ** 1.22;

  class ArtworkCanvas {
    constructor(canvas) {
      this.canvas = canvas;
      this.g = canvas.getContext('2d');
      this.imageLayer = document.createElement('canvas');
      this.bg = this.imageLayer.getContext('2d');
      this.time = 0;
      this.motion = 0;
      this.paused = false;
      this.reduced = matchMedia('(prefers-reduced-motion: reduce)');
      this.pointer = { x: 0, y: 0 };
      this.pointerTarget = { x: 0, y: 0 };
      this.assetCache = new Map();
      this.selected = artworks[0];
      this.image = null;
      const artwork = canvas.parentElement;
      artwork.addEventListener('pointermove', (event) => {
        if (event.pointerType === 'touch' || this.reduced.matches) return;
        const bounds = artwork.getBoundingClientRect();
        this.pointerTarget.x = clamp((event.clientX - bounds.left) / bounds.width) * 2 - 1;
        this.pointerTarget.y = clamp((event.clientY - bounds.top) / bounds.height) * 2 - 1;
      });
      artwork.addEventListener('pointerleave', () => {
        this.pointerTarget.x = 0;
        this.pointerTarget.y = 0;
      });
      let state = 41523;
      const random = () => {
        state = (Math.imul(1664525, state) + 1013904223) >>> 0;
        return state / 4294967296;
      };
      this.particles = Array.from({ length: 290 }, (_, i) => {
        const y = 1 - (2 * (i + 0.5)) / 290;
        const r = Math.sqrt(1 - y * y),
          a = i * Math.PI * (3 - Math.sqrt(5));
        return {
          x: r * Math.cos(a),
          y,
          z: r * Math.sin(a),
          phase: random() * tau,
          seed: random(),
          tone: i % 4,
        };
      });
      new ResizeObserver(() => this.resize()).observe(canvas);
      this.resize();
      this.select(artworks[0]);
    }

    select(artwork) {
      this.selected = artwork;
      this.image = null;
      this.paintImage();
      let image = this.assetCache.get(artwork.id);
      if (!image) {
        image = new Image();
        image.src = artwork.src;
        this.assetCache.set(artwork.id, image);
      }
      const update = () => {
        if (this.selected === artwork) {
          this.image = image;
          this.paintImage();
        }
      };
      if (image.complete && image.naturalWidth) update();
      else image.addEventListener('load', update, { once: true });
    }

    resize() {
      const { clientWidth, clientHeight } = this.canvas;
      this.width = clientWidth;
      this.height = clientHeight;
      this.dpr = Math.min(devicePixelRatio || 1, 1.75);
      this.canvas.width = this.imageLayer.width = Math.round(clientWidth * this.dpr);
      this.canvas.height = this.imageLayer.height = Math.round(clientHeight * this.dpr);
      this.paintImage();
    }

    paintImage() {
      const { width: w, height: h, dpr, g, bg, image } = this;
      if (!w || !h) return;
      bg.setTransform(dpr, 0, 0, dpr, 0, 0);
      bg.fillStyle = this.selected.tint;
      bg.fillRect(0, 0, w, h);
      if (image) {
        const factor = Math.max(w / image.naturalWidth, h / image.naturalHeight) * 1.12;
        const iw = image.naturalWidth * factor,
          ih = image.naturalHeight * factor;
        const xRange = Math.min(
          w * 0.035,
          (iw - w) * Math.min(this.selected.anchor, 1 - this.selected.anchor),
        );
        const yRange = Math.min(h * 0.035, (ih - h) * 0.48);
        bg.drawImage(
          image,
          -(iw - w) * this.selected.anchor - this.pointer.x * xRange,
          -(ih - h) * 0.48 - this.pointer.y * yRange,
          iw,
          ih,
        );
      } else {
        const fill = g.createRadialGradient(w * 0.58, h * 0.39, 0, w * 0.58, h * 0.39, h * 0.75);
        fill.addColorStop(0, this.selected.accent[0]);
        fill.addColorStop(1, this.selected.tint);
        bg.globalAlpha = 0.55;
        bg.fillStyle = fill;
        bg.fillRect(0, 0, w, h);
        bg.globalAlpha = 1;
      }
    }

    render(level, dt) {
      const { g, width: w, height: h, dpr } = this;
      const speed = this.paused ? 0 : speedForLevel(level);
      if (!this.paused) this.motion += (level - this.motion) * (1 - Math.exp(-dt * 12));
      this.time += dt * speed * (this.reduced.matches ? 0.22 : 1);
      if (!w || !h) return speed;
      const targetX = this.reduced.matches ? 0 : this.pointerTarget.x,
        targetY = this.reduced.matches ? 0 : this.pointerTarget.y;
      const ease = 1 - Math.exp(-dt * 8);
      if (
        Math.abs(targetX - this.pointer.x) > 0.001 ||
        Math.abs(targetY - this.pointer.y) > 0.001
      ) {
        this.pointer.x += (targetX - this.pointer.x) * ease;
        this.pointer.y += (targetY - this.pointer.y) * ease;
        this.paintImage();
      }
      const energy = this.reduced.matches ? this.motion * 0.34 : this.motion;
      const t = this.time;
      g.setTransform(dpr, 0, 0, dpr, 0, 0);
      g.drawImage(this.imageLayer, 0, 0, w, h);
      const slices = 43,
        slice = h / slices;
      // 一层细小的连续切片在画面上滑动，保留笔触和原作的结构。
      g.globalAlpha = 0.56;
      for (let i = 0; i < slices; i++) {
        const y = i * slice;
        const wave = Math.sin(y * 0.026 + t * 1.38) + 0.39 * Math.cos(y * 0.057 - t * 1.23);
        const shift = wave * (1.3 + energy * 10.4);
        const sample = Math.floor(y * dpr);
        const sh = Math.min(this.imageLayer.height - sample, Math.ceil((slice + 1) * dpr));
        if (sh > 0)
          g.drawImage(this.imageLayer, 0, sample, this.imageLayer.width, sh, shift, y, w, sh / dpr);
      }
      g.globalAlpha = 1;
      const cx = w * 0.52,
        cy = h * 0.46,
        radius = Math.min(w * 0.36, h * 0.34),
        a = t * 0.45;
      const sn = Math.sin(a),
        cs = Math.cos(a);
      const hStyle = g.createRadialGradient(cx, cy, 0, cx, cy, radius * 1.4);
      hStyle.addColorStop(0, this.selected.accent[1] + '11');
      hStyle.addColorStop(1, this.selected.accent[1] + '00');
      g.fillStyle = hStyle;
      g.fillRect(cx - radius * 1.4, cy - radius * 1.4, radius * 2.8, radius * 2.8);
      g.lineCap = 'round';
      for (const p of this.particles) {
        const x = p.x * cs - p.z * sn,
          z = p.x * sn + p.z * cs;
        const y = p.y * 0.94 - z * 0.34,
          depth = p.y * 0.34 + z * 0.94;
        const surge = (0.18 + p.seed * 0.5) * energy;
        const distance = 1 + surge * (0.45 + 0.68 * Math.sin(p.phase + t * 3.3 + z * 2));
        const scale = 3.6 / (3.6 - depth * distance);
        const px = cx + x * radius * distance * scale,
          py = cy + y * radius * distance * scale;
        const direction = Math.atan2(py - cy, px - cx) + Math.PI * 0.55;
        const length = (1.15 + p.seed * 3.2 + energy * 6.6) * scale;
        g.globalAlpha =
          (0.2 + 0.34 * (depth + 1) * 0.5 + energy * 0.17) *
          (this.selected.id === 'great-wave' ? 0.78 : 1);
        g.strokeStyle = this.selected.accent[p.tone];
        g.lineWidth = (0.64 + p.seed * 0.92 + energy * 0.67) * scale;
        g.beginPath();
        g.moveTo(px - Math.cos(direction) * length, py - Math.sin(direction) * length);
        g.quadraticCurveTo(
          px,
          py + length * 0.2,
          px + Math.cos(direction) * length,
          py + Math.sin(direction) * length,
        );
        g.stroke();
      }
      g.globalAlpha = 0.18 + energy * 0.3;
      g.lineWidth = 1.1 + energy * 0.87;
      g.strokeStyle = this.selected.accent[0];
      for (let i = 0; i < 3; i++) {
        g.beginPath();
        g.ellipse(
          cx,
          cy,
          radius * (1.16 + i * 0.12 + energy * 0.32),
          radius * (0.53 + i * 0.075 + energy * 0.24),
          -0.37,
          t * 0.27 + i * 0.43,
          t * 0.27 + i * 0.43 + 1.02 + energy * 0.47,
        );
        g.stroke();
      }
      g.globalAlpha = 1;
      return speed;
    }
  }
  window.GalleryArt = { artworks, ArtworkCanvas, speedForLevel };
})();
