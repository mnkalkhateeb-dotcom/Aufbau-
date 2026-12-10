import { ReactNode } from 'react';
/**
 * Eigene Geräte-Illustrationen (kein Foto!). Sie zeigen den Gerätetyp und die Bewegung,
 * ersetzen aber nicht das Bild deines Geräts im Studio – lade dafür ein eigenes Foto hoch.
 */
type P = [number, number];
const BODY = 'var(--tx-2)', STEEL = 'var(--tx-3)', PAD = 'var(--s4)', ACC = 'var(--accent)';
const Limb = ({ p, w = 9, c = BODY }: { p: P[]; w?: number; c?: string }) => <polyline points={p.map(q => q.join(',')).join(' ')} fill="none" stroke={c} strokeWidth={w} strokeLinecap="round" strokeLinejoin="round" />;
const Head = ({ x, y, r = 9.5 }: { x: number; y: number; r?: number }) => <circle cx={x} cy={y} r={r} fill={BODY} />;
const Bar = ({ a, b, w = 5, c = STEEL }: { a: P; b: P; w?: number; c?: string }) => <line x1={a[0]} y1={a[1]} x2={b[0]} y2={b[1]} stroke={c} strokeWidth={w} strokeLinecap="round" />;
const Pad = ({ x, y, w, h, r = 0, rx = 6 }: { x: number; y: number; w: number; h: number; r?: number; rx?: number }) => <rect x={x} y={y} width={w} height={h} rx={rx} fill={PAD} stroke={STEEL} strokeWidth="1.6" transform={`rotate(${r} ${x + w / 2} ${y + h / 2})`} />;
const Stack = ({ x, y = 70, w = 26, h = 120 }: { x: number; y?: number; w?: number; h?: number }) => <g>{Array.from({ length: Math.floor(h / 9) }).map((_, i) => <rect key={i} x={x} y={y + i * 9} width={w} height={7} rx="1.5" fill={i === 4 ? ACC : PAD} stroke={STEEL} strokeWidth="1" opacity={i === 4 ? 1 : .9} />)}<Bar a={[x + w / 2, y - 14]} b={[x + w / 2, y + 4]} w={2.5} /></g>;
const Arrow = ({ d }: { d: string }) => <g><path d={d} fill="none" stroke={ACC} strokeWidth="3" strokeLinecap="round" strokeDasharray="1 6" /><path d={d} fill="none" stroke={ACC} strokeWidth="2.4" strokeLinecap="round" markerEnd="url(#ah)" opacity=".9" /></g>;
const Handle = ({ x, y }: { x: number; y: number }) => <circle cx={x} cy={y} r="5.5" fill={ACC} stroke="var(--bg)" strokeWidth="1.5" />;
const Floor = () => <g><line x1="16" y1="204" x2="304" y2="204" stroke={STEEL} strokeWidth="2.5" strokeLinecap="round" opacity=".6" /></g>;
const Seat = ({ x, y, w = 56 }: { x: number; y: number; w?: number }) => <g><Pad x={x} y={y} w={w} h={11} /><Bar a={[x + w / 2, y + 11]} b={[x + w / 2, 204]} w={6} /></g>;
const Cable = ({ pts }: { pts: P[] }) => <polyline points={pts.map(q => q.join(',')).join(' ')} fill="none" stroke={STEEL} strokeWidth="1.6" strokeDasharray="3 2" />;

const ART: Record<string, () => ReactNode> = {
  chestPress: () => <><Stack x={22} /><Bar a={[62, 204]} b={[62, 56]} w={7} /><Pad x={74} y={64} w={14} h={76} r={4} /><Seat x={70} y={142} /><Bar a={[84, 52]} b={[190, 94]} w={5} /><Cable pts={[[35, 56], [35, 40], [84, 40], [84, 52]]} />
    <Head x={98} y={52} /><Limb p={[[100, 68], [102, 138]]} w={16} /><Limb p={[[102, 140], [152, 138], [154, 196]]} /><Limb p={[[102, 78], [140, 88], [186, 94]]} w={8} /><Handle x={190} y={94} /><Arrow d="M200 96 Q222 98 236 92" /></>,
  inclinePress: () => <><Stack x={22} /><Bar a={[62, 204]} b={[62, 56]} w={7} /><Pad x={72} y={70} w={14} h={80} r={-22} /><Seat x={72} y={146} /><Bar a={[86, 46]} b={[176, 62]} w={5} />
    <Head x={92} y={54} /><Limb p={[[98, 68], [108, 138]]} w={16} /><Limb p={[[108, 142], [158, 140], [160, 196]]} /><Limb p={[[102, 80], [142, 66], [178, 56]]} w={8} /><Handle x={182} y={55} /><Arrow d="M192 64 Q208 52 226 40" /></>,
  shoulderPress: () => <><Stack x={250} /><Bar a={[66, 204]} b={[66, 20]} w={7} /><Bar a={[66, 20]} b={[130, 14]} w={6} /><Pad x={78} y={64} w={14} h={76} /><Seat x={72} y={142} />
    <Head x={103} y={50} /><Limb p={[[103, 66], [104, 138]]} w={16} /><Limb p={[[104, 140], [150, 138], [152, 196]]} /><Limb p={[[104, 78], [92, 52], [100, 24]]} w={8} /><Limb p={[[104, 78], [124, 50], [118, 24]]} w={8} c="var(--tx-2)" /><Handle x={100} y={22} /><Handle x={118} y={22} /><Arrow d="M140 60 L140 24" /></>,
  pecDeck: () => <><Bar a={[160, 204]} b={[160, 150]} w={7} /><Pad x={142} y={92} w={36} h={58} rx={9} /><Pad x={86} y={44} w={14} h={64} r={0} /><Pad x={220} y={44} w={14} h={64} />
    <Head x={160} y={56} /><Limb p={[[160, 70], [160, 134]]} w={30} /><Limb p={[[145, 82], [112, 90], [108, 56]]} w={8} /><Limb p={[[175, 82], [208, 90], [212, 56]]} w={8} /><Limb p={[[148, 134], [128, 160], [128, 200]]} w={10} /><Limb p={[[172, 134], [192, 160], [192, 200]]} w={10} /><Arrow d="M96 120 Q108 130 126 126" /><Arrow d="M224 120 Q212 130 194 126" /></>,
  reverseFly: () => <><Bar a={[160, 204]} b={[160, 150]} w={7} /><Pad x={142} y={78} w={36} h={64} rx={9} />
    <Head x={160} y={58} /><Limb p={[[160, 72], [160, 138]]} w={30} /><Limb p={[[145, 84], [112, 86], [92, 86]]} w={8} /><Limb p={[[175, 84], [208, 86], [228, 86]]} w={8} /><Handle x={90} y={86} /><Handle x={230} y={86} /><Limb p={[[148, 138], [128, 164], [128, 202]]} w={10} /><Limb p={[[172, 138], [192, 164], [192, 202]]} w={10} /><Arrow d="M110 112 Q96 118 84 108" /><Arrow d="M210 112 Q224 118 236 108" /></>,
  lateralRaise: () => <><Bar a={[160, 204]} b={[160, 154]} w={7} /><Pad x={76} y={84} w={14} h={50} r={20} /><Pad x={230} y={84} w={14} h={50} r={-20} />
    <Head x={160} y={56} /><Limb p={[[160, 70], [160, 138]]} w={30} /><Limb p={[[145, 80], [124, 108], [114, 132]]} w={8} /><Limb p={[[175, 80], [196, 108], [206, 132]]} w={8} /><Limb p={[[150, 138], [136, 166], [136, 202]]} w={10} /><Limb p={[[170, 138], [184, 166], [184, 202]]} w={10} /><Arrow d="M104 96 Q92 74 100 56" /><Arrow d="M216 96 Q228 74 220 56" /></>,
  overheadTriceps: () => <><Stack x={252} /><Bar a={[66, 204]} b={[66, 40]} w={7} /><Pad x={78} y={64} w={14} h={76} /><Seat x={72} y={142} /><Pad x={104} y={30} w={30} h={10} />
    <Head x={103} y={54} /><Limb p={[[103, 70], [104, 138]]} w={16} /><Limb p={[[104, 140], [150, 138], [152, 196]]} /><Limb p={[[104, 80], [118, 52], [110, 34]]} w={8} /><Handle x={108} y={32} /><Cable pts={[[108, 32], [140, 12], [264, 12], [264, 56]]} /><Arrow d="M130 36 Q142 50 138 70" /></>,
  seatedDip: () => <><Stack x={252} /><Bar a={[66, 204]} b={[66, 60]} w={7} /><Pad x={78} y={64} w={14} h={76} /><Seat x={72} y={142} /><Bar a={[120, 108]} b={[120, 136]} w={5} />
    <Head x={103} y={50} /><Limb p={[[103, 66], [104, 138]]} w={16} /><Limb p={[[104, 140], [150, 138], [152, 196]]} /><Limb p={[[104, 78], [100, 106], [118, 130]]} w={8} /><Handle x={120} y={130} /><Arrow d="M138 100 L138 136" /></>,
  latPulldown: () => <><Stack x={262} /><Bar a={[40, 204]} b={[40, 6]} w={7} /><Bar a={[40, 6]} b={[160, 6]} w={6} /><Pad x={134} y={128} w={52} h={9} /><Bar a={[160, 137]} b={[160, 204]} w={6} /><Bar a={[84, 26]} b={[236, 26]} w={5} c={ACC} /><Cable pts={[[160, 6], [160, 26]]} />
    <Head x={160} y={70} /><Limb p={[[160, 84], [160, 140]]} w={30} /><Limb p={[[146, 92], [114, 66], [96, 28]]} w={8} /><Limb p={[[174, 92], [206, 66], [224, 28]]} w={8} /><Limb p={[[148, 142], [138, 170], [138, 202]]} w={10} /><Limb p={[[172, 142], [182, 170], [182, 202]]} w={10} /><Arrow d="M250 36 L250 90" /></>,
  tBarRow: () => <><Floor /><Pad x={60} y={80} w={18} h={70} r={22} /><Bar a={[64, 152]} b={[64, 204]} w={7} /><Bar a={[210, 170]} b={[100, 126]} w={5} /><rect x="200" y="150" width="9" height="46" rx="3" fill={PAD} stroke={STEEL} /><rect x="212" y="150" width="9" height="46" rx="3" fill={PAD} stroke={STEEL} />
    <Head x={94} y={66} /><Limb p={[[104, 76], [136, 112]]} w={16} /><Limb p={[[136, 114], [166, 150], [166, 198]]} w={10} /><Limb p={[[110, 84], [116, 118], [112, 128]]} w={8} /><Handle x={104} y={128} /><Arrow d="M122 142 Q108 138 98 112" /></>,
  lowRow: () => <><Stack x={22} /><Bar a={[60, 204]} b={[60, 100]} w={6} /><Pad x={112} y={64} w={14} h={50} /><Seat x={78} y={142} /><Bar a={[192, 204]} b={[192, 170]} w={7} /><Pad x={176} y={164} w={34} h={8} />
    <Head x={104} y={50} /><Limb p={[[104, 66], [100, 136]]} w={16} /><Limb p={[[100, 140], [150, 140], [186, 168]]} /><Limb p={[[104, 80], [128, 98], [150, 100]]} w={8} /><Handle x={154} y={100} /><Cable pts={[[154, 100], [60, 100], [35, 100], [35, 60]]} /><Arrow d="M170 92 Q184 92 200 98" /></>,
  seatedRow: () => <><Stack x={22} /><Bar a={[62, 204]} b={[62, 90]} w={6} /><Pad x={108} y={62} w={14} h={50} /><Seat x={74} y={142} /><Bar a={[190, 204]} b={[190, 172]} w={7} /><Pad x={174} y={166} w={34} h={8} />
    <Head x={96} y={50} /><Limb p={[[96, 66], [92, 136]]} w={16} /><Limb p={[[92, 140], [142, 140], [182, 170]]} /><Limb p={[[98, 80], [88, 98], [124, 100]]} w={8} /><Handle x={134} y={100} /><Cable pts={[[134, 100], [62, 100], [35, 100]]} /><Arrow d="M170 92 Q184 92 200 98" /></>,
  bicepsCurl: () => <><Stack x={252} /><Bar a={[66, 204]} b={[66, 80]} w={7} /><Pad x={76} y={64} w={14} h={76} /><Seat x={72} y={142} /><Pad x={110} y={104} w={50} h={14} r={22} />
    <Head x={103} y={52} /><Limb p={[[103, 68], [104, 138]]} w={16} /><Limb p={[[104, 140], [150, 138], [152, 196]]} /><Limb p={[[106, 80], [140, 112], [158, 84]]} w={8} /><Handle x={160} y={80} /><Arrow d="M172 112 Q186 96 178 76" /></>,
  cableHammer: () => <><Stack x={250} /><Bar a={[226, 204]} b={[226, 40]} w={7} /><Pad x={216} y={186} w={26} h={8} /><Cable pts={[[226, 190], [180, 190], [172, 76]]} />
    <Head x={140} y={36} /><Limb p={[[140, 52], [140, 112]]} w={18} /><Limb p={[[140, 112], [134, 156], [132, 198]]} w={11} /><Limb p={[[146, 112], [152, 156], [154, 198]]} w={11} /><Limb p={[[142, 62], [148, 92], [172, 74]]} w={8} /><Handle x={174} y={74} /><Arrow d="M184 100 Q196 86 186 66" /></>,
  pendulumSquat: () => <><Floor /><Bar a={[50, 30]} b={[168, 196]} w={6} c={STEEL} /><circle cx="50" cy="30" r="7" fill={PAD} stroke={STEEL} strokeWidth="2" /><Pad x={100} y={70} w={34} h={10} r={-12} /><rect x="152" y="192" width="70" height="8" rx="3" fill={PAD} stroke={STEEL} strokeWidth="1.5" />
    <Head x={118} y={52} /><Limb p={[[120, 66], [130, 128]]} w={16} /><Limb p={[[130, 132], [176, 148], [176, 192]]} w={11} /><Limb p={[[112, 78], [124, 92]]} w={7} /><Arrow d="M200 70 Q212 100 204 132" /></>,
  legCurl: () => <><Stack x={252} /><Bar a={[60, 204]} b={[60, 80]} w={7} /><Pad x={74} y={74} w={16} h={72} r={-10} /><Seat x={70} y={146} w={70} /><Pad x={104} y={128} w={46} h={9} />
    <Head x={96} y={58} /><Limb p={[[98, 72], [102, 138]]} w={16} /><Limb p={[[104, 142], [152, 140], [150, 184]]} w={10} /><Pad x={141} y={176} w={26} h={11} rx={5} /><Arrow d="M172 140 Q184 164 168 184" /></>,
  legExtension: () => <><Stack x={252} /><Bar a={[60, 204]} b={[60, 80]} w={7} /><Pad x={74} y={74} w={16} h={72} r={8} /><Seat x={70} y={146} w={76} />
    <Head x={96} y={58} /><Limb p={[[98, 72], [102, 138]]} w={16} /><Limb p={[[104, 142], [152, 140], [208, 128]]} w={10} /><Pad x={196} y={118} w={14} h={26} rx={5} /><Bar a={[150, 160]} b={[150, 204]} w={0} /><Arrow d="M218 150 Q232 134 222 112" /></>,
  hipThrust: () => <><Floor /><Pad x={40} y={134} w={62} h={50} rx={7} /><Bar a={[60, 184]} b={[60, 204]} w={6} /><Bar a={[84, 184]} b={[84, 204]} w={6} />
    <Head x={58} y={110} /><Limb p={[[66, 124], [86, 128], [136, 118]]} w={15} /><Limb p={[[138, 120], [182, 132], [184, 196]]} w={11} /><rect x="124" y="98" width="8" height="40" rx="2" fill={ACC} /><rect x="136" y="98" width="8" height="40" rx="2" fill={ACC} /><Bar a={[104, 118]} b={[166, 118]} w={5} /><Arrow d="M150 94 L150 62" /></>,
  calfRaise: () => <><Floor /><Bar a={[90, 204]} b={[90, 40]} w={7} /><Bar a={[220, 204]} b={[220, 40]} w={7} /><Pad x={120} y={50} w={60} h={12} /><Stack x={236} y={80} h={110} /><rect x="116" y="192" width="70" height="12" rx="3" fill={PAD} stroke={STEEL} strokeWidth="1.6" />
    <Head x={150} y={34} /><Limb p={[[150, 50], [150, 118]]} w={19} /><Limb p={[[146, 120], [146, 170], [150, 190]]} w={11} /><Limb p={[[154, 120], [154, 170], [158, 188]]} w={11} /><Arrow d="M186 150 L186 112" /></>,
  abCrunch: () => <><Stack x={252} /><Bar a={[66, 204]} b={[66, 90]} w={7} /><Pad x={74} y={96} w={14} h={50} /><Seat x={72} y={146} w={60} /><Pad x={128} y={78} w={14} h={36} rx={5} />
    <Head x={142} y={80} /><Limb p={[[132, 92], [112, 118], [100, 140]]} w={16} /><Limb p={[[104, 142], [150, 140], [152, 196]]} w={10} /><Limb p={[[132, 98], [138, 108]]} w={7} /><Arrow d="M156 90 Q170 110 154 134" /></>,
  pushdown: () => <><Stack x={252} /><Bar a={[226, 204]} b={[226, 12]} w={7} /><Bar a={[226, 14]} b={[150, 14]} w={6} /><Cable pts={[[150, 14], [150, 84]]} /><Bar a={[134, 84]} b={[170, 84]} w={5} c={ACC} />
    <Head x={150} y={38} /><Limb p={[[150, 52], [150, 112]]} w={18} /><Limb p={[[146, 112], [140, 156], [138, 198]]} w={11} /><Limb p={[[154, 112], [160, 156], [162, 198]]} w={11} /><Limb p={[[152, 64], [156, 88], [152, 86]]} w={8} /><Arrow d="M186 64 L186 108" /></>,
  smithRdl: () => <><Floor /><Bar a={[200, 204]} b={[200, 14]} w={6} /><Bar a={[120, 150]} b={[200, 150]} w={4} /><rect x="108" y="130" width="9" height="42" rx="3" fill={ACC} /><rect x="120" y="130" width="9" height="42" rx="3" fill={ACC} />
    <Head x={176} y={104} /><Limb p={[[166, 112], [128, 126], [112, 120]]} w={16} /><Limb p={[[112, 122], [118, 160], [120, 198]]} w={11} /><Limb p={[[152, 122], [138, 140]]} w={7} /><Arrow d="M96 160 Q86 120 100 92" /></>,
  legPress: () => <><Floor /><Bar a={[60, 190]} b={[250, 40]} w={6} /><Pad x={62} y={120} w={18} h={74} r={36} /><Pad x={72} y={168} w={36} h={10} r={-8} /><Pad x={176} y={46} w={14} h={64} r={36} /><rect x="206" y="60" width="9" height="40" rx="2" fill={ACC} transform="rotate(36 210 80)" />
    <Head x={74} y={128} /><Limb p={[[84, 136], [106, 168]]} w={16} /><Limb p={[[108, 168], [150, 118], [186, 92]]} w={11} /><Arrow d="M232 118 Q246 96 238 70" /></>,
  adductor: () => <><Bar a={[160, 204]} b={[160, 150]} w={7} /><Pad x={142} y={134} w={36} h={12} /><Pad x={86} y={156} w={14} h={40} r={-14} /><Pad x={220} y={156} w={14} h={40} r={14} />
    <Head x={160} y={46} /><Limb p={[[160, 60], [160, 128]]} w={30} /><Limb p={[[150, 130], [112, 158], [112, 200]]} w={12} /><Limb p={[[170, 130], [208, 158], [208, 200]]} w={12} /><Limb p={[[145, 76], [130, 100], [138, 120]]} w={8} /><Limb p={[[175, 76], [190, 100], [182, 120]]} w={8} /><Arrow d="M100 176 Q112 188 130 184" /><Arrow d="M220 176 Q208 188 190 184" /></>,
};
export const ART_KEYS = Object.keys(ART);
export function MachineArt({ art, label }: { art: string; label?: string }) {
  const draw = ART[art] ?? ART.chestPress;
  return <svg viewBox="0 0 320 220" role="img" aria-label={label ?? 'Geräte-Illustration'}>
    <defs><marker id="ah" viewBox="0 0 10 10" refX="7" refY="5" markerWidth="5.5" markerHeight="5.5" orient="auto-start-reverse"><path d="M1 1 L9 5 L1 9 Z" fill="var(--accent)" /></marker></defs>
    <ellipse cx="160" cy="205" rx="120" ry="5" fill="var(--bg)" opacity=".35" />{draw()}
  </svg>;
}
