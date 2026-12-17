export const FEEDBACK_SIGN_OFF = "That's it from me… if you need me, give me a shout. There are no silly questions.";

const LOOM = /^https:\/\/(www\.)?loom\.com\/share\/[\w-]+\/?$/;

export function composeFeedback(input: { praise: string; points: string[]; close: string; loom?: string | null }): string {
  const praise = input.praise.trim();
  const close = input.close.trim();
  const points = input.points.map((point) => point.trim()).filter(Boolean);
  if (!praise) throw new Error("Write the praise first.");
  if (points.length === 0) throw new Error("Add at least one point to improve.");
  if (!close) throw new Error("Write an encouraging close.");
  const numbered = points.map((point, index) => `${index + 1}. ${point.replace(/^\d+\.\s*/, "")}`).join("\n");
  const blocks = [praise, numbered, close];
  const loom = (input.loom ?? "").trim();
  if (loom) {
    if (!LOOM.test(loom)) throw new Error("The video link needs to be a Loom share link.");
    blocks.push(`Video: ${loom}`);
  }
  blocks.push(FEEDBACK_SIGN_OFF);
  return blocks.join("\n\n");
}
