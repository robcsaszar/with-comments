export type Part = { number: number; etag: string };

export async function putPart(id: string, number: number, body: Uint8Array): Promise<Part> {
  const response = await fetch(`https://store.example.com/uploads/${id}/parts/${number}`, {
    method: "PUT",
    body,
  });
  if (!response.ok) throw new Error(`part ${number} failed with ${response.status}`);
  return { number, etag: response.headers.get("etag") ?? "" };
}

export async function listParts(id: string): Promise<Part[]> {
  const response = await fetch(`https://store.example.com/uploads/${id}/parts`);
  return (await response.json()) as Part[];
}
