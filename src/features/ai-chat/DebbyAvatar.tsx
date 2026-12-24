// Animated Debby avatar for the voice call screen. Lightweight inline SVG,
// no library and no external image. Head sways while listening, eyes blink,
// mouth moves while speaking, and a hand waves now and then. Motion stops
// for people who prefer reduced motion.
import type { CallPhase } from "./callVoice";

const CSS = `
.debby-avatar .head { transform-box: fill-box; transform-origin: 50% 85%; }
.debby-avatar .eyes { transform-box: fill-box; transform-origin: 50% 50%; animation: debby-blink 4.2s infinite; }
.debby-avatar .mouth { transform-box: fill-box; transform-origin: 50% 50%; }
.debby-avatar .arm { transform-box: fill-box; transform-origin: 15% 90%; transform: rotate(24deg); }
.debby-avatar[data-phase="listening"] .head { animation: debby-sway 3.2s ease-in-out infinite; }
.debby-avatar[data-phase="speaking"] .head { animation: debby-bob 0.9s ease-in-out infinite; }
.debby-avatar[data-phase="speaking"] .mouth { animation: debby-talk 0.36s ease-in-out infinite alternate; }
.debby-avatar[data-phase="thinking"] .head { animation: debby-think 2.6s ease-in-out infinite; }
.debby-avatar[data-phase="thinking"] .pupils { animation: debby-look 2.6s ease-in-out infinite; }
.debby-avatar[data-phase="listening"] .arm,
.debby-avatar[data-phase="speaking"] .arm { animation: debby-wave 9s ease-in-out infinite; }
@keyframes debby-blink { 0%, 92%, 100% { transform: scaleY(1); } 95% { transform: scaleY(0.08); } }
@keyframes debby-sway { 0%, 100% { transform: rotate(-3deg); } 50% { transform: rotate(3deg); } }
@keyframes debby-bob { 0%, 100% { transform: translateY(0) rotate(-1deg); } 50% { transform: translateY(2.5px) rotate(1deg); } }
@keyframes debby-talk { from { transform: scaleY(0.35); } to { transform: scaleY(1.25); } }
@keyframes debby-think { 0%, 100% { transform: rotate(0deg); } 50% { transform: rotate(-4deg) translateY(1px); } }
@keyframes debby-look { 0%, 100% { transform: translateX(0); } 40%, 70% { transform: translateX(2.4px); } }
@keyframes debby-wave {
  0%, 78%, 100% { transform: rotate(24deg); }
  84% { transform: rotate(-38deg); }
  88% { transform: rotate(-18deg); }
  92% { transform: rotate(-38deg); }
  96% { transform: rotate(24deg); }
}
@media (prefers-reduced-motion: reduce) {
  .debby-avatar .head, .debby-avatar .eyes, .debby-avatar .mouth,
  .debby-avatar .pupils, .debby-avatar .arm { animation: none !important; }
}
`;

export function DebbyAvatar({ phase }: { phase: CallPhase }) {
  return (
    <svg
      className="debby-avatar h-full w-full"
      data-phase={phase}
      viewBox="0 0 160 160"
      role="img"
      aria-label="Debby"
    >
      <style>{CSS}</style>
      {/* Shoulders and Fresh Green top */}
      <path d="M28 160c4-30 24-44 52-44s48 14 52 44Z" fill="#1E7A4F" />
      <path d="M62 122h36l-18 18Z" fill="#FFD3C0" />
      {/* Waving arm */}
      <g className="arm">
        <path d="M118 132c14-6 22-18 24-34" stroke="#8A5A3B" strokeWidth="13" strokeLinecap="round" fill="none" />
        <circle cx="143" cy="94" r="9" fill="#8A5A3B" />
        <path d="M138 86v-8M144 85v-9M150 87v-7" stroke="#8A5A3B" strokeWidth="4" strokeLinecap="round" />
      </g>
      <g className="head">
        {/* Hair */}
        <circle cx="80" cy="34" r="17" fill="#1c1410" />
        <path d="M42 82c-4-38 14-58 38-58s42 20 38 58c-1 12-6 20-12 24V66c0-14-12-24-26-24S54 52 54 66v40c-6-4-11-12-12-24Z" fill="#1c1410" />
        {/* Face */}
        <ellipse cx="80" cy="78" rx="31" ry="35" fill="#8A5A3B" />
        <circle cx="58" cy="92" r="6" fill="#a9714b" opacity="0.7" />
        <circle cx="102" cy="92" r="6" fill="#a9714b" opacity="0.7" />
        {/* Brows */}
        <path d="M60 70q7-4 13 0M87 70q7-4 13 0" stroke="#1c1410" strokeWidth="3" strokeLinecap="round" fill="none" />
        {/* Eyes */}
        <g className="eyes">
          <ellipse cx="67" cy="79" rx="6.5" ry="7" fill="#fff" />
          <ellipse cx="93" cy="79" rx="6.5" ry="7" fill="#fff" />
          <g className="pupils">
            <circle cx="67" cy="80" r="3.2" fill="#1c1410" />
            <circle cx="93" cy="80" r="3.2" fill="#1c1410" />
            <circle cx="68.2" cy="78.6" r="1.1" fill="#fff" />
            <circle cx="94.2" cy="78.6" r="1.1" fill="#fff" />
          </g>
        </g>
        {/* Nose and mouth */}
        <path d="M80 84q3 6 0 9" stroke="#6f4529" strokeWidth="2.5" strokeLinecap="round" fill="none" />
        <ellipse className="mouth" cx="80" cy="103" rx="8" ry="5" fill="#7a3527" />
        <path d="M72 101q8 4 16 0" stroke="#e8a08a" strokeWidth="2" strokeLinecap="round" fill="none" />
        {/* Headphones */}
        <path d="M44 78c0-30 16-46 36-46s36 16 36 46" stroke="#12261C" strokeWidth="7" fill="none" strokeLinecap="round" />
        <rect x="36" y="72" width="15" height="28" rx="7.5" fill="#12261C" />
        <rect x="109" y="72" width="15" height="28" rx="7.5" fill="#12261C" />
        <rect x="40" y="79" width="7" height="14" rx="3.5" fill="#1E7A4F" />
        <rect x="113" y="79" width="7" height="14" rx="3.5" fill="#1E7A4F" />
        <path d="M116 100q-2 14-20 16" stroke="#12261C" strokeWidth="4" strokeLinecap="round" fill="none" />
        <circle cx="94" cy="116" r="4" fill="#12261C" />
      </g>
    </svg>
  );
}
