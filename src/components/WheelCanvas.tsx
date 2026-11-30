import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { WHEEL_PALETTES, WheelSlot, SpinSpeed, SpinSoundStyle } from '../types/wheel';
import { cryptoRandomFloat, getContrastTextColor } from '../utils/formatters';
import { soundEngine } from '../utils/sound';

interface WheelCanvasProps {
  slots: WheelSlot[];
  paletteId: string;
  spinDurationSec: number;
  spinSpeed: SpinSpeed;
  spinSoundEnabled: boolean;
  spinSoundStyle: SpinSoundStyle;
  isSpinning: boolean;
  onSpinStart?: () => boolean | void;
  onSpinComplete: (winnerSlot: WheelSlot, winnerColor: string) => void;
  size?: number;
  interactive?: boolean;
  externalSpinTrigger?: number;
  showCenterButton?: boolean;
  populatedSlotIds?: string[];
}

const DEWDROP_LIGHT_COUNT = 24;
const LEAF_PAIR_COUNT = 24;
const FLOWER_COUNT = 12;

const WREATH_FLOWER_THEMES = [
  { petal: '#F472B6', inner: '#FBCFE8', center: '#F59E0B' }, // Hồng đào
  { petal: '#FACC15', inner: '#FEF08A', center: '#D97706' }, // Mai vàng
  { petal: '#FFFBEB', inner: '#FEF3C7', center: '#F59E0B' }, // Cúc trắng
  { petal: '#FB7185', inner: '#FECDD3', center: '#FBBF24' }, // San hô
  { petal: '#38BDF8', inner: '#BAE6FD', center: '#F59E0B' }, // Lưu ly xanh
  { petal: '#C084FC', inner: '#E9D5FF', center: '#FBBF24' }, // Oải hương
];

const SLICE_PETAL_THEMES = [
  {
    outerPetal: '#FF3E83', // Hồng sen rực rỡ
    innerPetal: '#FFE4F2',
    bud: '#FACC15',
    pearlA: '#38BDF8',
    pearlB: '#FDE047',
    pearlC: '#C084FC',
    stamen: '#F59E0B',
    veilTint: '#FBCFE8',
  },
  {
    outerPetal: '#FACC15', // Vàng mai rạng rỡ
    innerPetal: '#FFF7ED',
    bud: '#FB7185',
    pearlA: '#EC4899',
    pearlB: '#34D399',
    pearlC: '#38BDF8',
    stamen: '#EA580C',
    veilTint: '#FEF08A',
  },
  {
    outerPetal: '#A855F7', // Tím oải hương nổi bật
    innerPetal: '#FAE8FF',
    bud: '#38BDF8',
    pearlA: '#FACC15',
    pearlB: '#FB7185',
    pearlC: '#4ADE80',
    stamen: '#F59E0B',
    veilTint: '#E9D5FF',
  },
  {
    outerPetal: '#06B6D4', // Xanh ngọc bích tươi
    innerPetal: '#ECFEFF',
    bud: '#FF4D8D',
    pearlA: '#FDE047',
    pearlB: '#C084FC',
    pearlC: '#FB7185',
    stamen: '#F97316',
    veilTint: '#BAE6FD',
  },
  {
    outerPetal: '#FB7185', // San hô tươi tắn
    innerPetal: '#FEF3C7',
    bud: '#A855F7',
    pearlA: '#4ADE80',
    pearlB: '#FDE047',
    pearlC: '#38BDF8',
    stamen: '#D97706',
    veilTint: '#FECDD3',
  },
  {
    outerPetal: '#10B981', // Lục bảo rực sáng
    innerPetal: '#FEF9C3',
    bud: '#F43F5E',
    pearlA: '#FB7185',
    pearlB: '#38BDF8',
    pearlC: '#FACC15',
    stamen: '#F59E0B',
    veilTint: '#A7F3D0',
  },
];

function hexToRgb(hex: string): [number, number, number] {
  const clean = hex.replace('#', '');
  const full = clean.length === 3 ? clean.split('').map((c) => c + c).join('') : clean;
  const num = parseInt(full, 16);
  if (Number.isNaN(num)) return [128, 128, 128];
  return [(num >> 16) & 255, (num >> 8) & 255, num & 255];
}

function pickContrastingPetalTheme(sliceHex: string, index: number) {
  const [sr, sg, sb] = hexToRgb(sliceHex);
  let bestTheme = SLICE_PETAL_THEMES[index % SLICE_PETAL_THEMES.length];
  let bestIndex = index % SLICE_PETAL_THEMES.length;
  let bestScore = -1;
  for (let offset = 0; offset < SLICE_PETAL_THEMES.length; offset++) {
    const candidateIdx = (index + offset) % SLICE_PETAL_THEMES.length;
    const candidate = SLICE_PETAL_THEMES[candidateIdx];
    const [pr, pg, pb] = hexToRgb(candidate.outerPetal);
    const dist = Math.hypot(sr - pr, sg - pg, sb - pb);
    if (dist > bestScore) {
      bestScore = dist;
      bestTheme = candidate;
      bestIndex = candidateIdx;
    }
    if (dist >= 195) break;
  }
  return { ...bestTheme, themeIndex: bestIndex };
}

function polarToCartesian(cx: number, cy: number, r: number, angleFromTopDeg: number) {
  const rad = ((angleFromTopDeg - 90) * Math.PI) / 180;
  return {
    x: cx + r * Math.cos(rad),
    y: cy + r * Math.sin(rad),
  };
}

function describeSlicePath(cx: number, cy: number, r: number, startDeg: number, endDeg: number): string {
  const start = polarToCartesian(cx, cy, r, startDeg);
  const end = polarToCartesian(cx, cy, r, endDeg);
  const largeArcFlag = endDeg - startDeg <= 180 ? '0' : '1';
  return `M ${cx} ${cy} L ${start.x.toFixed(3)} ${start.y.toFixed(3)} A ${r} ${r} 0 ${largeArcFlag} 1 ${end.x.toFixed(3)} ${end.y.toFixed(3)} Z`;
}

function describeArcPath(cx: number, cy: number, r: number, startDeg: number, endDeg: number): string {
  const start = polarToCartesian(cx, cy, r, startDeg);
  const end = polarToCartesian(cx, cy, r, endDeg);
  const largeArcFlag = endDeg - startDeg <= 180 ? '0' : '1';
  return `M ${start.x.toFixed(3)} ${start.y.toFixed(3)} A ${r} ${r} 0 ${largeArcFlag} 1 ${end.x.toFixed(3)} ${end.y.toFixed(3)}`;
}

function describePetalVeilPath(
  cx: number,
  cy: number,
  innerR: number,
  outerR: number,
  midDeg: number,
  halfAngleDeg: number
): string {
  const pInner = polarToCartesian(cx, cy, innerR, midDeg);
  const pLeft = polarToCartesian(cx, cy, outerR - 14, midDeg - halfAngleDeg);
  const pTip = polarToCartesian(cx, cy, outerR, midDeg);
  const pRight = polarToCartesian(cx, cy, outerR - 14, midDeg + halfAngleDeg);
  return `M ${pInner.x.toFixed(2)} ${pInner.y.toFixed(2)} Q ${pLeft.x.toFixed(2)} ${pLeft.y.toFixed(2)} ${pTip.x.toFixed(2)} ${pTip.y.toFixed(2)} Q ${pRight.x.toFixed(2)} ${pRight.y.toFixed(2)} ${pInner.x.toFixed(2)} ${pInner.y.toFixed(2)} Z`;
}

function describeFramedPetalPath(
  cx: number,
  cy: number,
  innerR: number,
  outerR: number,
  startDeg: number,
  endDeg: number,
  padDeg: number
): string {
  const sDeg = startDeg + padDeg;
  const eDeg = endDeg - padDeg;
  if (eDeg <= sDeg) {
    return describeArcPath(cx, cy, outerR, startDeg, endDeg);
  }
  const innerStart = polarToCartesian(cx, cy, innerR, sDeg);
  const outerStart = polarToCartesian(cx, cy, outerR, sDeg);
  const outerEnd = polarToCartesian(cx, cy, outerR, eDeg);
  const innerEnd = polarToCartesian(cx, cy, innerR, eDeg);
  const largeArc = eDeg - sDeg <= 180 ? '0' : '1';
  return `M ${innerStart.x.toFixed(2)} ${innerStart.y.toFixed(2)} L ${outerStart.x.toFixed(2)} ${outerStart.y.toFixed(2)} A ${outerR} ${outerR} 0 ${largeArc} 1 ${outerEnd.x.toFixed(2)} ${outerEnd.y.toFixed(2)} L ${innerEnd.x.toFixed(2)} ${innerEnd.y.toFixed(2)} A ${innerR} ${innerR} 0 ${largeArc} 0 ${innerStart.x.toFixed(2)} ${innerStart.y.toFixed(2)} Z`;
}

function spinEasing(t: number): number {
  const t0 = 0.12;
  const b = 1 / (Math.pow(1 - t0, 3) * (1 + t0));
  const a = (2 * b * Math.pow(1 - t0, 3)) / t0;
  if (t <= 0) return 0;
  if (t >= 1) return 1;
  if (t <= t0) {
    return a * t * t;
  }
  return 1 - b * Math.pow(1 - t, 4);
}

function renderPinkLotus(x: number, y: number, rotDeg: number, scale: number) {
  return (
    <g transform={`translate(${x.toFixed(2)}, ${y.toFixed(2)}) rotate(${rotDeg}) scale(${scale})`}>
      {/* Back upper-left, center, and upper-right petals */}
      <path
        d="M -2 4 C -14 0, -21 -8, -19 -14 C -11 -13, -4 -6, -1 2 Z"
        fill="url(#lotusPinkBack)"
        stroke="#FFFFFF"
        strokeWidth="0.9"
      />
      <path
        d="M 2 4 C 14 0, 21 -8, 19 -14 C 11 -13, 4 -6, 1 2 Z"
        fill="url(#lotusPinkBack)"
        stroke="#FFFFFF"
        strokeWidth="0.9"
      />
      <path
        d="M -5 1 C -9 -8, -6 -16, -2 -19 C 3 -15, 6 -8, 4 1 Z"
        fill="url(#lotusPinkFront)"
        stroke="#FFFFFF"
        strokeWidth="0.9"
      />
      <path
        d="M -1 2 C 0 -7, 3 -15, 7 -18 C 11 -12, 9 -4, 3 2 Z"
        fill="url(#lotusPinkFront)"
        stroke="#FFFFFF"
        strokeWidth="0.9"
      />

      {/* Golden yellow lotus seedpod (Đài sen vàng) */}
      <path d="M -4.2 2 L -5.4 -4.2 L 5.4 -4.2 L 4.2 2 Z" fill="#FACC15" />
      <ellipse cx="0" cy="-4.3" rx="5.4" ry="2.4" fill="#FEF08A" stroke="#CA8A04" strokeWidth="0.65" />
      <circle cx="-2.4" cy="-4.3" r="0.65" fill="#D97706" />
      <circle cx="0" cy="-4.6" r="0.65" fill="#D97706" />
      <circle cx="2.4" cy="-4.3" r="0.65" fill="#D97706" />
      <circle cx="-1.2" cy="-3.5" r="0.6" fill="#D97706" />
      <circle cx="1.2" cy="-3.5" r="0.6" fill="#D97706" />

      {/* Outer spreading left & right petals */}
      <path
        d="M -3 6 C -15 7, -23 2, -23 -3 C -15 -4, -7 0, -2 5 Z"
        fill="url(#lotusPinkFront)"
        stroke="#FFFFFF"
        strokeWidth="0.9"
      />
      <path
        d="M 3 6 C 15 7, 23 2, 23 -3 C 15 -4, 7 0, 2 5 Z"
        fill="url(#lotusPinkFront)"
        stroke="#FFFFFF"
        strokeWidth="0.9"
      />

      {/* Inner cupped front petals */}
      <path
        d="M -2 5 C -8 2, -9 -6, -4 -10 C 1 -6, 2 1, 0 5 Z"
        fill="url(#lotusPinkFront)"
        stroke="#FFFFFF"
        strokeWidth="0.85"
      />
      <path
        d="M 0 5 C 1 -2, 6 -8, 11 -10 C 12 -3, 8 3, 2 6 Z"
        fill="url(#lotusPinkFront)"
        stroke="#FFFFFF"
        strokeWidth="0.85"
      />

      {/* Lower front cupped & base petals */}
      <path
        d="M -2 5 C -6 10, -12 11, -15 8 C -11 4, -6 3, -2 5 Z"
        fill="url(#lotusPinkBack)"
        stroke="#FFFFFF"
        strokeWidth="0.8"
      />
      <path
        d="M 1 5 C 4 11, 11 12, 15 9 C 12 4, 6 3, 1 5 Z"
        fill="url(#lotusPinkBack)"
        stroke="#FFFFFF"
        strokeWidth="0.8"
      />
      <path
        d="M -5 4 C -11 7, -6 13, 0 14 C 6 13, 7 7, 1 4 Z"
        fill="url(#lotusPinkFront)"
        stroke="#FFFFFF"
        strokeWidth="0.9"
      />
    </g>
  );
}

function renderBlueLotus(x: number, y: number, rotDeg: number, scale: number) {
  return (
    <g transform={`translate(${x.toFixed(2)}, ${y.toFixed(2)}) rotate(${rotDeg}) scale(${scale})`}>
      {/* Lower horizontal base petals */}
      <path
        d="M 0 4 C -7 4, -14 3, -17 1 C -12 -1, -5 0, 0 4 Z"
        fill="url(#lotusBluePetal)"
        fillOpacity="0.62"
        stroke="#FFFFFF"
        strokeOpacity="0.72"
        strokeWidth="0.65"
      />
      <path
        d="M 0 4 C 7 4, 14 3, 17 1 C 12 -1, 5 0, 0 4 Z"
        fill="url(#lotusBluePetal)"
        fillOpacity="0.62"
        stroke="#FFFFFF"
        strokeOpacity="0.72"
        strokeWidth="0.65"
      />
      {/* Wide spreading middle side petals */}
      <path
        d="M 0 4 C -11 3, -18 -2, -21 -8 C -13 -8, -5 -3, 0 4 Z"
        fill="url(#lotusBluePetal)"
        fillOpacity="0.64"
        stroke="#FFFFFF"
        strokeOpacity="0.75"
        strokeWidth="0.7"
      />
      <path
        d="M 0 4 C 11 3, 18 -2, 21 -8 C 13 -8, 5 -3, 0 4 Z"
        fill="url(#lotusBluePetal)"
        fillOpacity="0.64"
        stroke="#FFFFFF"
        strokeOpacity="0.75"
        strokeWidth="0.7"
      />
      {/* Upper-side pointed petals */}
      <path
        d="M 0 4 C -10 -1, -13 -9, -12 -16 C -6 -12, -2 -5, 0 4 Z"
        fill="url(#lotusBluePetal)"
        fillOpacity="0.68"
        stroke="#FFFFFF"
        strokeOpacity="0.78"
        strokeWidth="0.7"
      />
      <path
        d="M 0 4 C 10 -1, 13 -9, 12 -16 C 6 -12, 2 -5, 0 4 Z"
        fill="url(#lotusBluePetal)"
        fillOpacity="0.68"
        stroke="#FFFFFF"
        strokeOpacity="0.78"
        strokeWidth="0.7"
      />
      {/* Inner overlapping cupped petals */}
      <path
        d="M 0 4 C -6 -2, -7 -9, -4 -14 C 0 -9, 2 -3, 0 4 Z"
        fill="url(#lotusBlueDeep)"
        fillOpacity="0.66"
        stroke="#FFFFFF"
        strokeOpacity="0.72"
        strokeWidth="0.65"
      />
      <path
        d="M 0 4 C 6 -2, 7 -9, 4 -14 C 0 -9, -2 -3, 0 4 Z"
        fill="url(#lotusBlueDeep)"
        fillOpacity="0.66"
        stroke="#FFFFFF"
        strokeOpacity="0.72"
        strokeWidth="0.65"
      />
      {/* Tall pointed center petal */}
      <path
        d="M 0 4 C -6 -3, -6 -12, 0 -19 C 6 -12, 6 -3, 0 4 Z"
        fill="url(#lotusBluePetal)"
        fillOpacity="0.72"
        stroke="#FFFFFF"
        strokeOpacity="0.85"
        strokeWidth="0.75"
      />
    </g>
  );
}

export const WheelCanvas: React.FC<WheelCanvasProps> = ({
  slots,
  paletteId,
  spinDurationSec,
  spinSpeed,
  spinSoundEnabled,
  spinSoundStyle,
  isSpinning,
  onSpinStart,
  onSpinComplete,
  size = 510,
  interactive = true,
  externalSpinTrigger = 0,
  showCenterButton = true,
  populatedSlotIds = [],
}) => {
  const wheelGroupRef = useRef<SVGGElement>(null);
  const pointerRef = useRef<SVGGElement>(null);
  const rotationRef = useRef<number>(0);
  const rafRef = useRef<number | null>(null);
  const lastTriggerRef = useRef<number>(externalSpinTrigger);
  const [pointerBounce, setPointerBounce] = useState(false);
  const [bulbPhase, setBulbPhase] = useState(0);

  const populatedSet = useMemo(() => new Set(populatedSlotIds), [populatedSlotIds]);

  const palette = useMemo(
    () => WHEEL_PALETTES.find((p) => p.id === paletteId) || WHEEL_PALETTES[0],
    [paletteId]
  );

  const resolvedSlots = useMemo(() => {
    const count = slots.length;
    return slots.map((slot, index) => {
      let color = slot.color || palette.colors[index % palette.colors.length];
      if (!slot.color && index === count - 1 && count > 1 && color === palette.colors[0]) {
        color = palette.colors[(index + 1) % palette.colors.length];
      }
      return {
        ...slot,
        resolvedColor: color,
        textColor: getContrastTextColor(color),
      };
    });
  }, [slots, palette]);

  useEffect(() => {
    if (!interactive && !isSpinning) return;
    const intervalMs = isSpinning ? 85 : 700;
    const timer = window.setInterval(() => {
      setBulbPhase((p) => (p + 1) % 4);
    }, intervalMs);
    return () => window.clearInterval(timer);
  }, [interactive, isSpinning]);

  useEffect(() => {
    return () => {
      if (rafRef.current !== null) {
        cancelAnimationFrame(rafRef.current);
      }
    };
  }, []);

  useEffect(() => {
    if (wheelGroupRef.current) {
      wheelGroupRef.current.setAttribute('transform', `rotate(${rotationRef.current} 300 300)`);
    }
  }, [resolvedSlots]);

  const computeWinnerAtAngle = useCallback(
    (angleDeg: number) => {
      const n = resolvedSlots.length;
      if (n === 0) return null;
      if (n === 1) return resolvedSlots[0];
      const delta = 360 / n;
      const normalized = ((angleDeg % 360) + 360) % 360;
      const localAngleAtTopPointer = ((360 - normalized) % 360 + 360) % 360;
      const index = Math.min(n - 1, Math.floor(localAngleAtTopPointer / delta));
      return resolvedSlots[index];
    },
    [resolvedSlots]
  );

  const startSpin = useCallback(() => {
    if (!interactive || isSpinning || resolvedSlots.length === 0) return;

    if (onSpinStart) {
      const allowed = onSpinStart();
      if (allowed === false) return;
    }

    const n = resolvedSlots.length;
    const delta = 360 / n;

    const randAngle = cryptoRandomFloat() * 360;
    const randTurnsExtra = cryptoRandomFloat() * 3;
    const baseTurns = spinSpeed === 'slow' ? 4 : spinSpeed === 'fast' ? 11 : 7;
    const totalFullTurns = Math.floor(baseTurns + randTurnsExtra);

    const startAngle = rotationRef.current;
    let targetAngle = startAngle + totalFullTurns * 360 + randAngle;

    if (n > 1) {
      const normalized = ((targetAngle % 360) + 360) % 360;
      const localAtTop = ((360 - normalized) % 360 + 360) % 360;
      const remainder = localAtTop % delta;
      if (remainder < 0.8 || delta - remainder < 0.8) {
        targetAngle += remainder < 0.8 ? 1.4 : -1.4;
      }
    }

    const totalDelta = targetAngle - startAngle;
    const durationMs = Math.max(2000, Math.min(12000, spinDurationSec * 1000));
    const startTime = performance.now();

    let lastSliceIdx = -1;
    let pointerTimeout: number | null = null;

    const animate = (now: number) => {
      const elapsed = now - startTime;
      const progress = Math.min(1, elapsed / durationMs);
      const eased = spinEasing(progress);
      const currentAngle = startAngle + totalDelta * eased;

      rotationRef.current = currentAngle;
      if (wheelGroupRef.current) {
        wheelGroupRef.current.setAttribute('transform', `rotate(${currentAngle.toFixed(4)} 300 300)`);
      }

      if (n > 1) {
        const normalized = ((currentAngle % 360) + 360) % 360;
        const localAtTop = ((360 - normalized) % 360 + 360) % 360;
        const currentSliceIdx = Math.min(n - 1, Math.floor(localAtTop / delta));
        if (lastSliceIdx !== -1 && currentSliceIdx !== lastSliceIdx) {
          if (spinSoundEnabled) {
            soundEngine.playSpinTick(spinSoundStyle);
          }
          if (pointerRef.current) {
            pointerRef.current.setAttribute('transform', 'rotate(-20 300 18)');
            if (pointerTimeout !== null) window.clearTimeout(pointerTimeout);
            pointerTimeout = window.setTimeout(() => {
              pointerRef.current?.setAttribute('transform', 'rotate(0 300 18)');
            }, 55);
          }
        }
        lastSliceIdx = currentSliceIdx;
      }

      if (progress < 1) {
        rafRef.current = requestAnimationFrame(animate);
      } else {
        rafRef.current = null;
        rotationRef.current = targetAngle % 360;
        if (wheelGroupRef.current) {
          wheelGroupRef.current.setAttribute('transform', `rotate(${rotationRef.current.toFixed(4)} 300 300)`);
        }
        pointerRef.current?.setAttribute('transform', 'rotate(0 300 18)');
        setPointerBounce(true);
        window.setTimeout(() => setPointerBounce(false), 350);

        const winner = computeWinnerAtAngle(rotationRef.current);
        if (winner) {
          onSpinComplete(winner, winner.resolvedColor);
        }
      }
    };

    rafRef.current = requestAnimationFrame(animate);
  }, [
    interactive,
    isSpinning,
    resolvedSlots,
    onSpinStart,
    spinSpeed,
    spinDurationSec,
    spinSoundEnabled,
    spinSoundStyle,
    computeWinnerAtAngle,
    onSpinComplete,
  ]);

  useEffect(() => {
    if (externalSpinTrigger !== lastTriggerRef.current) {
      lastTriggerRef.current = externalSpinTrigger;
      startSpin();
    }
  }, [externalSpinTrigger, startSpin]);

  const count = resolvedSlots.length;
  const delta = count > 0 ? 360 / count : 360;

  const computeFontSize = (label: string) => {
    const baseByCount =
      count <= 4
        ? 30
        : count <= 8
        ? 24
        : count <= 12
        ? 20
        : count <= 18
        ? 16
        : count <= 28
        ? 13
        : count <= 45
        ? 10.5
        : count <= 70
        ? 8.5
        : 7;
    const lenFactor = label.length > 6 ? Math.max(0.58, 6 / label.length) : label.length > 3 ? 0.85 : 1;
    return Math.max(6.5, Number((baseByCount * lenFactor).toFixed(1)));
  };

  const leafClusters = useMemo(() => {
    return Array.from({ length: LEAF_PAIR_COUNT }, (_, i) => {
      const angle = (360 / LEAF_PAIR_COUNT) * i + 7.5;
      const pos = polarToCartesian(300, 300, 290, angle);
      return { index: i, angle, ...pos };
    });
  }, []);

  const wreathFlowers = useMemo(() => {
    // 12 blooming flowers placed smoothly around the wreath (skipping 0 deg so top pointer stays crisp)
    return Array.from({ length: FLOWER_COUNT }, (_, i) => {
      const angle = i * 30;
      const radius = i === 0 ? 295 : i % 2 === 0 ? 294 : 291;
      const pos = polarToCartesian(300, 300, radius, angle);
      const theme = WREATH_FLOWER_THEMES[i % WREATH_FLOWER_THEMES.length];
      return {
        index: i,
        angle,
        scale: i === 0 ? 0.92 : i % 2 === 0 ? 1.05 : 0.88,
        theme,
        ...pos,
      };
    });
  }, []);

  const budPearls = useMemo(() => {
    return Array.from({ length: FLOWER_COUNT }, (_, i) => {
      const angle = i * 30 + 15;
      const pos = polarToCartesian(300, 300, 296, angle);
      return {
        index: i,
        ...pos,
        color: i % 2 === 0 ? '#F9A8D4' : '#FDE047',
      };
    });
  }, []);

  const dewdropLights = useMemo(() => {
    return Array.from({ length: DEWDROP_LIGHT_COUNT }, (_, i) => {
      const angle = (360 / DEWDROP_LIGHT_COUNT) * i;
      const pos = polarToCartesian(300, 300, 274, angle);
      return { index: i, ...pos };
    });
  }, []);

  const centerFlowerPetals = useMemo(() => {
    return Array.from({ length: 8 }, (_, i) => i * 45);
  }, []);

  const hubRivets = useMemo(() => {
    return Array.from({ length: 12 }, (_, i) => {
      const angle = i * 30;
      return polarToCartesian(300, 300, 62, angle);
    });
  }, []);

  return (
    <div
      className="relative flex flex-col items-center justify-center select-none"
      style={{ width: '100%', maxWidth: `${size}px` }}
    >
      <div className="w-full aspect-square relative">
        <svg
          viewBox="-44 -48 688 692"
          className="w-full h-full drop-shadow-[0_22px_38px_rgba(15,23,42,0.18)] overflow-visible"
          role="img"
          aria-label="Vòng hoa kiến thức"
        >
          <defs>
            <linearGradient id="vineRingGrad" x1="0%" y1="0%" x2="100%" y2="100%">
              <stop offset="0%" stopColor="#166534" />
              <stop offset="50%" stopColor="#15803D" />
              <stop offset="100%" stopColor="#14532D" />
            </linearGradient>

            <linearGradient id="goldPetalRim" x1="0%" y1="0%" x2="100%" y2="100%">
              <stop offset="0%" stopColor="#FEF08A" />
              <stop offset="45%" stopColor="#F59E0B" />
              <stop offset="100%" stopColor="#B45309" />
            </linearGradient>

            <radialGradient id="wheelGloss" cx="38%" cy="26%" r="70%">
              <stop offset="0%" stopColor="#FFFFFF" stopOpacity="0.22" />
              <stop offset="55%" stopColor="#FFFFFF" stopOpacity="0.03" />
              <stop offset="100%" stopColor="#0F172A" stopOpacity="0.12" />
            </radialGradient>

            <radialGradient id="fullPetalBloom" gradientUnits="userSpaceOnUse" cx="300" cy="300" r="260">
              <stop offset="23%" stopColor="#FEF08A" stopOpacity="0.44" />
              <stop offset="44%" stopColor="#38BDF8" stopOpacity="0.12" />
              <stop offset="62%" stopColor="#FFFFFF" stopOpacity="0.16" />
              <stop offset="80%" stopColor="#FDE047" stopOpacity="0.28" />
              <stop offset="93%" stopColor="#F472B6" stopOpacity="0.32" />
              <stop offset="100%" stopColor="#FFFFFF" stopOpacity="0.42" />
            </radialGradient>

            <radialGradient id="hubButtonGrad" cx="35%" cy="28%" r="72%">
              <stop offset="0%" stopColor="#60A5FA" />
              <stop offset="45%" stopColor="#2563EB" />
              <stop offset="100%" stopColor="#1E40AF" />
            </radialGradient>

            <radialGradient id="hubButtonSpinGrad" cx="35%" cy="28%" r="72%">
              <stop offset="0%" stopColor="#94A3B8" />
              <stop offset="100%" stopColor="#475569" />
            </radialGradient>

            <linearGradient id="pointerGrad" x1="0%" y1="0%" x2="100%" y2="100%">
              <stop offset="0%" stopColor="#FB7185" />
              <stop offset="50%" stopColor="#E11D48" />
              <stop offset="100%" stopColor="#9F1239" />
            </linearGradient>

            <linearGradient id="lotusPinkFront" x1="50%" y1="100%" x2="50%" y2="0%">
              <stop offset="0%" stopColor="#FFFFFF" />
              <stop offset="32%" stopColor="#FBCFE8" />
              <stop offset="72%" stopColor="#F472B6" />
              <stop offset="100%" stopColor="#E879F9" />
            </linearGradient>

            <linearGradient id="lotusPinkBack" x1="50%" y1="100%" x2="50%" y2="0%">
              <stop offset="0%" stopColor="#FDF2F8" />
              <stop offset="45%" stopColor="#F472B6" />
              <stop offset="100%" stopColor="#D946EF" />
            </linearGradient>

            <linearGradient id="lotusBluePetal" x1="50%" y1="100%" x2="50%" y2="0%">
              <stop offset="0%" stopColor="#0369A1" />
              <stop offset="48%" stopColor="#38BDF8" />
              <stop offset="100%" stopColor="#E0F2FE" />
            </linearGradient>

            <linearGradient id="lotusBlueDeep" x1="50%" y1="100%" x2="50%" y2="0%">
              <stop offset="0%" stopColor="#1D4ED8" />
              <stop offset="55%" stopColor="#0284C7" />
              <stop offset="100%" stopColor="#7DD3FC" />
            </linearGradient>
          </defs>

          {/* ===== BOTANICAL FLORAL WREATH RING ===== */}
          {/* Woven green vine circle */}
          <circle
            cx="300"
            cy="300"
            r="288"
            fill="none"
            stroke="url(#vineRingGrad)"
            strokeWidth="22"
          />
          <circle
            cx="300"
            cy="300"
            r="294"
            fill="none"
            stroke="#4ADE80"
            strokeOpacity="0.45"
            strokeWidth="3"
            strokeDasharray="18 10"
          />

          {/* Layered Emerald & Sage Leaf Clusters along Wreath */}
          {leafClusters.map((leaf) => (
            <g
              key={`leaf-${leaf.index}`}
              transform={`translate(${leaf.x}, ${leaf.y}) rotate(${leaf.angle})`}
            >
              {/* Outer leaf */}
              <path
                d="M 0 0 C 12 -14, 24 -8, 26 2 C 16 10, 4 8, 0 0 Z"
                fill={leaf.index % 2 === 0 ? '#22C55E' : '#16A34A'}
                stroke="#14532D"
                strokeWidth="1"
              />
              {/* Inner leaf */}
              <path
                d="M 0 2 C -12 -12, -24 -6, -24 4 C -14 11, -3 9, 0 2 Z"
                fill={leaf.index % 2 === 0 ? '#4ADE80' : '#22C55E'}
                stroke="#14532D"
                strokeWidth="1"
              />
              {/* Delicate leaf veins */}
              <path
                d="M 2 1 L 19 -1 M -2 2 L -18 1"
                stroke="#DCFCE7"
                strokeOpacity="0.7"
                strokeWidth="1"
                strokeLinecap="round"
              />
            </g>
          ))}

          {/* Inner Cream-Gold Garland Frame */}
          <circle cx="300" cy="300" r="277" fill="none" stroke="url(#goldPetalRim)" strokeWidth="6" />
          <circle cx="300" cy="300" r="269" fill="#FFFDF7" stroke="#E2E8F0" strokeWidth="1.5" />

          {/* 24 Glowing Dewdrop / Firefly Lights nestled inside wreath */}
          {dewdropLights.map((bulb) => {
            const phase = (bulb.index + bulbPhase) % 4;
            const isPeak = phase === 0;
            const isWarm = phase === 1 || phase === 3;
            return (
              <g key={`dew-${bulb.index}`}>
                {isPeak && (
                  <circle
                    cx={bulb.x}
                    cy={bulb.y}
                    r={6.5}
                    fill="#FDE047"
                    opacity={isSpinning ? 0.72 : 0.42}
                  />
                )}
                <circle
                  cx={bulb.x}
                  cy={bulb.y}
                  r={3.2}
                  fill={isPeak ? '#FEF9C3' : isWarm ? '#FBBF24' : '#86EFAC'}
                  stroke="#14532D"
                  strokeWidth="0.7"
                />
              </g>
            );
          })}

          {/* ===== ROTATING WHEEL SLICES ===== */}
          <g ref={wheelGroupRef} transform="rotate(0 300 300)">
            {count === 0 && (
              <circle cx="300" cy="300" r="260" fill="#E2E8F0" stroke="#CBD5E1" strokeWidth="2" />
            )}

            {count === 1 && (
              <g>
                <circle cx="300" cy="300" r="260" fill={resolvedSlots[0].resolvedColor} />
                {populatedSet.has(resolvedSlots[0].id) && (
                  <g pointerEvents="none">
                    <circle cx="300" cy="300" r="260" fill="url(#fullPetalBloom)" />
                    {[0, 60, 120, 180, 240, 300].map((deg, idx) => {
                      const theme = SLICE_PETAL_THEMES[idx % SLICE_PETAL_THEMES.length];
                      const blossomCenter = polarToCartesian(300, 300, 224, deg);
                      const innerBud = polarToCartesian(300, 300, 96, deg);
                      const midSideL = polarToCartesian(300, 300, 178, deg - 19);
                      const midSideR = polarToCartesian(300, 300, 178, deg + 19);
                      return (
                        <g key={deg}>
                          <path
                            d={describePetalVeilPath(300, 300, 70, 252, deg, 24)}
                            fill={theme.veilTint}
                            fillOpacity="0.4"
                          />
                          <path
                            d={describePetalVeilPath(300, 300, 82, 244, deg - 17, 13)}
                            fill={theme.pearlA}
                            fillOpacity="0.46"
                            stroke="#FFFFFF"
                            strokeOpacity="0.7"
                            strokeWidth="1"
                          />
                          <path
                            d={describePetalVeilPath(300, 300, 82, 244, deg + 17, 13)}
                            fill={theme.pearlC}
                            fillOpacity="0.46"
                            stroke="#FFFFFF"
                            strokeOpacity="0.7"
                            strokeWidth="1"
                          />
                          {/* Hoa 5 cánh hai bên cánh hoa */}
                          {[
                            { pos: midSideL, color: theme.pearlB },
                            { pos: midSideR, color: theme.bud },
                          ].map((ms, msIdx) => (
                            <g
                              key={msIdx}
                              transform={`translate(${ms.pos.x.toFixed(1)}, ${ms.pos.y.toFixed(1)}) rotate(${deg})`}
                            >
                              {[0, 72, 144, 216, 288].map((a) => (
                                <ellipse
                                  key={a}
                                  cx="0"
                                  cy="-5.2"
                                  rx="3.4"
                                  ry="5.2"
                                  fill={ms.color}
                                  stroke="#FFFFFF"
                                  strokeWidth="0.95"
                                  transform={`rotate(${a})`}
                                />
                              ))}
                              <circle cx="0" cy="0" r="2.6" fill="#FEF08A" stroke="#FFFFFF" strokeWidth="0.8" />
                            </g>
                          ))}
                          {/* Nụ hoa 10 cánh hai tầng có lá xanh gần tâm */}
                          <g transform={`translate(${innerBud.x.toFixed(1)}, ${innerBud.y.toFixed(1)}) rotate(${deg}) scale(1.18)`}>
                            <path d="M -3 3 C -13 -3, -15 5, -6 8 Z" fill="#22C55E" stroke="#FFFFFF" strokeWidth="0.9" />
                            <path d="M 3 3 C 13 -3, 15 5, 6 8 Z" fill="#4ADE80" stroke="#FFFFFF" strokeWidth="0.9" />
                            {[36, 108, 180, 252, 324].map((a) => (
                              <ellipse
                                key={`hb-${a}`}
                                cx="0"
                                cy="-7.2"
                                rx="3.4"
                                ry="5.6"
                                fill={theme.pearlA}
                                stroke="#FFFFFF"
                                strokeWidth="0.9"
                                transform={`rotate(${a})`}
                              />
                            ))}
                            {[0, 72, 144, 216, 288].map((a) => (
                              <ellipse
                                key={a}
                                cx="0"
                                cy="-5.4"
                                rx="3.5"
                                ry="5.2"
                                fill={theme.bud}
                                stroke="#FFFFFF"
                                strokeWidth="1"
                                transform={`rotate(${a})`}
                              />
                            ))}
                            <circle cx="0" cy="0" r="3" fill="#FFFFFF" />
                            <circle cx="0" cy="0" r="1.8" fill={theme.stamen} />
                          </g>
                          {/* Bông hoa sặc sỡ nhiều tầng cánh lớn */}
                          <g
                            transform={`translate(${blossomCenter.x.toFixed(1)}, ${blossomCenter.y.toFixed(1)}) rotate(${deg}) scale(1.36)`}
                          >
                            <path d="M -7 3 C -19 -4, -22 6, -12 10 Z" fill="#16A34A" stroke="#FFFFFF" strokeWidth="1.1" />
                            <path d="M 7 3 C 19 -4, 22 6, 12 10 Z" fill="#4ADE80" stroke="#FFFFFF" strokeWidth="1.1" />
                            {[36, 108, 180, 252, 324].map((pAngle) => (
                              <ellipse
                                key={`halo-${pAngle}`}
                                cx="0"
                                cy="-11.4"
                                rx="4.9"
                                ry="8.4"
                                fill={theme.pearlC}
                                stroke="#FFFFFF"
                                strokeWidth="1"
                                transform={`rotate(${pAngle})`}
                              />
                            ))}
                            {[0, 72, 144, 216, 288].map((pAngle) => (
                              <ellipse
                                key={`o-${pAngle}`}
                                cx="0"
                                cy="-9.6"
                                rx="6"
                                ry="9"
                                fill={theme.outerPetal}
                                stroke="#FFFFFF"
                                strokeWidth="1.2"
                                transform={`rotate(${pAngle})`}
                              />
                            ))}
                            {[36, 108, 180, 252, 324].map((pAngle) => (
                              <ellipse
                                key={`i-${pAngle}`}
                                cx="0"
                                cy="-6"
                                rx="3.9"
                                ry="5.8"
                                fill={theme.innerPetal}
                                stroke={theme.stamen}
                                strokeOpacity="0.85"
                                strokeWidth="0.85"
                                transform={`rotate(${pAngle})`}
                              />
                            ))}
                            <circle cx="0" cy="0" r="5" fill={theme.stamen} stroke="#FFFFFF" strokeWidth="1.4" />
                            <circle cx="0" cy="0" r="2.1" fill="#FEF9C3" />
                          </g>
                          {/* Hoa sen hồng đài vàng & hoa sen xanh thanh khiết */}
                          {idx % 2 === 0
                            ? renderPinkLotus(blossomCenter.x, blossomCenter.y - 2, deg, 1.15)
                            : renderBlueLotus(blossomCenter.x, blossomCenter.y - 2, deg, 1.2)}
                          {idx % 2 === 0
                            ? renderBlueLotus(innerBud.x, innerBud.y, deg, 0.92)
                            : renderPinkLotus(innerBud.x, innerBud.y, deg, 0.85)}
                        </g>
                      );
                    })}
                    <circle
                      cx="300"
                      cy="300"
                      r="254"
                      fill="none"
                      stroke="#F59E0B"
                      strokeOpacity="0.7"
                      strokeWidth="4"
                    />
                    <circle
                      cx="300"
                      cy="300"
                      r="254"
                      fill="none"
                      stroke="#FEF08A"
                      strokeOpacity="0.96"
                      strokeWidth="2.2"
                    />
                    <circle
                      cx="300"
                      cy="300"
                      r="248"
                      fill="none"
                      stroke="#FFFFFF"
                      strokeOpacity="0.88"
                      strokeWidth="1.4"
                      strokeDasharray="6 4"
                    />
                  </g>
                )}
                <text
                  x="300"
                  y="165"
                  textAnchor="middle"
                  dominantBaseline="central"
                  fill={resolvedSlots[0].textColor}
                  stroke={resolvedSlots[0].resolvedColor}
                  strokeWidth="5"
                  paintOrder="stroke"
                  fontSize="36"
                  fontWeight="800"
                  fontFamily="Outfit, sans-serif"
                >
                  {resolvedSlots[0].label}
                </text>
              </g>
            )}

            {count > 1 &&
              resolvedSlots.map((slot, index) => {
                const startDeg = index * delta;
                const endDeg = (index + 1) * delta;
                const midDeg = startDeg + delta / 2;
                const isPopulated = populatedSet.has(slot.id);
                const fontSize = computeFontSize(slot.label);
                const useRadialText = count > 10 || slot.label.length > 4;
                const textRadius = isPopulated
                  ? useRadialText
                    ? 162
                    : 156
                  : useRadialText
                  ? 174
                  : 168;
                const pos = polarToCartesian(300, 300, textRadius, midDeg);
                const pegPos = polarToCartesian(300, 300, 256, startDeg);
                const blossomPos = polarToCartesian(300, 300, 229, midDeg);
                const innerBudPos = polarToCartesian(300, 300, 95, midDeg);
                const petalTheme = pickContrastingPetalTheme(slot.resolvedColor, index);
                const blossomScale =
                  count <= 4
                    ? 1.38
                    : count <= 6
                    ? 1.28
                    : count <= 10
                    ? 1.12
                    : count <= 16
                    ? 0.9
                    : count <= 24
                    ? 0.68
                    : 0.52;
                const innerBudScale =
                  count <= 6 ? 1.24 : count <= 10 ? 1.12 : count <= 16 ? 0.92 : 0.75;
                const framePad = Math.min(2.6, delta * 0.08);
                const halfSpread = Math.min(28, delta * 0.42);
                const veinLeftStart = polarToCartesian(300, 300, 76, midDeg - halfSpread * 0.36);
                const veinLeftCtrl = polarToCartesian(300, 300, 162, midDeg - halfSpread * 0.82);
                const veinLeftEnd = polarToCartesian(300, 300, 242, midDeg - halfSpread * 0.52);
                const veinRightStart = polarToCartesian(300, 300, 76, midDeg + halfSpread * 0.36);
                const veinRightCtrl = polarToCartesian(300, 300, 162, midDeg + halfSpread * 0.82);
                const veinRightEnd = polarToCartesian(300, 300, 242, midDeg + halfSpread * 0.52);
                const veinMidLeftStart = polarToCartesian(300, 300, 88, midDeg - halfSpread * 0.16);
                const veinMidLeftCtrl = polarToCartesian(300, 300, 162, midDeg - halfSpread * 0.42);
                const veinMidLeftEnd = polarToCartesian(300, 300, 232, midDeg - halfSpread * 0.25);
                const veinMidRightStart = polarToCartesian(300, 300, 88, midDeg + halfSpread * 0.16);
                const veinMidRightCtrl = polarToCartesian(300, 300, 162, midDeg + halfSpread * 0.42);
                const veinMidRightEnd = polarToCartesian(300, 300, 232, midDeg + halfSpread * 0.25);
                const cornerLeftPos = polarToCartesian(300, 300, 234, midDeg - delta * 0.29);
                const cornerRightPos = polarToCartesian(300, 300, 234, midDeg + delta * 0.29);
                const midSideLeftPos = polarToCartesian(300, 300, 174, midDeg - delta * 0.28);
                const midSideRightPos = polarToCartesian(300, 300, 174, midDeg + delta * 0.28);
                const rimArchLeftPos = polarToCartesian(300, 300, 238, midDeg - delta * 0.16);
                const rimArchRightPos = polarToCartesian(300, 300, 238, midDeg + delta * 0.16);
                const sparkleLeftPos = polarToCartesian(300, 300, 206, midDeg - delta * 0.19);
                const sparkleRightPos = polarToCartesian(300, 300, 206, midDeg + delta * 0.19);
                const pearlRadii =
                  count <= 18 ? [110, 136, 162, 188, 214] : count <= 28 ? [124, 168, 210] : [];
                const pearlPalette = [
                  petalTheme.pearlA,
                  petalTheme.pearlB,
                  petalTheme.outerPetal,
                  petalTheme.pearlC,
                  petalTheme.bud,
                ];
                const sidePearlAngleOffset = Math.max(1.8, delta * 0.34);

                const displayLabel =
                  slot.label.length > 14 ? `${slot.label.slice(0, 12)}…` : slot.label;

                return (
                  <g key={slot.id}>
                    {/* Base Slice / Petal */}
                    <path
                      d={describeSlicePath(300, 300, 260, startDeg, endDeg)}
                      fill={slot.resolvedColor}
                      fillOpacity={isPopulated ? 1 : 0.85}
                      stroke="#FFFFFF"
                      strokeWidth={count > 40 ? 1 : isPopulated ? 3.2 : 2.2}
                    />

                    {/* Full-cell auto-decorated vibrant flower petal artwork when a question is attached */}
                    {isPopulated && (
                      <g pointerEvents="none">
                        {/* 1. Full-cell iridescent multi-color shimmer across 100% of the slice */}
                        <path
                          d={describeSlicePath(300, 300, 260, startDeg, endDeg)}
                          fill="url(#fullPetalBloom)"
                        />

                        {/* 2. Full-length multi-layered colorful flower petal silhouettes + side wing petals */}
                        {delta <= 140 ? (
                          <>
                            {/* Flanking vibrant left & right side-wing petals */}
                            {count <= 28 && (
                              <>
                                <path
                                  d={describePetalVeilPath(
                                    300,
                                    300,
                                    82,
                                    246,
                                    midDeg - delta * 0.24,
                                    Math.min(14, delta * 0.19)
                                  )}
                                  fill={petalTheme.pearlA}
                                  fillOpacity="0.46"
                                  stroke="#FFFFFF"
                                  strokeOpacity="0.72"
                                  strokeWidth="1"
                                />
                                <path
                                  d={describePetalVeilPath(
                                    300,
                                    300,
                                    82,
                                    246,
                                    midDeg + delta * 0.24,
                                    Math.min(14, delta * 0.19)
                                  )}
                                  fill={petalTheme.pearlC}
                                  fillOpacity="0.46"
                                  stroke="#FFFFFF"
                                  strokeOpacity="0.72"
                                  strokeWidth="1"
                                />
                              </>
                            )}
                            <path
                              d={describePetalVeilPath(
                                300,
                                300,
                                69,
                                253,
                                midDeg,
                                Math.min(31, delta * 0.45)
                              )}
                              fill={petalTheme.veilTint}
                              fillOpacity="0.42"
                              stroke={petalTheme.innerPetal}
                              strokeOpacity="0.65"
                              strokeWidth="1.15"
                            />
                            <path
                              d={describePetalVeilPath(
                                300,
                                300,
                                82,
                                244,
                                midDeg,
                                Math.min(22, delta * 0.32)
                              )}
                              fill={petalTheme.outerPetal}
                              fillOpacity="0.34"
                              stroke="#FEF08A"
                              strokeOpacity="0.55"
                              strokeWidth="0.9"
                            />
                          </>
                        ) : (
                          <>
                            <path
                              d={describePetalVeilPath(300, 300, 72, 250, midDeg - delta * 0.22, 26)}
                              fill={petalTheme.pearlA}
                              fillOpacity="0.42"
                              stroke="#FFFFFF"
                              strokeOpacity="0.7"
                              strokeWidth="1"
                            />
                            <path
                              d={describePetalVeilPath(300, 300, 72, 250, midDeg + delta * 0.22, 26)}
                              fill={petalTheme.pearlC}
                              fillOpacity="0.42"
                              stroke="#FFFFFF"
                              strokeOpacity="0.7"
                              strokeWidth="1"
                            />
                            <path
                              d={describePetalVeilPath(300, 300, 74, 248, midDeg, 24)}
                              fill={petalTheme.veilTint}
                              fillOpacity="0.4"
                            />
                          </>
                        )}

                        {/* 2b. Scalloped rainbow petal arch along outer rim behind crown blossom */}
                        {count <= 22 && (
                          <g>
                            <ellipse
                              cx={rimArchLeftPos.x}
                              cy={rimArchLeftPos.y}
                              rx={count <= 10 ? 11.5 : 8}
                              ry={count <= 10 ? 15 : 10.5}
                              fill={petalTheme.pearlB}
                              fillOpacity="0.88"
                              stroke="#FFFFFF"
                              strokeWidth="1.2"
                              transform={`rotate(${midDeg - 26} ${rimArchLeftPos.x.toFixed(1)} ${rimArchLeftPos.y.toFixed(1)})`}
                            />
                            <ellipse
                              cx={rimArchRightPos.x}
                              cy={rimArchRightPos.y}
                              rx={count <= 10 ? 11.5 : 8}
                              ry={count <= 10 ? 15 : 10.5}
                              fill={petalTheme.pearlC}
                              fillOpacity="0.88"
                              stroke="#FFFFFF"
                              strokeWidth="1.2"
                              transform={`rotate(${midDeg + 26} ${rimArchRightPos.x.toFixed(1)} ${rimArchRightPos.y.toFixed(1)})`}
                            />
                          </g>
                        )}

                        {/* 3. Double golden 4-sided frame + crisp white dashed inner border */}
                        {count <= 36 && (
                          <>
                            <path
                              d={describeFramedPetalPath(
                                300,
                                300,
                                74,
                                254,
                                startDeg,
                                endDeg,
                                framePad
                              )}
                              fill="none"
                              stroke="#F59E0B"
                              strokeOpacity="0.72"
                              strokeWidth={count > 24 ? 2.5 : 4.2}
                              strokeLinejoin="round"
                            />
                            <path
                              d={describeFramedPetalPath(
                                300,
                                300,
                                74,
                                254,
                                startDeg,
                                endDeg,
                                framePad
                              )}
                              fill="none"
                              stroke="#FEF08A"
                              strokeOpacity="0.98"
                              strokeWidth={count > 24 ? 1.4 : 2.3}
                              strokeLinejoin="round"
                            />
                            {count <= 22 && (
                              <path
                                d={describeFramedPetalPath(
                                  300,
                                  300,
                                  79,
                                  248,
                                  startDeg,
                                  endDeg,
                                  framePad * 2.1
                                )}
                                fill="none"
                                stroke="#FFFFFF"
                                strokeOpacity="0.92"
                                strokeWidth="1.5"
                                strokeDasharray="6 4"
                                strokeLinejoin="round"
                              />
                            )}
                          </>
                        )}

                        {/* 4. Glowing luminous botanical petal veins spanning from hub to rim */}
                        {count <= 28 && (
                          <>
                            <path
                              d={`M ${veinLeftStart.x.toFixed(1)} ${veinLeftStart.y.toFixed(1)} Q ${veinLeftCtrl.x.toFixed(1)} ${veinLeftCtrl.y.toFixed(1)} ${veinLeftEnd.x.toFixed(1)} ${veinLeftEnd.y.toFixed(1)} M ${veinRightStart.x.toFixed(1)} ${veinRightStart.y.toFixed(1)} Q ${veinRightCtrl.x.toFixed(1)} ${veinRightCtrl.y.toFixed(1)} ${veinRightEnd.x.toFixed(1)} ${veinRightEnd.y.toFixed(1)}`}
                              fill="none"
                              stroke="#FEF08A"
                              strokeOpacity="0.85"
                              strokeWidth="2.2"
                              strokeLinecap="round"
                            />
                            {count <= 14 && (
                              <path
                                d={`M ${veinMidLeftStart.x.toFixed(1)} ${veinMidLeftStart.y.toFixed(1)} Q ${veinMidLeftCtrl.x.toFixed(1)} ${veinMidLeftCtrl.y.toFixed(1)} ${veinMidLeftEnd.x.toFixed(1)} ${veinMidLeftEnd.y.toFixed(1)} M ${veinMidRightStart.x.toFixed(1)} ${veinMidRightStart.y.toFixed(1)} Q ${veinMidRightCtrl.x.toFixed(1)} ${veinMidRightCtrl.y.toFixed(1)} ${veinMidRightEnd.x.toFixed(1)} ${veinMidRightEnd.y.toFixed(1)}`}
                                fill="none"
                                stroke="#FFFFFF"
                                strokeOpacity="0.68"
                                strokeWidth="1.45"
                                strokeLinecap="round"
                              />
                            )}
                          </>
                        )}

                        {/* 5. Inner vibrant 10-petal 2-tier bud + twin emerald leaves near center hub */}
                        {count <= 24 && (
                          <g
                            transform={`translate(${innerBudPos.x.toFixed(2)}, ${innerBudPos.y.toFixed(2)}) rotate(${midDeg}) scale(${innerBudScale})`}
                          >
                            {count <= 18 && (
                              <>
                                <path
                                  d="M -3 3 C -14 -3, -16 5, -6 8 Z"
                                  fill="#22C55E"
                                  stroke="#FFFFFF"
                                  strokeWidth="0.95"
                                />
                                <path
                                  d="M 3 3 C 14 -3, 16 5, 6 8 Z"
                                  fill="#4ADE80"
                                  stroke="#FFFFFF"
                                  strokeWidth="0.95"
                                />
                              </>
                            )}
                            {count <= 16 &&
                              [36, 108, 180, 252, 324].map((a) => (
                                <ellipse
                                  key={`ih-${a}`}
                                  cx="0"
                                  cy="-7.5"
                                  rx="3.4"
                                  ry="5.5"
                                  fill={petalTheme.pearlA}
                                  stroke="#FFFFFF"
                                  strokeWidth="0.9"
                                  transform={`rotate(${a})`}
                                />
                              ))}
                            {[0, 72, 144, 216, 288].map((a) => (
                              <ellipse
                                key={a}
                                cx="0"
                                cy="-5.8"
                                rx="3.8"
                                ry="5.6"
                                fill={petalTheme.bud}
                                stroke="#FFFFFF"
                                strokeWidth="1"
                                transform={`rotate(${a})`}
                              />
                            ))}
                            <circle cx="0" cy="0" r="3.2" fill="#FFFFFF" />
                            <circle cx="0" cy="0" r="1.9" fill={petalTheme.stamen} />
                          </g>
                        )}

                        {/* 6. String of 5 multicolored jewel pearls along both side borders */}
                        {pearlRadii.length > 0 && (
                          <g>
                            {pearlRadii.map((pRadius, pIdx) => {
                              const pLeft = polarToCartesian(
                                300,
                                300,
                                pRadius,
                                midDeg - sidePearlAngleOffset
                              );
                              const pRight = polarToCartesian(
                                300,
                                300,
                                pRadius,
                                midDeg + sidePearlAngleOffset
                              );
                              const pearlColorLeft = pearlPalette[pIdx % pearlPalette.length];
                              const pearlColorRight = pearlPalette[(pIdx + 2) % pearlPalette.length];
                              const pr = count <= 10 ? 3.8 : 3.0;
                              return (
                                <g key={`pearl-${pRadius}`}>
                                  <circle
                                    cx={pLeft.x}
                                    cy={pLeft.y}
                                    r={pr}
                                    fill={pearlColorLeft}
                                    stroke="#FFFFFF"
                                    strokeWidth="1.05"
                                  />
                                  <circle
                                    cx={pRight.x}
                                    cy={pRight.y}
                                    r={pr}
                                    fill={pearlColorRight}
                                    stroke="#FFFFFF"
                                    strokeWidth="1.05"
                                  />
                                </g>
                              );
                            })}
                          </g>
                        )}

                        {/* 7. 5-petal corner blossoms, flanking mid-side flowers & iridescent 4-point star sparkles */}
                        {count <= 18 && (
                          <g>
                            {[sparkleLeftPos, sparkleRightPos].map((sp, spIdx) => (
                              <path
                                key={`sp-${spIdx}`}
                                d={`M ${sp.x.toFixed(1)} ${(sp.y - 5.8).toFixed(1)} L ${(sp.x + 1.6).toFixed(1)} ${(sp.y - 1.6).toFixed(1)} L ${(sp.x + 5.8).toFixed(1)} ${sp.y.toFixed(1)} L ${(sp.x + 1.6).toFixed(1)} ${(sp.y + 1.6).toFixed(1)} L ${sp.x.toFixed(1)} ${(sp.y + 5.8).toFixed(1)} L ${(sp.x - 1.6).toFixed(1)} ${(sp.y + 1.6).toFixed(1)} L ${(sp.x - 5.8).toFixed(1)} ${sp.y.toFixed(1)} L ${(sp.x - 1.6).toFixed(1)} ${(sp.y - 1.6).toFixed(1)} Z`}
                                fill="#FEF9C3"
                                stroke="#FDE047"
                                strokeWidth="0.6"
                                fillOpacity="0.96"
                              />
                            ))}

                            {/* Flanking colorful mid-side 5-petal blossoms inside the cell */}
                            {count <= 14 && (
                              <>
                                {[
                                  { pos: midSideLeftPos, color: petalTheme.pearlC, rot: -22 },
                                  { pos: midSideRightPos, color: petalTheme.pearlB, rot: 22 },
                                ].map((ms, msIdx) => (
                                  <g
                                    key={`ms-${msIdx}`}
                                    transform={`translate(${ms.pos.x.toFixed(1)}, ${ms.pos.y.toFixed(1)}) rotate(${midDeg + ms.rot}) scale(${count <= 8 ? 1.05 : 0.82})`}
                                  >
                                    {[0, 72, 144, 216, 288].map((pa) => (
                                      <ellipse
                                        key={pa}
                                        cx="0"
                                        cy="-4.2"
                                        rx="2.8"
                                        ry="4.2"
                                        fill={ms.color}
                                        stroke="#FFFFFF"
                                        strokeWidth="0.85"
                                        transform={`rotate(${pa})`}
                                      />
                                    ))}
                                    <circle cx="0" cy="0" r="2.2" fill="#FEF08A" stroke="#FFFFFF" strokeWidth="0.7" />
                                  </g>
                                ))}
                              </>
                            )}

                            {count <= 12 ? (
                              <>
                                {[
                                  { pos: cornerLeftPos, color: petalTheme.pearlA, rot: -18 },
                                  { pos: cornerRightPos, color: petalTheme.bud, rot: 18 },
                                ].map((cb, cbIdx) => (
                                  <g
                                    key={`cb-${cbIdx}`}
                                    transform={`translate(${cb.pos.x.toFixed(1)}, ${cb.pos.y.toFixed(1)}) rotate(${midDeg + cb.rot})`}
                                  >
                                    {[0, 72, 144, 216, 288].map((pa) => (
                                      <ellipse
                                        key={pa}
                                        cx="0"
                                        cy="-4.5"
                                        rx="3"
                                        ry="4.5"
                                        fill={cb.color}
                                        stroke="#FFFFFF"
                                        strokeWidth="0.9"
                                        transform={`rotate(${pa})`}
                                      />
                                    ))}
                                    <circle cx="0" cy="0" r="2.5" fill="#FEF08A" stroke="#FFFFFF" strokeWidth="0.75" />
                                  </g>
                                ))}
                              </>
                            ) : (
                              <>
                                <circle
                                  cx={cornerLeftPos.x}
                                  cy={cornerLeftPos.y}
                                  r="4.6"
                                  fill={petalTheme.pearlA}
                                  stroke="#FFFFFF"
                                  strokeWidth="1.1"
                                />
                                <circle
                                  cx={cornerRightPos.x}
                                  cy={cornerRightPos.y}
                                  r="4.6"
                                  fill={petalTheme.bud}
                                  stroke="#FFFFFF"
                                  strokeWidth="1.1"
                                />
                              </>
                            )}
                          </g>
                        )}

                        {/* 8. Large vibrant multi-tier 15-petal colorful crown blossom & emerald leaves at outer edge */}
                        {count <= 32 ? (
                          <g
                            transform={`translate(${blossomPos.x.toFixed(2)}, ${blossomPos.y.toFixed(2)}) rotate(${midDeg}) scale(${blossomScale})`}
                          >
                            {count <= 20 && (
                              <>
                                <path
                                  d="M -7 3 C -20 -4, -23 6, -12 10 Z"
                                  fill="#16A34A"
                                  stroke="#FFFFFF"
                                  strokeWidth="1.15"
                                />
                                <path
                                  d="M 7 3 C 20 -4, 23 6, 12 10 Z"
                                  fill="#4ADE80"
                                  stroke="#FFFFFF"
                                  strokeWidth="1.15"
                                />
                              </>
                            )}
                            {/* Colorful radiating halo 5 petals behind outer ring */}
                            {count <= 22 &&
                              [36, 108, 180, 252, 324].map((pAngle) => (
                                <ellipse
                                  key={`halo-${pAngle}`}
                                  cx="0"
                                  cy="-11.6"
                                  rx="4.8"
                                  ry="8.4"
                                  fill={petalTheme.pearlA}
                                  stroke="#FFFFFF"
                                  strokeWidth="1"
                                  transform={`rotate(${pAngle})`}
                                />
                              ))}
                            {/* Outer vivid 5 petals */}
                            {[0, 72, 144, 216, 288].map((pAngle) => (
                              <ellipse
                                key={`outer-${pAngle}`}
                                cx="0"
                                cy="-9.8"
                                rx="6.2"
                                ry="9.2"
                                fill={petalTheme.outerPetal}
                                stroke="#FFFFFF"
                                strokeWidth="1.25"
                                transform={`rotate(${pAngle})`}
                              />
                            ))}
                            {/* Inner contrasting 5 petals */}
                            {[36, 108, 180, 252, 324].map((pAngle) => (
                              <ellipse
                                key={`inner-${pAngle}`}
                                cx="0"
                                cy="-6.1"
                                rx="3.9"
                                ry="5.9"
                                fill={petalTheme.innerPetal}
                                stroke={petalTheme.stamen}
                                strokeOpacity="0.85"
                                strokeWidth="0.85"
                                transform={`rotate(${pAngle})`}
                              />
                            ))}
                            <circle
                              cx="0"
                              cy="0"
                              r="5.2"
                              fill={petalTheme.stamen}
                              stroke="#FFFFFF"
                              strokeWidth="1.45"
                            />
                            <circle cx="0" cy="0" r="2.2" fill="#FEF9C3" />
                          </g>
                        ) : (
                          <circle
                            cx={blossomPos.x}
                            cy={blossomPos.y}
                            r="4.3"
                            fill={petalTheme.outerPetal}
                            stroke="#FFFFFF"
                            strokeWidth="1.1"
                          />
                        )}

                        {/* 9. Hoa sen hồng đài vàng & hoa sen xanh thanh khiết trang trí trên ô câu hỏi */}
                        {count <= 26 && (
                          <g>
                            {index % 2 === 0
                              ? renderPinkLotus(
                                  blossomPos.x,
                                  blossomPos.y,
                                  midDeg,
                                  blossomScale * 0.92
                                )
                              : renderBlueLotus(
                                  blossomPos.x,
                                  blossomPos.y,
                                  midDeg,
                                  blossomScale * 0.96
                                )}
                            {count <= 18 &&
                              (index % 2 === 0
                                ? renderBlueLotus(
                                    innerBudPos.x,
                                    innerBudPos.y,
                                    midDeg,
                                    innerBudScale * 0.72
                                  )
                                : renderPinkLotus(
                                    innerBudPos.x,
                                    innerBudPos.y,
                                    midDeg,
                                    innerBudScale * 0.68
                                  ))}
                          </g>
                        )}
                      </g>
                    )}

                    {/* Soft gentle backdrop medallion behind populated label so numbers stay razor-sharp */}
                    {isPopulated && count <= 28 && (
                      <circle
                        cx={pos.x}
                        cy={pos.y}
                        r={Math.max(12, fontSize * 0.8)}
                        fill={slot.resolvedColor}
                        fillOpacity="0.82"
                        stroke="#FEF08A"
                        strokeOpacity="0.58"
                        strokeWidth="1.3"
                        pointerEvents="none"
                      />
                    )}

                    {useRadialText ? (
                      <text
                        x={pos.x}
                        y={pos.y}
                        fill={slot.textColor}
                        stroke={isPopulated ? slot.resolvedColor : 'none'}
                        strokeWidth={isPopulated ? 4.5 : 0}
                        paintOrder="stroke"
                        fontSize={fontSize}
                        fontWeight="700"
                        fontFamily="Outfit, sans-serif"
                        textAnchor="middle"
                        dominantBaseline="central"
                        transform={`rotate(${midDeg - 90} ${pos.x} ${pos.y})`}
                      >
                        {displayLabel}
                      </text>
                    ) : (
                      <text
                        x={pos.x}
                        y={pos.y}
                        fill={slot.textColor}
                        stroke={isPopulated ? slot.resolvedColor : 'none'}
                        strokeWidth={isPopulated ? 5 : 0}
                        paintOrder="stroke"
                        fontSize={fontSize}
                        fontWeight="800"
                        fontFamily="Outfit, sans-serif"
                        textAnchor="middle"
                        dominantBaseline="central"
                        transform={`rotate(${midDeg} ${pos.x} ${pos.y})`}
                      >
                        {displayLabel}
                      </text>
                    )}

                    {/* Floral golden-pearl divider bead */}
                    <circle
                      cx={pegPos.x}
                      cy={pegPos.y}
                      r={count > 36 ? 2.4 : isPopulated ? 4.5 : 3.8}
                      fill={isPopulated ? '#FEF08A' : '#FFFBEB'}
                      stroke={isPopulated ? '#B45309' : '#D97706'}
                      strokeWidth="1.2"
                    />
                  </g>
                );
              })}

            {/* Delicate inner botanical filigree dashed ring */}
            <circle
              cx="300"
              cy="300"
              r="245"
              fill="none"
              stroke="#FFFFFF"
              strokeOpacity="0.32"
              strokeWidth="1.6"
              strokeDasharray="4 7"
            />

            {/* Inner floral collar around center hub */}
            <circle
              cx="300"
              cy="300"
              r="70"
              fill="none"
              stroke="#FFFFFF"
              strokeOpacity="0.6"
              strokeWidth="2.5"
            />
            <circle cx="300" cy="300" r="62" fill="#0F172A" fillOpacity="0.1" />
            {hubRivets.map((r, i) => (
              <circle
                key={i}
                cx={r.x}
                cy={r.y}
                r="2.6"
                fill="#FEF9C3"
                stroke="#B45309"
                strokeWidth="0.9"
              />
            ))}
          </g>

          {/* Subtle non-rotating studio gloss */}
          <circle cx="300" cy="300" r="260" fill="url(#wheelGloss)" pointerEvents="none" />
          <circle
            cx="300"
            cy="300"
            r="260"
            fill="none"
            stroke="#14532D"
            strokeOpacity="0.22"
            strokeWidth="3"
            pointerEvents="none"
          />

          {/* ===== BLOOMING FLOWERS & BUDS AROUND THE OUTER WREATH ===== */}
          {budPearls.map((bud) => (
            <g key={`bud-${bud.index}`}>
              <circle
                cx={bud.x}
                cy={bud.y}
                r="5.5"
                fill={bud.color}
                stroke="#FFFFFF"
                strokeWidth="1.4"
              />
              <circle cx={bud.x - 1.5} cy={bud.y - 1.5} r="1.5" fill="#FFFFFF" opacity="0.7" />
            </g>
          ))}

          {wreathFlowers.map((fl) => {
            if (fl.index === 0) return null; // Top slot reserved for the Floral Pointer Crown
            return (
              <g
                key={`flower-${fl.index}`}
                transform={`translate(${fl.x}, ${fl.y}) rotate(${fl.angle}) scale(${fl.scale})`}
              >
                {/* 5 lush petals */}
                {[0, 72, 144, 216, 288].map((pAngle) => (
                  <g key={pAngle} transform={`rotate(${pAngle})`}>
                    <ellipse
                      cx="0"
                      cy="-11.5"
                      rx="7.5"
                      ry="10.5"
                      fill={fl.theme.petal}
                      stroke="#FFFFFF"
                      strokeWidth="1.3"
                    />
                    <ellipse
                      cx="0"
                      cy="-9"
                      rx="3.5"
                      ry="5"
                      fill={fl.theme.inner}
                      opacity="0.75"
                    />
                  </g>
                ))}
                {/* Golden flower stamen center */}
                <circle
                  cx="0"
                  cy="0"
                  r="6.2"
                  fill={fl.theme.center}
                  stroke="#FFFFFF"
                  strokeWidth="1.6"
                />
                <circle cx="0" cy="0" r="2.3" fill="#FEF9C3" />
              </g>
            );
          })}

          {/* ===== CENTER FLORAL ROSETTE & BUTTON HUB ===== */}
          {showCenterButton ? (
            <g
              onClick={startSpin}
              className={interactive && !isSpinning && count > 0 ? 'cursor-pointer' : 'cursor-default'}
              role="button"
              aria-label="Quay ngay"
            >
              <circle cx="300" cy="304" r="58" fill="#0F172A" opacity="0.22" />
              {/* 8 flower petals framing the center button */}
              {centerFlowerPetals.map((pDeg) => (
                <g key={pDeg} transform={`translate(300, 300) rotate(${pDeg})`}>
                  <ellipse
                    cx="0"
                    cy="-45"
                    rx="14"
                    ry="17"
                    fill="#FFFBEB"
                    stroke="url(#goldPetalRim)"
                    strokeWidth="2"
                  />
                </g>
              ))}
              <circle cx="300" cy="300" r="47" fill="url(#goldPetalRim)" stroke="#FFFFFF" strokeWidth="2.8" />
              <circle
                cx="300"
                cy="300"
                r="40"
                fill={isSpinning ? 'url(#hubButtonSpinGrad)' : 'url(#hubButtonGrad)'}
                stroke="#FFFFFF"
                strokeOpacity="0.6"
                strokeWidth="1.5"
              />
              <path
                d="M 272 284 A 34 34 0 0 1 328 284"
                fill="none"
                stroke="#FFFFFF"
                strokeOpacity="0.38"
                strokeWidth="2.8"
                strokeLinecap="round"
              />
              <text
                x="300"
                y="300"
                textAnchor="middle"
                dominantBaseline="central"
                fill="#FFFFFF"
                fontSize="14"
                fontWeight="800"
                fontFamily="Outfit, sans-serif"
                letterSpacing="0.06em"
              >
                {isSpinning ? 'ĐANG QUAY' : 'QUAY'}
              </text>
            </g>
          ) : (
            <g>
              {centerFlowerPetals.map((pDeg) => (
                <g key={pDeg} transform={`translate(300, 300) rotate(${pDeg})`}>
                  <ellipse
                    cx="0"
                    cy="-27"
                    rx="10"
                    ry="12"
                    fill="#FFFBEB"
                    stroke="url(#goldPetalRim)"
                    strokeWidth="1.5"
                  />
                </g>
              ))}
              <circle cx="300" cy="300" r="24" fill="url(#goldPetalRim)" stroke="#FFFFFF" strokeWidth="2.5" />
              <circle cx="300" cy="300" r="10" fill="#15803D" />
              <circle cx="300" cy="300" r="4" fill="#FEF3C7" />
            </g>
          )}

          {/* ===== TOP CROWN BLOSSOM MOUNT & STUDIO PETAL POINTER ===== */}
          <g transform="translate(300, 8)">
            {/* Leaves behind top crown flower */}
            <path d="M -28 8 C -22 -12, -4 -10, 0 6 Z" fill="#16A34A" stroke="#14532D" strokeWidth="1" />
            <path d="M 28 8 C 22 -12, 4 -10, 0 6 Z" fill="#22C55E" stroke="#14532D" strokeWidth="1" />
          </g>

          <g
            ref={pointerRef}
            transform="rotate(0 300 18)"
            className={pointerBounce ? 'transition-transform duration-150' : ''}
          >
            {/* Drop shadow */}
            <path
              d="M 276 4 C 276 -12, 324 -12, 324 4 L 304 60 C 302 65, 298 65, 296 60 Z"
              fill="#0F172A"
              opacity="0.24"
              transform="translate(0, 4)"
            />
            {/* Ruby flower-petal clapper */}
            <path
              d="M 277 4 C 277 -12, 323 -12, 323 4 L 304 58 C 302 63, 298 63, 296 58 Z"
              fill="url(#pointerGrad)"
              stroke="#FFFFFF"
              strokeWidth="3.5"
              strokeLinejoin="round"
            />
            {/* Crowning golden blossom pivot on pointer */}
            {[0, 60, 120, 180, 240, 300].map((a) => (
              <ellipse
                key={a}
                cx="300"
                cy="3"
                rx="4.2"
                ry="7"
                fill="#FEF08A"
                stroke="#B45309"
                strokeWidth="0.9"
                transform={`rotate(${a} 300 12)`}
              />
            ))}
            <circle cx="300" cy="12" r="6.5" fill="#F59E0B" stroke="#FFFFFF" strokeWidth="2" />
          </g>
        </svg>
      </div>
    </div>
  );
};
