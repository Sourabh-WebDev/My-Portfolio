'use client';

import { motion, useReducedMotion, useScroll, useSpring, useTransform } from 'framer-motion';

/**
 * Fixed, page-wide sky driven by scroll position:
 * golden hour (top of page) → sunset → dusk → starry night (footer).
 *
 * The sun sets behind a photo of Lucknow's Rumi Darwaza (sky cut out,
 * graded for sunset), which darkens along with the sky.
 *
 * Skies are stacked and faded in over one another, so scrolling only animates
 * opacity and transforms. Tones stay deep to keep the light text readable.
 */

const GATE = '/rumi-darwaza.webp';

const GOLDEN = 'linear-gradient(to bottom, #14182f 0%, #2c2342 40%, #5c3244 68%, #97502f 100%)';
const SUNSET = 'linear-gradient(to bottom, #130f2a 0%, #321a40 42%, #641f40 70%, #9c3527 100%)';
const DUSK = 'linear-gradient(to bottom, #0a0a1e 0%, #171332 48%, #2f1a42 78%, #4d2142 100%)';
const NIGHT = 'linear-gradient(to bottom, #04050d 0%, #080a18 55%, #0f1228 100%)';

// Fixed pseudo-random sequence so server and client render identical stars.
const STARS = (() => {
  let seed = 7;
  const next = () => (seed = (seed * 16807) % 2147483647) % 1000;
  return Array.from({ length: 90 }, () => ({
    x: next(),
    y: next() * 0.75,
    size: 1 + (next() % 3) * 0.5,
    opacity: 0.35 + (next() % 6) / 10,
  }));
})();

export function SunsetBackground() {
  const reduceMotion = useReducedMotion();
  const { scrollYProgress } = useScroll();
  const smoothed = useSpring(scrollYProgress, { stiffness: 80, damping: 25, mass: 0.5 });
  const progress = reduceMotion ? scrollYProgress : smoothed;

  const sunset = useTransform(progress, [0.05, 0.35], [0, 1]);
  const dusk = useTransform(progress, [0.4, 0.68], [0, 1]);
  const night = useTransform(progress, [0.68, 0.95], [0, 1]);
  const stars = useTransform(progress, [0.55, 0.9], [0, 1]);
  const gateShade = useTransform(progress, [0, 0.35, 0.68, 0.95], [0.25, 0.45, 0.68, 0.8]);
  const sunY = useTransform(progress, [0, 0.65], ['30vh', '100vh']);
  const sunOpacity = useTransform(progress, [0, 0.5, 0.68], [0.6, 0.6, 0]);

  return (
    <div className="fixed inset-0 -z-10 overflow-hidden pointer-events-none" aria-hidden="true">
      <div className="absolute inset-0" style={{ background: GOLDEN }} />
      <motion.div className="absolute inset-0" style={{ background: SUNSET, opacity: sunset }} />
      <motion.div className="absolute inset-0" style={{ background: DUSK, opacity: dusk }} />
      <motion.div className="absolute inset-0" style={{ background: NIGHT, opacity: night }} />

      <motion.div className="absolute inset-0" style={{ opacity: stars }}>
        {STARS.map((star, i) => (
          <span
            key={i}
            className="absolute rounded-full bg-white"
            style={{
              left: `${star.x / 10}%`,
              top: `${star.y / 10}%`,
              width: star.size,
              height: star.size,
              opacity: star.opacity,
            }}
          />
        ))}
      </motion.div>

      {/* Sun: glow and disc sink together behind the gate */}
      <motion.div
        className="absolute top-0 left-1/2 will-change-transform"
        style={{ y: sunY, opacity: sunOpacity }}
      >
        <div
          className="absolute size-[90vmin] -translate-x-1/2 -translate-y-1/2 rounded-full"
          style={{ background: 'radial-gradient(circle, rgba(255,140,66,0.4) 0%, rgba(255,94,77,0.14) 40%, transparent 70%)' }}
        />
        <div
          className="absolute size-[20vmin] -translate-x-1/2 -translate-y-1/2 rounded-full"
          style={{ background: 'linear-gradient(to bottom, #ffc46b 0%, #ff7a4d 60%, #e84a5f 100%)' }}
        />
      </motion.div>

      {/* Gate: fills the width on desktop, cropped to the central arch on phones */}
      <div className="absolute bottom-[3vh] left-1/2 aspect-[1368/595] h-[max(48vh,min(72vh,43.5vw))] -translate-x-1/2">
        <img src={GATE} alt="" className="size-full max-w-none" />
        <motion.div
          className="absolute inset-0 bg-[#0a0818]"
          style={{
            opacity: gateShade,
            maskImage: `url(${GATE})`,
            WebkitMaskImage: `url(${GATE})`,
            maskSize: '100% 100%',
            WebkitMaskSize: '100% 100%',
          }}
        />
      </div>

      {/* Ground */}
      <svg className="absolute inset-x-0 bottom-0 h-[7vh] w-full" viewBox="0 0 1440 70" preserveAspectRatio="none">
        <path fill="#0b0814" d="M0 30 C240 12 480 36 760 26 S1240 14 1440 28 V70 H0 Z" />
      </svg>

      {/* Scrim for text contrast */}
      <div className="absolute inset-0 bg-background/30" />
    </div>
  );
}
