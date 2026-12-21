import { motion, useReducedMotion } from 'framer-motion';

/**
 * Original futuristic culinary hero composition:
 * - Dramatic solid electric-yellow circular backdrop (#FFD600) on midnight black (#0D0D12)
 * - Stylized metallic chef's skillet pan with depth, rim highlight, and handle
 * - Levitating culinary ingredients (tomatoes, basil leaves, pepper rings, spice orbs, steam wisps)
 * - Respects prefers-reduced-motion
 */
export function HeroArtwork() {
  const prefersReducedMotion = useReducedMotion();

  const floatAnimation = (yOffset, duration, delay = 0) =>
    prefersReducedMotion
      ? {}
      : {
          animate: { y: [0, yOffset, 0] },
          transition: {
            duration,
            repeat: Infinity,
            ease: 'easeInOut',
            delay,
          },
        };

  return (
    <motion.div
      initial={prefersReducedMotion ? false : { opacity: 0, scale: 0.94 }}
      animate={{ opacity: 1, scale: 1 }}
      transition={{ duration: 0.7, ease: [0.16, 1, 0.3, 1] }}
      className="relative mx-auto flex aspect-square w-full max-w-[340px] sm:max-w-[420px] lg:max-w-[490px] items-center justify-center select-none"
      aria-label="Futuristic culinary composition featuring a metallic chef's pan and levitating fresh ingredients against an electric yellow circular backdrop"
      role="img"
    >
      {/* Subtle outer ambient halo */}
      <div
        className="pointer-events-none absolute inset-6 rounded-full bg-accent-primary/10 blur-3xl"
        aria-hidden="true"
      />

      <svg
        viewBox="0 0 520 520"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        className="relative z-10 h-full w-full drop-shadow-[0_28px_48px_rgba(0,0,0,0.75)]"
      >
        <defs>
          {/* Dramatic electric-yellow circular backdrop */}
          <radialGradient id="yellowDiscGrad" cx="42%" cy="35%" r="68%">
            <stop offset="0%" stopColor="#FFE44D" />
            <stop offset="65%" stopColor="#FFD600" />
            <stop offset="100%" stopColor="#E5BD00" />
          </radialGradient>

          {/* Metallic pan body gradient */}
          <linearGradient id="panBodyGrad" x1="90" y1="270" x2="390" y2="390" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#353642" />
            <stop offset="35%" stopColor="#1B1C24" />
            <stop offset="75%" stopColor="#101016" />
            <stop offset="100%" stopColor="#2A2B36" />
          </linearGradient>

          {/* Metallic pan rim */}
          <linearGradient id="panRimGrad" x1="110" y1="255" x2="390" y2="310" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#8F91A3" />
            <stop offset="45%" stopColor="#3D3F4D" />
            <stop offset="80%" stopColor="#D4D4DC" />
            <stop offset="100%" stopColor="#4A4C5C" />
          </linearGradient>

          {/* Pan interior */}
          <radialGradient id="panInteriorGrad" cx="50%" cy="45%" r="55%">
            <stop offset="0%" stopColor="#242530" />
            <stop offset="100%" stopColor="#0D0D12" />
          </radialGradient>

          {/* Handle gradient */}
          <linearGradient id="handleGrad" x1="360" y1="270" x2="495" y2="210" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#4A4C5A" />
            <stop offset="50%" stopColor="#24252E" />
            <stop offset="100%" stopColor="#121318" />
          </linearGradient>

          {/* Tomato gradient */}
          <radialGradient id="tomatoGrad" cx="35%" cy="30%" r="70%">
            <stop offset="0%" stopColor="#FF6B5B" />
            <stop offset="60%" stopColor="#E12D2D" />
            <stop offset="100%" stopColor="#8F1414" />
          </radialGradient>

          {/* Basil leaf gradient */}
          <linearGradient id="basilGrad" x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor="#4ADE80" />
            <stop offset="60%" stopColor="#16A34A" />
            <stop offset="100%" stopColor="#14532D" />
          </linearGradient>

          {/* Yellow pepper ring */}
          <linearGradient id="pepperGrad" x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor="#FEF08A" />
            <stop offset="100%" stopColor="#F59E0B" />
          </linearGradient>
        </defs>

        {/* Primary electric-yellow circular graphic */}
        <circle cx="260" cy="250" r="196" fill="url(#yellowDiscGrad)" />

        {/* Subtle geometric AI scan reticle ring */}
        <circle
          cx="260"
          cy="250"
          r="224"
          stroke="#FFD600"
          strokeOpacity="0.22"
          strokeWidth="1.5"
          strokeDasharray="6 10"
        />

        {/* Pan shadow on backdrop */}
        <ellipse cx="242" cy="378" rx="142" ry="26" fill="#0D0D12" fillOpacity="0.42" />

        {/* Chef's Pan Handle */}
        <g transform="rotate(-18 370 285)">
          <rect x="358" y="274" width="132" height="20" rx="10" fill="url(#handleGrad)" />
          <rect x="364" y="277" width="118" height="4" rx="2" fill="#FFFFFF" fillOpacity="0.22" />
          <circle cx="474" cy="284" r="4.5" fill="#0D0D12" stroke="#FFD600" strokeWidth="1.5" />
        </g>

        {/* Chef's Skillet Pan Body */}
        <path
          d="M106 286 C106 346, 165 374, 245 374 C325 374, 384 346, 384 286 Z"
          fill="url(#panBodyGrad)"
        />
        {/* Metallic Pan Rim & Interior */}
        <ellipse cx="245" cy="286" rx="142" ry="40" fill="url(#panRimGrad)" />
        <ellipse cx="245" cy="288" rx="131" ry="33" fill="url(#panInteriorGrad)" />
        <ellipse
          cx="245"
          cy="288"
          rx="126"
          ry="30"
          stroke="#FFFFFF"
          strokeOpacity="0.08"
          strokeWidth="1.5"
        />

        {/* Aromatic Steam Curves */}
        <motion.g
          {...floatAnimation(-8, 4.2, 0.2)}
          opacity="0.7"
        >
          <path
            d="M195 245 C186 222, 206 206, 196 184"
            stroke="#0D0D12"
            strokeOpacity="0.28"
            strokeWidth="3"
            strokeLinecap="round"
          />
          <path
            d="M250 238 C240 212, 264 192, 252 164"
            stroke="#0D0D12"
            strokeOpacity="0.24"
            strokeWidth="3.5"
            strokeLinecap="round"
          />
          <path
            d="M302 248 C294 226, 312 208, 304 188"
            stroke="#0D0D12"
            strokeOpacity="0.28"
            strokeWidth="2.5"
            strokeLinecap="round"
          />
        </motion.g>

        {/* Levitating Cherry Tomato 1 (Main, Left-Center) */}
        <motion.g {...floatAnimation(-10, 3.6, 0)}>
          <circle cx="176" cy="176" r="30" fill="url(#tomatoGrad)" />
          <ellipse cx="166" cy="164" rx="8" ry="5" transform="rotate(-25 166 164)" fill="#FFFFFF" fillOpacity="0.38" />
          {/* Tomato stem */}
          <path d="M176 146 L172 138 M176 146 L183 140 M176 146 L168 148 M176 146 L184 148" stroke="#166534" strokeWidth="3" strokeLinecap="round" />
        </motion.g>

        {/* Levitating Cherry Tomato 2 (Smaller, Right) */}
        <motion.g {...floatAnimation(-7, 3.1, 0.6)}>
          <circle cx="322" cy="196" r="21" fill="url(#tomatoGrad)" />
          <ellipse cx="315" cy="188" rx="5.5" ry="3.5" transform="rotate(-25 315 188)" fill="#FFFFFF" fillOpacity="0.35" />
          <path d="M322 175 L319 169 M322 175 L327 171" stroke="#166534" strokeWidth="2.5" strokeLinecap="round" />
        </motion.g>

        {/* Levitating Basil Leaf 1 (Top Center) */}
        <motion.g {...floatAnimation(-12, 4.0, 0.3)}>
          <path
            d="M248 112 C272 118, 286 144, 272 166 C256 172, 232 154, 234 128 C236 120, 242 114, 248 112 Z"
            fill="url(#basilGrad)"
          />
          <path d="M248 116 C256 134, 264 150, 270 163" stroke="#86EFAC" strokeOpacity="0.65" strokeWidth="1.8" strokeLinecap="round" />
        </motion.g>

        {/* Levitating Basil Leaf 2 (Lower Left) */}
        <motion.g {...floatAnimation(-8, 3.8, 0.9)}>
          <path
            d="M126 238 C144 226, 166 232, 174 252 C160 264, 138 262, 126 238 Z"
            fill="url(#basilGrad)"
          />
          <path d="M130 239 C145 244, 158 248, 170 251" stroke="#86EFAC" strokeOpacity="0.6" strokeWidth="1.5" strokeLinecap="round" />
        </motion.g>

        {/* Levitating Bell Pepper Ring */}
        <motion.g {...floatAnimation(-9, 3.4, 0.4)}>
          <path
            d="M262 204 C280 198, 296 208, 298 224 C300 242, 284 256, 266 254 C248 252, 240 236, 244 220 C246 210, 254 206, 262 204 Z"
            stroke="url(#pepperGrad)"
            strokeWidth="9"
            fill="none"
          />
          <circle cx="270" cy="228" r="14" stroke="#0D0D12" strokeOpacity="0.12" strokeWidth="2" />
        </motion.g>

        {/* Garlic Clove / Culinary Accent */}
        <motion.g {...floatAnimation(-6, 3.5, 0.7)}>
          <path
            d="M214 232 C222 220, 238 224, 240 240 C242 252, 226 258, 214 252 C208 248, 208 238, 214 232 Z"
            fill="#F4F4F5"
          />
          <path d="M222 226 C224 236, 224 246, 222 254" stroke="#D4D4D8" strokeWidth="1.5" strokeLinecap="round" />
        </motion.g>

        {/* Cracked Black Peppercorns & Spice Particles */}
        <circle cx="144" cy="142" r="4.5" fill="#18181F" />
        <circle cx="348" cy="152" r="5" fill="#18181F" />
        <circle cx="294" cy="126" r="3.5" fill="#18181F" />
        <circle cx="132" cy="204" r="3" fill="#18181F" />
        <circle cx="352" cy="236" r="4" fill="#18181F" />
        <circle cx="212" cy="134" r="3" fill="#FFFFFF" fillOpacity="0.85" />
        <circle cx="312" cy="264" r="2.5" fill="#FFFFFF" fillOpacity="0.7" />
      </svg>
    </motion.div>
  );
}
