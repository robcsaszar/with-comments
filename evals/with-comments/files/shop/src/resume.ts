import { listParts, type Part } from "./storage";

export async function resumeUpload(id: string): Promise<number> {
  const parts: Part[] = await listParts(id);
  const last = parts[parts.length - 1];
  return last ? last.number + 1 : 1;
}
