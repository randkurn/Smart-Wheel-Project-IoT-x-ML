// Visual 3D (opsional): kursi roda mengikuti pitch/roll rata-rata IMU dari /wheelchair/live,
// roda berputar sesuai encoder, cincin lantai berwarna sesuai kelas jalan.
// Geometri disusun dari primitif mengikuti CAD tim (roda besar belakang, caster depan,
// sandaran + pegangan, armrest, footrest, bumper). Ganti dengan GLTF hasil ekspor CAD bila tersedia.
import { OrbitControls } from '@react-three/drei';
import { Canvas, useFrame } from '@react-three/fiber';
import { Suspense, useRef } from 'react';
import * as THREE from 'three';
import { ROAD_META } from '../../config';
import { useDashboard } from '../../data/store';
import Card from '../Card';

interface Live {
  /** derajat */
  pitch: number; roll: number;
  /** putaran roda (rad/s) */
  spin: number; color: string;
}

/** Pulsa encoder per putaran roda tidak dikirim firmware; nilai ini hanya untuk animasi. */
const PULSES_PER_RAD = 60;

const C = {
  body: '#d7dde5',
  seat: '#3f6fa8',
  back: '#8a929e',
  arm: '#3f9a98',
  foot: '#5fbf9a',
  caster: '#d9a63a',
  bumper: '#d1612a',
  tire: '#1f2328',
  hub: '#5c6470',
};

function Wheel({ position, radius, width, spinRef }: {
  position: [number, number, number]; radius: number; width: number; spinRef: React.RefObject<THREE.Group>;
}) {
  return (
    <group position={position}>
      <group ref={spinRef}>
        <mesh rotation={[Math.PI / 2, 0, 0]}>
          <cylinderGeometry args={[radius, radius, width, 40]} />
          <meshStandardMaterial color={C.tire} roughness={0.9} />
        </mesh>
        <mesh rotation={[Math.PI / 2, 0, 0]}>
          <cylinderGeometry args={[radius * 0.72, radius * 0.72, width + 0.004, 32]} />
          <meshStandardMaterial color={C.hub} metalness={0.3} roughness={0.5} />
        </mesh>
        {/* jari-jari agar putaran terlihat */}
        <mesh position={[0, 0, 0]}>
          <boxGeometry args={[radius * 1.4, 0.012, width + 0.008]} />
          <meshStandardMaterial color="#9aa3ad" />
        </mesh>
      </group>
    </group>
  );
}

function Chair({ live }: { live: React.MutableRefObject<Live> }) {
  const root = useRef<THREE.Group>(null);
  const bodyMat = useRef<THREE.MeshStandardMaterial>(null);
  const ring = useRef<THREE.MeshBasicMaterial>(null);
  const wl = useRef<THREE.Group>(null);
  const wr = useRef<THREE.Group>(null);

  useFrame((_, dt) => {
    const { pitch: pDeg, roll: rDeg, spin, color } = live.current;
    // dibesarkan 2x agar kemiringan kecil tetap terlihat
    const roll = THREE.MathUtils.degToRad(rDeg) * 2;
    const pitch = THREE.MathUtils.degToRad(pDeg) * 2;
    if (root.current) {
      root.current.rotation.x = THREE.MathUtils.lerp(root.current.rotation.x, roll, 0.15);
      root.current.rotation.z = THREE.MathUtils.lerp(root.current.rotation.z, -pitch, 0.15);
    }
    if (wl.current) wl.current.rotation.z -= spin * dt;
    if (wr.current) wr.current.rotation.z -= spin * dt;
    bodyMat.current?.emissive.set(color);
    ring.current?.color.set(color);
  });

  // Sumbu: +x = depan, +y = atas, +z = kanan. Satuan ~ meter (prototipe 40 cm).
  return (
    <group>
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.001, 0]}>
        <ringGeometry args={[0.3, 0.33, 64]} />
        <meshBasicMaterial ref={ring} transparent opacity={0.7} />
      </mesh>
      <group ref={root} position={[0, 0, 0]}>
        {/* bodi */}
        <mesh position={[0.02, 0.15, 0]} castShadow>
          <boxGeometry args={[0.34, 0.14, 0.26]} />
          <meshStandardMaterial ref={bodyMat} color={C.body} emissiveIntensity={0.18} roughness={0.6} />
        </mesh>
        {/* dudukan */}
        <mesh position={[0.02, 0.232, 0]} castShadow>
          <boxGeometry args={[0.36, 0.025, 0.27]} />
          <meshStandardMaterial color={C.seat} roughness={0.7} />
        </mesh>
        {/* sandaran miring */}
        <mesh position={[-0.165, 0.33, 0]} rotation={[0, 0, -0.18]} castShadow>
          <boxGeometry args={[0.025, 0.2, 0.25]} />
          <meshStandardMaterial color={C.back} roughness={0.6} />
        </mesh>
        {/* pegangan dorong */}
        {[-0.115, 0.115].map((z) => (
          <mesh key={z} position={[-0.2, 0.44, z]} rotation={[0, 0, -0.1]}>
            <boxGeometry args={[0.06, 0.018, 0.022]} />
            <meshStandardMaterial color={C.back} />
          </mesh>
        ))}
        {/* armrest */}
        {[-0.14, 0.14].map((z) => (
          <group key={z} position={[0.03, 0, z]}>
            <mesh position={[0, 0.315, 0]}>
              <boxGeometry args={[0.22, 0.018, 0.022]} />
              <meshStandardMaterial color={C.arm} />
            </mesh>
            {[-0.07, 0.06].map((x) => (
              <mesh key={x} position={[x, 0.24, 0]}>
                <boxGeometry args={[0.025, 0.15, 0.012]} />
                <meshStandardMaterial color={C.arm} />
              </mesh>
            ))}
          </group>
        ))}
        {/* footrest */}
        <mesh position={[0.21, 0.11, 0]}>
          <boxGeometry args={[0.07, 0.02, 0.22]} />
          <meshStandardMaterial color={C.foot} />
        </mesh>
        <mesh position={[0.185, 0.14, 0]}>
          <boxGeometry args={[0.02, 0.07, 0.22]} />
          <meshStandardMaterial color={C.foot} />
        </mesh>
        {/* bumper belakang */}
        <mesh position={[-0.2, 0.075, 0]}>
          <boxGeometry args={[0.04, 0.04, 0.2]} />
          <meshStandardMaterial color={C.bumper} />
        </mesh>
        {/* sensor ToF di depan */}
        <mesh position={[0.2, 0.08, 0]}>
          <boxGeometry args={[0.015, 0.02, 0.04]} />
          <meshStandardMaterial color="#111827" emissive="#38bdf8" emissiveIntensity={0.6} />
        </mesh>
        {/* roda besar belakang (penggerak) */}
        <Wheel position={[-0.09, 0.065, -0.155]} radius={0.065} width={0.028} spinRef={wl} />
        <Wheel position={[-0.09, 0.065, 0.155]} radius={0.065} width={0.028} spinRef={wr} />
        {/* caster depan */}
        {[-0.09, 0.09].map((z) => (
          <group key={z} position={[0.13, 0, z]}>
            <mesh position={[0, 0.07, 0]}>
              <boxGeometry args={[0.04, 0.03, 0.04]} />
              <meshStandardMaterial color={C.caster} />
            </mesh>
            <mesh position={[0, 0.025, 0]} rotation={[Math.PI / 2, 0, 0]}>
              <cylinderGeometry args={[0.025, 0.025, 0.018, 24]} />
              <meshStandardMaterial color={C.tire} />
            </mesh>
          </group>
        ))}
      </group>
    </group>
  );
}

export default function Wheelchair3D({ height = 260 }: { height?: number }) {
  const d = useDashboard((s) => s.live);
  const online = useDashboard((s) => s.online);
  const color = !d || !online ? '#94a3b8' : d.brake_manual ? '#ef4444' : ROAD_META[d.road_class].bar;
  const pitch = d?.raw_pitch_mean ?? 0;
  const roll = d?.raw_roll_mean ?? 0;

  const live = useRef<Live>({ pitch: 0, roll: 0, spin: 0, color });
  live.current = { pitch, roll, spin: d && online ? d.raw_enc_speed_avg / PULSES_PER_RAD : 0, color };

  return (
    <Card
      title="Visual 3D Kursi Roda"
      subtitle="Kemiringan dari pitch/roll IMU · seret untuk memutar"
      stale={d != null && !online}
      right={d && <span className="pill" style={{ color, borderColor: color }}><span className="dot" />{d.brake_manual ? 'Rem aktif' : ROAD_META[d.road_class].label}</span>}
    >
      <div className="scene" style={{ height }}>
        <Canvas shadows camera={{ position: [0.55, 0.42, 0.62], fov: 40 }} dpr={[1, 2]}>
          <Suspense fallback={null}>
            <ambientLight intensity={0.55} />
            <directionalLight position={[1, 2, 1]} intensity={1.2} castShadow />
            <directionalLight position={[-1, 1, -1]} intensity={0.35} />
            <gridHelper args={[1.4, 28, '#3aa69b', '#14655d']} />
            <Chair live={live} />
            <OrbitControls target={[0, 0.17, 0]} enablePan={false} minDistance={0.4} maxDistance={1.8} />
          </Suspense>
        </Canvas>
      </div>
      <div className="stat-row">
        <div className="stat"><div className="label">Pitch</div><div className="value mono">{d ? `${pitch.toFixed(1)}°` : '—'}</div></div>
        <div className="stat"><div className="label">Roll</div><div className="value mono">{d ? `${roll.toFixed(1)}°` : '—'}</div></div>
        <div className="stat"><div className="label">Encoder</div><div className="value mono">{d ? `${d.raw_enc_speed_avg.toFixed(0)} p/s` : '—'}</div></div>
      </div>
    </Card>
  );
}
