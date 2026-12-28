/**
 * Link page: intro (loader, then cover, then card), stars, and the desktop extras.
 * An inline script in the page head sets the intro classes on <html> and starts the cover download.
 */

declare global {
  interface Window {
    linkCover: { url: string; fullUrl: string; request: Promise<Response> };
  }
}

const byId = <T extends HTMLElement>(id: string) => document.getElementById(id) as T;
const sleep = (ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms));
const random = (min: number, max: number) => min + Math.random() * (max - min);

const root = document.documentElement;
const card = byId('app');
const list = card.querySelector('ul')!;
const canvas = byId<HTMLCanvasElement>('starryCanvas');
const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)').matches;
// The styles show the HUD only on desktop, so the breakpoint is written once.
const desktop = getComputedStyle(document.querySelector('.hud')!).display !== 'none';

const repeat = root.classList.contains('is-repeat');
const LOADER_MIN = repeat ? 300 : 1200;
const LOADER_MAX = 3000;
const COVER_ALONE = repeat ? 900 : 2200; // the cover's fade plus a short hold
const CARD_OPENING = repeat ? 700 : 1400;

// ── Intro ──
const skipped = new Promise<void>((resolve) => {
  addEventListener('pointerdown', () => resolve(), { once: true });
  addEventListener('keydown', () => resolve(), { once: true });
});
const wait = (ms: number) => Promise.race([sleep(ms), skipped]);

let downloaded = 0; // 0 to 1

async function loadCover() {
  const { url, fullUrl, request } = window.linkCover;
  const response = await request;
  if (!response.ok || !response.body) throw new Error(`Cover: ${response.status}`);
  const total = Number(response.headers.get('content-length'));
  const reader = response.body.getReader();
  let received = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    received += value.length;
    if (total) downloaded = Math.min(0.99, received / total);
  }
  // Now in the HTTP cache, so this does not download it again.
  const image = byId<HTMLImageElement>('cover-image');
  image.src = url;
  await image.decode();
  downloaded = 1;

  // The portrait crop is too narrow once the phone is turned.
  if (url !== fullUrl) {
    matchMedia('(orientation: landscape)').addEventListener('change', () => (image.src = fullUrl), { once: true });
  }
}

const RING_LENGTH = 2 * Math.PI * 95;
const LOADER_MESSAGES = ['Initializing', 'Loading assets', 'Rendering world', 'Almost there'];
const milestones: [progress: number, color: string][] = [
  [0.25, 'rgba(180,230,255,0.9)'],
  [0.5, 'rgba(200,180,255,0.9)'],
  [0.75, 'rgba(255,220,160,0.9)'],
];
const loaderBar = byId('loader-bar');
const loaderPercent = byId('loader-percent');
const loaderLabel = byId('loader-label');
const ring = document.querySelector<SVGCircleElement>('#loader-ring-track')!;

function showProgress(p: number) {
  loaderPercent.textContent = String(Math.floor(p * 100));
  loaderPercent.style.textShadow = `0 0 ${p * 28}px rgba(255,255,255,${p * 0.6})`;
  loaderLabel.textContent = p === 1 ? 'Complete' : LOADER_MESSAGES[Math.floor(p * LOADER_MESSAGES.length)];
  loaderBar.style.width = `${p * 100}%`;
  ring.style.strokeDashoffset = String(RING_LENGTH * (1 - p));
  ring.style.filter = `drop-shadow(0 0 ${p * 14}px rgba(255,255,255,${0.25 + p * 0.45}))`;
  while (milestones.length && p >= milestones[0][0]) {
    ring.style.stroke = milestones.shift()![1];
    setTimeout(() => (ring.style.stroke = ''), 350);
  }
}

function runLoader() {
  const start = performance.now();
  let last = start;
  let progress = 0;
  return new Promise<void>((resolve) => {
    function frame(now: number) {
      // Glide towards the real progress, so download chunks do not make the number jump.
      const target = Math.min(downloaded, (now - start) / LOADER_MIN);
      progress += Math.max(0, target - progress) * (1 - Math.exp((last - now) / 120));
      if (target === 1 && progress > 0.99) progress = 1;
      last = now;
      showProgress(progress);
      if (progress === 1) resolve();
      else if (root.classList.contains('is-loading')) requestAnimationFrame(frame);
    }
    requestAnimationFrame(frame);
  });
}

async function intro() {
  const coverReady = loadCover();
  const loader = Promise.race([runLoader(), wait(LOADER_MAX)]);

  // Also runs after the card is open when the cover arrives late.
  Promise.all([coverReady, loader]).then(
    () => {
      root.classList.remove('is-coverless');
      if (!reducedMotion) startStars();
    },
    () => {}, // no cover: the dark background stays
  );

  await loader;
  root.classList.remove('is-loading');
  if (downloaded === 1) await wait(COVER_ALONE);
  root.classList.remove('is-closed');
}

// ── Stars and shooting stars ──
function startStars() {
  const ctx = canvas.getContext('2d')!;
  const resize = () => {
    canvas.width = innerWidth;
    canvas.height = innerHeight;
  };
  resize();
  addEventListener('resize', resize);

  // Speeds are in pixels per second.
  const stars = Array.from({ length: 150 }, () => ({
    x: random(0, canvas.width),
    y: random(0, canvas.height),
    size: random(0.5, 2),
    speed: random(6, 18),
    opacity: random(0.1, 0.4),
  }));
  const ANGLE = Math.PI / 5;
  let shooting: { x: number; y: number; length: number; speed: number; opacity: number } | null = null;
  let untilShooting = 0;
  let last = performance.now();

  function drawShooting(seconds: number) {
    if (!shooting) return;
    const { x, y, length, speed, opacity } = shooting;
    const tailX = x - Math.cos(ANGLE) * length;
    const tailY = y - Math.sin(ANGLE) * length;
    const gradient = ctx.createLinearGradient(x, y, tailX, tailY);
    gradient.addColorStop(0, `rgba(255, 255, 255, ${opacity})`);
    gradient.addColorStop(1, 'rgba(255, 255, 255, 0)');
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(tailX, tailY);
    ctx.strokeStyle = gradient;
    ctx.lineWidth = 1.5;
    ctx.stroke();
    shooting.x += Math.cos(ANGLE) * speed * seconds;
    shooting.y += Math.sin(ANGLE) * speed * seconds;
    shooting.opacity -= 1.1 * seconds;
    if (shooting.opacity <= 0) shooting = null;
  }

  function frame(now: number) {
    const seconds = Math.min(now - last, 50) / 1000; // no jump after a background tab returns
    last = now;
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    for (const star of stars) {
      ctx.beginPath();
      ctx.arc(star.x, star.y, star.size, 0, Math.PI * 2);
      ctx.fillStyle = `rgba(255, 255, 255, ${star.opacity})`;
      ctx.fill();
      star.y += star.speed * seconds;
      if (star.y > canvas.height) {
        star.y = 0;
        star.x = random(0, canvas.width);
        star.opacity = random(0.5, 1);
      }
    }
    untilShooting -= seconds;
    if (untilShooting <= 0) {
      untilShooting = random(2.5, 5);
      shooting = {
        x: random(0, canvas.width * 0.7),
        y: random(0, canvas.height * 0.4),
        length: random(60, 160),
        speed: random(240, 600),
        opacity: 1,
      };
    }
    drawShooting(seconds);
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);
}

/** Stars burst from the click, or from the link itself when it is opened with the keyboard. */
function startSparks() {
  const sparks = byId('sparks');
  list.addEventListener('click', (event) => {
    const link = (event.target as Element).closest('a');
    if (!link) return;
    const rect = link.getBoundingClientRect();
    const x = event.detail ? event.clientX : rect.left + rect.width / 2;
    const y = event.detail ? event.clientY : rect.top + rect.height / 2;
    sparks.style.transform = `translate(${x}px, ${y}px)`;
    const stars = [...sparks.children] as HTMLElement[];
    stars.forEach((star, i) => {
      const main = i === 0; // one large flash in the middle, the rest fly out
      const size = main ? 56 : random(8, 18);
      const angle = (i / (stars.length - 1)) * Math.PI * 2;
      const distance = main ? 0 : random(40, 80);
      const end = `translate(${Math.cos(angle) * distance}px, ${Math.sin(angle) * distance}px)`;
      Object.assign(star.style, { width: `${size}px`, height: `${size}px`, margin: `${-size / 2}px` });
      star.animate(
        [
          { opacity: 1, transform: 'translate(0, 0) scale(0.3)' },
          { opacity: 1, transform: `${end} scale(1)`, offset: 0.45 },
          { opacity: 0, transform: `${end} scale(0.2) rotate(45deg)` },
        ],
        { duration: main ? 350 : 700, easing: 'ease-out' },
      );
    });
  });
}

// ── Desktop: clock, selection and depth ──
function startClock() {
  const clock = byId('hud-clock');
  const format = new Intl.DateTimeFormat('en-GB', { timeZone: 'Asia/Taipei', hour: '2-digit', minute: '2-digit' });
  const update = () => (clock.textContent = format.format(new Date()));
  update();
  setInterval(update, 1000);
}

/** Hover and keyboard focus share one selected link. */
function startSelection() {
  const links = [...list.querySelectorAll('a')];
  const about = byId('about');
  const hint = about.textContent;
  let selected: HTMLAnchorElement | null = null;

  function select(link: HTMLAnchorElement | null) {
    if (link === selected) return;
    selected?.classList.remove('is-selected');
    link?.classList.add('is-selected');
    selected = link;
    about.textContent = link?.dataset.about ?? hint;
    about.animate({ opacity: [0, 1] }, { duration: 350, easing: 'ease-out' });
  }
  const focused = () => links.find((link) => link.matches(':focus-visible')) ?? null;

  for (const link of links) {
    link.addEventListener('mouseenter', () => select(link));
    link.addEventListener('focus', () => select(link));
  }
  list.addEventListener('mouseleave', () => select(focused()));
  list.addEventListener('focusout', (event) => {
    if (!list.contains(event.relatedTarget as Node | null)) select(null);
  });
  addEventListener('keydown', (event) => {
    if (event.key !== 'ArrowDown' && event.key !== 'ArrowUp') return;
    event.preventDefault();
    const step = event.key === 'ArrowDown' ? 1 : -1;
    const from = selected ? links.indexOf(selected) : step > 0 ? -1 : links.length;
    links[(from + step + links.length) % links.length].focus();
  });
  select(links.find((link) => link.matches(':hover')) ?? focused());
}

/** Cover and stars follow the pointer by different amounts. */
function startDepth() {
  const cover = byId('cover');
  const target = { x: 0, y: 0 }; // from -1 to 1
  const current = { ...target };
  let last = 0;
  let running = false;

  function frame(now: number) {
    const ease = 1 - Math.exp(-Math.min(now - last, 50) / 160);
    last = now;
    running = false;
    for (const key of ['x', 'y'] as const) {
      const delta = target[key] - current[key];
      current[key] += delta * ease;
      if (Math.abs(delta) > 0.001) running = true;
    }
    const { x, y } = current;
    cover.style.transform = `translate3d(${-10 * x}px, ${-10 * y}px, 0)`;
    canvas.style.transform = `translate3d(${-22 * x}px, ${-22 * y}px, 0)`;
    if (running) requestAnimationFrame(frame);
  }
  function follow(x: number, y: number) {
    Object.assign(target, { x, y });
    if (running) return;
    running = true;
    last = performance.now();
    requestAnimationFrame(frame);
  }

  addEventListener('pointermove', (event) =>
    follow((event.clientX / innerWidth) * 2 - 1, (event.clientY / innerHeight) * 2 - 1),
  );
  root.addEventListener('mouseleave', () => follow(0, 0));
}

async function start() {
  if (!reducedMotion) startSparks();
  if (!desktop) return intro();

  startClock();
  if (!reducedMotion) startDepth();
  await intro();
  await sleep(CARD_OPENING);
  startSelection();
}

start();

export {};
