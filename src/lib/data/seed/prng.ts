/** Generator acak deterministik (mulberry32) agar data demo selalu sama. */
export class Prng {
  constructor(private s: number) {}

  next(): number {
    this.s = (this.s + 0x6d2b79f5) | 0;
    let t = Math.imul(this.s ^ (this.s >>> 15), 1 | this.s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  }

  int(min: number, max: number): number {
    return min + Math.floor(this.next() * (max - min + 1));
  }

  pick<T>(arr: readonly T[]): T {
    return arr[Math.floor(this.next() * arr.length)];
  }

  chance(p: number): boolean {
    return this.next() < p;
  }

  weighted<T>(opsi: readonly (readonly [T, number])[]): T {
    const total = opsi.reduce((a, [, w]) => a + w, 0);
    let x = this.next() * total;
    for (const [v, w] of opsi) {
      x -= w;
      if (x < 0) return v;
    }
    return opsi[opsi.length - 1][0];
  }
}
