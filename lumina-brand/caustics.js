/**
 * LUMINA Caustic Light & Water Refraction Engine
 * Calm, understated sunlit water ripples (gentle & non-intrusive).
 */
(function () {
  const prefersReducedMotion =
    window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  class CausticCanvas {
    constructor(canvas) {
      this.canvas = canvas;
      this.ctx = canvas.getContext('2d');
      this.mode = canvas.dataset.causticMode || 'soft'; // 'soft' | 'rich'
      this.time = Math.random() * 100;
      this.pointer = { x: 0.5, y: 0.5, active: false };
      this.width = 0;
      this.height = 0;
      this.rafId = null;
      this.isVisible = true;

      this.resize();
      this.bindEvents();
      if (prefersReducedMotion) {
        this.renderFrame();
      } else {
        this.loop();
      }
    }

    resize() {
      const rect = this.canvas.parentElement.getBoundingClientRect();
      const scale = this.mode === 'rich' ? 0.34 : 0.28;
      this.width = Math.max(180, Math.floor(rect.width * scale));
      this.height = Math.max(120, Math.floor(rect.height * scale));
      this.canvas.width = this.width;
      this.canvas.height = this.height;
    }

    bindEvents() {
      const parent = this.canvas.parentElement;
      window.addEventListener('resize', () => this.resize(), { passive: true });

      parent.addEventListener(
        'pointermove',
        (e) => {
          const rect = parent.getBoundingClientRect();
          this.pointer.x = (e.clientX - rect.left) / Math.max(1, rect.width);
          this.pointer.y = (e.clientY - rect.top) / Math.max(1, rect.height);
          this.pointer.active = true;
        },
        { passive: true }
      );

      parent.addEventListener(
        'pointerleave',
        () => {
          this.pointer.active = false;
        },
        { passive: true }
      );

      if ('IntersectionObserver' in window) {
        const observer = new IntersectionObserver(
          (entries) => {
            this.isVisible = entries[0].isIntersecting;
          },
          { threshold: 0.05 }
        );
        observer.observe(parent);
      }
    }

    renderFrame() {
      const { ctx, width, height, time, mode, pointer } = this;
      ctx.clearRect(0, 0, width, height);

      // Gentle, calm water-caustic glow pools
      const ribbonCount = mode === 'rich' ? 5 : 4;
      const baseAlpha = mode === 'rich' ? 0.17 : 0.12;

      const palettes = [
        { r: 185, g: 232, b: 242 }, // Glacial Aqua
        { r: 170, g: 228, b: 218 }, // Translucent Mint
        { r: 255, g: 246, b: 226 }, // Soft Sunlight Ivory
        { r: 198, g: 228, b: 196 }, // Botanical Sage Mist
      ];

      ctx.globalCompositeOperation = 'lighter';

      for (let i = 0; i < ribbonCount; i++) {
        const p = palettes[i % palettes.length];
        const phase = time * (0.32 + i * 0.06) + i * 1.5;
        const cx =
          width * (0.5 + 0.28 * Math.sin(phase * 0.55 + i)) +
          (pointer.active ? (pointer.x - 0.5) * width * 0.08 : 0);
        const cy =
          height * (0.5 + 0.24 * Math.cos(phase * 0.45 - i * 0.7)) +
          (pointer.active ? (pointer.y - 0.5) * height * 0.08 : 0);

        const rx = width * (0.38 + 0.09 * Math.sin(phase * 0.35 + i));
        const ry = height * (0.28 + 0.08 * Math.cos(phase * 0.4 + i));

        ctx.save();
        ctx.translate(cx, cy);
        ctx.rotate(Math.sin(phase * 0.2) * 0.45 + i * 0.5);

        const grad = ctx.createRadialGradient(0, 0, rx * 0.08, 0, 0, Math.max(rx, ry));
        grad.addColorStop(0, `rgba(${p.r}, ${p.g}, ${p.b}, ${baseAlpha * 1.15})`);
        grad.addColorStop(0.5, `rgba(${p.r}, ${p.g}, ${p.b}, ${baseAlpha * 0.5})`);
        grad.addColorStop(1, `rgba(${p.r}, ${p.g}, ${p.b}, 0)`);

        ctx.fillStyle = grad;
        ctx.scale(1, ry / Math.max(1, rx));
        ctx.beginPath();
        ctx.arc(0, 0, rx, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }

      // Serene slow-moving water-surface refraction lines
      const filamentCount = mode === 'rich' ? 4 : 2;
      for (let f = 0; f < filamentCount; f++) {
        const yBase = height * ((f + 0.9) / (filamentCount + 0.9));
        ctx.beginPath();
        for (let x = 0; x <= width; x += 10) {
          const nx = x / width;
          const wave =
            Math.sin(nx * 5.0 + time * 0.65 + f * 1.4) * (height * 0.042) +
            Math.cos(nx * 8.5 - time * 0.48 + f) * (height * 0.02);
          const pointerPull = pointer.active
            ? Math.exp(-Math.pow((nx - pointer.x) * 3.2, 2)) * (pointer.y - 0.5) * height * 0.08
            : 0;
          const py = yBase + wave + pointerPull;
          if (x === 0) ctx.moveTo(x, py);
          else ctx.lineTo(x, py);
        }

        const lineGrad = ctx.createLinearGradient(0, 0, width, 0);
        lineGrad.addColorStop(0, 'rgba(184, 222, 230, 0)');
        lineGrad.addColorStop(0.35, `rgba(255, 249, 234, ${mode === 'rich' ? 0.22 : 0.13})`);
        lineGrad.addColorStop(0.65, `rgba(182, 234, 230, ${mode === 'rich' ? 0.24 : 0.13})`);
        lineGrad.addColorStop(1, 'rgba(184, 222, 230, 0)');

        ctx.strokeStyle = lineGrad;
        ctx.lineWidth = mode === 'rich' ? 1.8 : 1.3;
        ctx.stroke();
      }

      ctx.globalCompositeOperation = 'source-over';
    }

    loop() {
      if (this.isVisible) {
        this.time += 0.0085;
        this.renderFrame();
      }
      this.rafId = requestAnimationFrame(() => this.loop());
    }
  }

  document.querySelectorAll('canvas[data-caustic-mode]').forEach((canvas) => {
    new CausticCanvas(canvas);
  });

  const nav = document.querySelector('.floating-nav');
  if (nav) {
    const onScroll = () => {
      nav.classList.toggle('scrolled', window.scrollY > 28);
    };
    window.addEventListener('scroll', onScroll, { passive: true });
    onScroll();
  }

  const revealEls = document.querySelectorAll('.reveal');
  if ('IntersectionObserver' in window && revealEls.length) {
    const revealObs = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) {
            entry.target.classList.add('is-visible');
            revealObs.unobserve(entry.target);
          }
        });
      },
      { threshold: 0.12, rootMargin: '0px 0px -30px 0px' }
    );
    revealEls.forEach((el) => revealObs.observe(el));
  } else {
    revealEls.forEach((el) => el.classList.add('is-visible'));
  }
})();
