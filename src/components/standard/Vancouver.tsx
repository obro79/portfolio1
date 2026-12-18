import { useEffect, useRef } from 'react';
import { profile } from '../../data/profile';
import Icon from '../Icon';

// Coordinates are in the artwork's native pixels, so the canvas and image scale together.
const WIDTH = 1280;
const HEIGHT = 721;
const FPS = 15;
const SWELL_RATE = 1.35;
const WAVE_RATE = 2.1;
const stars = [
  [136, 63], [193, 261], [249, 25], [329, 180], [408, 63], [497, 213],
  [536, 91], [627, 235], [676, 52], [883, 53], [946, 110], [1046, 144], [1172, 76],
];
const windows = [
  [238, 394], [286, 366], [300, 432], [333, 372], [355, 343], [415, 337],
  [705, 352], [741, 409], [780, 324], [822, 380], [990, 412], [1017, 400],
  [1050, 360], [1074, 392], [1104, 416],
];

// Follow the columns of reflected light below the quays, leaving the boat and pier clear.
const reflections = [
  [238, 496, 541], [289, 496, 567], [312, 495, 577], [355, 497, 599],
  [414, 496, 514], [443, 560, 605], [491, 497, 523], [520, 561, 633],
  [550, 495, 527], [611, 497, 614], [657, 494, 633], [704, 500, 597],
  [755, 495, 645], [818, 509, 605], [872, 509, 608], [896, 507, 624],
  [927, 507, 594], [978, 511, 588], [1031, 495, 544],
];

// Boost only the moving pixels. Canvas ignores alpha values above 1.
function motionOpacity(alpha: number) {
  return Math.min(1, alpha * 1.1);
}

function drawFerry(ctx: CanvasRenderingContext2D, artwork: HTMLImageElement, ferry: Path2D, time: number) {
  if (!artwork.complete || !artwork.naturalWidth) return;

  // Ride the same two swells as the water. Three native pixels are about one on screen.
  const rise = 2.6 * Math.sin(time * SWELL_RATE) + 0.65 * Math.sin(time * WAVE_RATE);
  ctx.save();
  ctx.globalAlpha = 1;
  ctx.fillStyle = '#021f39';
  ctx.fill(ferry);
  // The first red reflection follows the hull more gently, leaving the wake in place.
  ctx.drawImage(artwork, 407, 555, 81, 9, 407, 555 - rise * 0.4, 81, 9);
  ctx.translate(0, -rise);
  ctx.clip(ferry);
  ctx.drawImage(artwork, 0, 0);
  ctx.restore();
}

function drawShootingStar(ctx: CanvasRenderingContext2D, time: number) {
  // Cover the painted streak only while the animated sky is visible.
  ctx.globalAlpha = 1;
  ctx.strokeStyle = '#051321';
  ctx.lineWidth = 12;
  ctx.beginPath();
  ctx.moveTo(408, 162);
  ctx.lineTo(495, 114);
  ctx.stroke();

  // A brief pass two seconds after arrival, then every 15 seconds.
  const progress = ((time - 2) % 15) / 1.5;
  if (progress < 0 || progress > 1) return;
  const brightness = Math.min(1, progress * 5, (1 - progress) * 3);
  const x = Math.round(536 - 198 * progress);
  const y = Math.round(91 + 110 * progress);
  ctx.fillStyle = '#85f1ff';
  for (let i = 1; i < 22; i++) {
    ctx.globalAlpha = motionOpacity(brightness * (1 - i / 22) ** 1.5);
    ctx.fillRect(x + Math.round(i * 3.6), y - i * 2, 4, 3);
  }
  ctx.fillStyle = '#e5ffff';
  ctx.globalAlpha = motionOpacity(brightness);
  ctx.fillRect(x - 1, y - 1, 5, 5);
}

function drawLights(ctx: CanvasRenderingContext2D, time: number) {
  ctx.clearRect(0, 0, WIDTH, HEIGHT);
  drawShootingStar(ctx, time);

  stars.forEach(([x, y], i) => {
    const glint = (0.5 + 0.5 * Math.sin(time * (1 + i % 4 * 0.19) + i * 2.4)) ** 4;
    const reach = Math.round(3 + glint * 8);
    ctx.fillStyle = '#d1ffff';
    ctx.globalAlpha = motionOpacity(glint * 0.8);
    ctx.fillRect(x - reach, y - 1, reach * 2, 2);
    ctx.fillRect(x - 1, y - reach, 2, reach * 2);
    ctx.fillRect(x - 2, y - 2, 4, 4);
  });

  windows.forEach(([x, y], i) => {
    const light = Math.sin(time * (0.49 + i % 5 * 0.1) + i * 2.1);
    ctx.fillStyle = light > 0 ? '#fff2b6' : '#092844';
    ctx.globalAlpha = motionOpacity(Math.abs(light) ** 3 * 0.79);
    ctx.fillRect(x - 2, y - 2, 5, 5);
  });

  // The crests travel across adjacent reflections together. Nearer ripples are wider.
  reflections.forEach(([x, top, end], i) => {
    for (let y = top; y < end; y += 7) {
      const depth = (y - top) / (end - top);
      const wave = Math.sin(x * 0.036 + y * 0.29 - time * WAVE_RATE);
      const swell = Math.sin(y * 0.16 - x * 0.017 + time * SWELL_RATE);
      const brightness = wave * 0.6 + swell * 0.4;
      const length = Math.round(7 + depth * 13 + 8 * Math.abs(brightness));
      const offset = Math.round((wave - swell) * (5 + depth * 6));
      ctx.fillStyle = brightness < 0 ? '#031224' : i % 3 === 0 ? '#9effff' : '#ffce83';
      ctx.globalAlpha = motionOpacity(Math.abs(brightness) ** 2 * (0.64 - depth * 0.42));
      ctx.fillRect(x + offset - (length >> 1), y, length, 3);
    }
  });
}

export default function Vancouver() {
  const image = useRef<HTMLImageElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const time = useRef(0);

  useEffect(() => {
    const artwork = image.current;
    const surface = canvas.current;
    const ctx = surface?.getContext('2d');
    if (!artwork || !surface || !ctx) return;

    // Trace the painted lamp, cabin and hull once, keeping the surrounding water still.
    const ferry = new Path2D(
      'M445 519V510H456V519H469L474 524H481V529H479V536H487V548L482 552H416L407 542V536H421V529H419V524H429L434 519Z'
    );
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)');
    let visible = false;
    let timer: number | undefined;
    const sync = () => {
      window.clearInterval(timer);
      if (reduced.matches) ctx.clearRect(0, 0, WIDTH, HEIGHT);
      if (reduced.matches || document.hidden || !visible) return;
      timer = window.setInterval(() => {
        time.current += 1 / FPS;
        drawLights(ctx, time.current);
        drawFerry(ctx, artwork, ferry, time.current);
      }, 1000 / FPS);
    };
    const observer = new IntersectionObserver(([entry]) => {
      visible = entry.isIntersecting;
      sync();
    });
    observer.observe(surface);
    reduced.addEventListener('change', sync);
    document.addEventListener('visibilitychange', sync);
    sync();
    return () => {
      window.clearInterval(timer);
      observer.disconnect();
      reduced.removeEventListener('change', sync);
      document.removeEventListener('visibilitychange', sync);
    };
  }, []);

  return (
    <figure className="vancouver">
      <div className="harbour">
        <img
          ref={image}
          src="/vancouver.webp"
          alt="Moonlit Vancouver in pixel art, with BC Place, Science World and Lions Gate Bridge in the distance"
          width={WIDTH} height={HEIGHT} fetchPriority="high"
        />
        <canvas ref={canvas} width={WIDTH} height={HEIGHT} aria-hidden="true" />
      </div>
      <figcaption>
        <Icon name="pin" size={15} /> {profile.location}
      </figcaption>
    </figure>
  );
}
