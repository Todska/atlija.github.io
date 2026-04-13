/* ===================================================
   atlija.github.io — main.js
   =================================================== */

'use strict';

// ── Particle Canvas ──────────────────────────────────

(function initParticles() {
    const canvas = document.getElementById('particles');
    if (!canvas) return;
    const ctx = canvas.getContext('2d');

    const PARTICLE_COUNT = 70;
    const MAX_DIST = 130;
    const PARTICLE_COLOR = '126, 232, 250';

    let W, H, particles = [];

    function resize() {
        W = canvas.width  = window.innerWidth;
        H = canvas.height = window.innerHeight;
    }

    class Particle {
        constructor() { this.init(); }
        init() {
            this.x  = Math.random() * W;
            this.y  = Math.random() * H;
            this.vx = (Math.random() - 0.5) * 0.45;
            this.vy = (Math.random() - 0.5) * 0.45;
            this.r  = Math.random() * 1.4 + 0.4;
            this.a  = Math.random() * 0.35 + 0.08;
        }
        update() {
            this.x += this.vx;
            this.y += this.vy;
            if (this.x < 0 || this.x > W) this.vx *= -1;
            if (this.y < 0 || this.y > H) this.vy *= -1;
        }
        draw() {
            ctx.beginPath();
            ctx.arc(this.x, this.y, this.r, 0, Math.PI * 2);
            ctx.fillStyle = `rgba(${PARTICLE_COLOR}, ${this.a})`;
            ctx.fill();
        }
    }

    function build() {
        resize();
        particles = Array.from({ length: PARTICLE_COUNT }, () => new Particle());
    }

    function drawEdges() {
        for (let i = 0; i < particles.length; i++) {
            for (let j = i + 1; j < particles.length; j++) {
                const dx   = particles[i].x - particles[j].x;
                const dy   = particles[i].y - particles[j].y;
                const dist = Math.hypot(dx, dy);
                if (dist < MAX_DIST) {
                    ctx.beginPath();
                    ctx.moveTo(particles[i].x, particles[i].y);
                    ctx.lineTo(particles[j].x, particles[j].y);
                    ctx.strokeStyle = `rgba(${PARTICLE_COLOR}, ${(1 - dist / MAX_DIST) * 0.11})`;
                    ctx.lineWidth   = 1;
                    ctx.stroke();
                }
            }
        }
    }

    function loop() {
        ctx.clearRect(0, 0, W, H);
        particles.forEach(p => { p.update(); p.draw(); });
        drawEdges();
        requestAnimationFrame(loop);
    }

    build();
    loop();
    window.addEventListener('resize', resize, { passive: true });
}());


// ── Typewriter ───────────────────────────────────────

(function initTypewriter() {
    const el = document.getElementById('typewriter');
    if (!el) return;

    const words = ['Developer.', 'Builder.', 'Problem Solver.', 'Creator.'];
    let wi = 0, ci = 0, deleting = false;

    function tick() {
        const word = words[wi];
        el.textContent = word.slice(0, ci);

        let delay = deleting ? 55 : 95;

        if (!deleting && ci === word.length) {
            delay = 2200;
            deleting = true;
        } else if (deleting && ci === 0) {
            deleting = false;
            wi = (wi + 1) % words.length;
            delay = 320;
        } else {
            ci += deleting ? -1 : 1;
        }

        setTimeout(tick, delay);
    }

    // Kick off after hero animations complete
    setTimeout(tick, 1600);
}());


// ── Scroll Reveal ────────────────────────────────────

(function initReveal() {
    const items = document.querySelectorAll('.reveal');
    if (!items.length) return;

    const io = new IntersectionObserver((entries) => {
        entries.forEach(entry => {
            if (!entry.isIntersecting) return;

            const el  = entry.target;
            const siblings = Array.from(
                el.parentElement.querySelectorAll('.reveal:not(.visible)')
            );
            const idx = siblings.indexOf(el);

            setTimeout(() => el.classList.add('visible'), Math.max(0, idx) * 85);
            io.unobserve(el);
        });
    }, { threshold: 0.12, rootMargin: '0px 0px -48px 0px' });

    items.forEach(el => io.observe(el));
}());


// ── Navigation ───────────────────────────────────────

(function initNav() {
    const nav     = document.getElementById('nav');
    const toggle  = document.getElementById('navToggle');
    const menu    = document.getElementById('navLinks');
    const links   = menu ? menu.querySelectorAll('.nav__link') : [];
    const bars    = toggle ? toggle.querySelectorAll('span') : [];

    if (!nav) return;

    // Scroll: add .scrolled class + active link tracking
    const sections = Array.from(document.querySelectorAll('section[id]'));

    function onScroll() {
        if (window.scrollY > 40) {
            nav.classList.add('scrolled');
        } else {
            nav.classList.remove('scrolled');
        }

        let current = '';
        sections.forEach(sec => {
            if (window.scrollY >= sec.offsetTop - 110) current = sec.id;
        });
        links.forEach(link => {
            link.classList.toggle('active', link.getAttribute('href') === `#${current}`);
        });
    }

    window.addEventListener('scroll', onScroll, { passive: true });
    onScroll();

    // Mobile toggle
    function closeMenu() {
        menu.classList.remove('open');
        bars[0].style.transform = '';
        bars[1].style.opacity   = '';
        bars[2].style.transform = '';
    }

    if (toggle && menu) {
        toggle.addEventListener('click', () => {
            const isOpen = menu.classList.toggle('open');
            bars[0].style.transform = isOpen ? 'rotate(45deg) translateY(7px)'  : '';
            bars[1].style.opacity   = isOpen ? '0' : '';
            bars[2].style.transform = isOpen ? 'rotate(-45deg) translateY(-7px)' : '';
        });

        links.forEach(link => link.addEventListener('click', closeMenu));
    }
}());


// ── Count-up ─────────────────────────────────────────

(function initCountUp() {
    const card = document.querySelector('.about__card');
    if (!card) return;

    const io = new IntersectionObserver((entries) => {
        if (!entries[0].isIntersecting) return;
        io.unobserve(card);

        card.querySelectorAll('[data-count]').forEach(el => {
            const target = parseInt(el.dataset.count, 10);
            const STEPS  = 45;
            const DELAY  = 20;
            let step = 0;

            const timer = setInterval(() => {
                step++;
                el.textContent = Math.round(target * easeOut(step / STEPS));
                if (step >= STEPS) {
                    el.textContent = target;
                    clearInterval(timer);
                }
            }, DELAY);
        });
    }, { threshold: 0.6 });

    io.observe(card);

    function easeOut(t) { return 1 - Math.pow(1 - t, 3); }
}());
