const particlePairs = {
  subject: ["이", "가"],
  topic: ["은", "는"],
  object: ["을", "를"],
  with: ["과", "와"],
} as const;

export function withParticle(name: string, kind: keyof typeof particlePairs): string {
  const last = (name.trim().at(-1)?.charCodeAt(0) ?? 0) - 0xac00;
  const hasFinal = last >= 0 && last <= 11171 && last % 28 !== 0;
  return name + particlePairs[kind][hasFinal ? 0 : 1];
}
