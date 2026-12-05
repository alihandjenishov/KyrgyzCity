import { useMemo } from "react";
import { BufferGeometry, Color, Float32BufferAttribute } from "three";

const ranges = [
  {
    z: -132,
    peaks: [12, 19, 16, 22, 35, 21, 39, 29, 42, 30, 37, 19, 25, 15, 12],
    snow: 19,
    base: "#a1b7af",
    rock: "#b1c0b9",
  },
  {
    z: -97,
    peaks: [8, 15, 10, 27, 23, 37, 24, 28, 18, 31, 24, 18, 23, 9, 10],
    snow: 18,
    base: "#869d89",
    rock: "#a5b7a7",
  },
] as const;

export function Mountains() {
  const geometries = useMemo(
    () =>
      ranges.map((range) => {
        const positions: number[] = [];
        const colors: number[] = [];
        const earthy = new Color(range.base);
        const rock = new Color(range.rock);
        const snow = new Color("#e4e8dc");
        const faces = [
          [0, 1, 2],
          [1, 3, 2],
          [2, 3, 4],
          [3, 5, 4],
        ];
        for (let i = 0; i < range.peaks.length - 1; i++) {
          const x = (i - 7) * 17;
          const xNext = x + 17;
          const edge = (n: number) => Math.sin(n * 9.3);
          const a = range.peaks[i];
          const b = range.peaks[i + 1];
          const midA = Math.min(a - 1, range.snow + edge(i + 7) * 3.5);
          const midB = Math.min(b - 1, range.snow + edge(i + 8) * 3.5);
          const points = [
            [x - 2, -5, range.z + 26 + edge(i) * 3],
            [xNext - 2, -5, range.z + 26 + edge(i + 1) * 3],
            [x + edge(i) * 2.5, midA, range.z + 11 + edge(i) * 6],
            [xNext + edge(i + 1) * 2.5, midB, range.z + 11 + edge(i + 1) * 6],
            [x + edge(i) * 4, a, range.z + edge(i) * 10],
            [xNext + edge(i + 1) * 4, b, range.z + edge(i + 1) * 10],
          ];
          faces.forEach((indices, face) => {
            const covered = face > 1 && Math.min(a, b) > range.snow + 1;
            const tint = (covered ? snow : face > 1 ? rock : earthy)
              .clone()
              .multiplyScalar(0.93 + 0.075 * (1 + edge(i * 2 + face)));
            for (const index of indices) {
              positions.push(...points[index]);
              colors.push(tint.r, tint.g, tint.b);
            }
          });
        }
        const geometry = new BufferGeometry();
        geometry.setAttribute("position", new Float32BufferAttribute(positions, 3));
        geometry.setAttribute("color", new Float32BufferAttribute(colors, 3));
        geometry.computeVertexNormals();
        return geometry;
      }),
    [],
  );
  return geometries.map((geometry, index) => (
    <mesh key={index} geometry={geometry}>
      <meshStandardMaterial vertexColors flatShading />
    </mesh>
  ));
}
