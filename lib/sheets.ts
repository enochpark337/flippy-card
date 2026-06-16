// lib/sheets.ts
// ── REAL GOOGLE SHEETS ADAPTER ──
// mockSheets.ts와 똑같은 인터페이스. import 경로만 바꾸면 교체됨.
// Deck = 시트 탭(deck.id = sheetId) / 카드 = 행(card.id = 행번호) / 1행 = [Front, Back] 헤더
import { gapi } from "./googleApi";

export type Deck = { id: string; name: string };
export type DeckWithCount = Deck & { count: number };
export type Card = { id: string; front: string; back: string };

const FILE_NAME = "FlippyCard Stack";
const DRIVE = "https://www.googleapis.com/drive/v3";
const SHEETS = "https://sheets.googleapis.com/v4/spreadsheets";

let spreadsheetId: string | null = null;
const titleById = new Map<string, string>(); // sheetId → 탭 제목

const q1 = (t: string) => `'${t.replace(/'/g, "''")}'`;       // A1 표기용 제목 escape
const enc = (s: string) => encodeURIComponent(s);

async function ensureSpreadsheet(): Promise<string> {
  if (spreadsheetId) return spreadsheetId;
  const query = enc(`name='${FILE_NAME}' and mimeType='application/vnd.google-apps.spreadsheet' and trashed=false`);
  const found = await gapi(`${DRIVE}/files?q=${query}&fields=files(id,name)`);
  if (found.files?.length) {
    spreadsheetId = found.files[0].id;
  } else {
    const created = await gapi(SHEETS, {
      method: "POST",
      body: JSON.stringify({ properties: { title: FILE_NAME } }),
    });
    spreadsheetId = created.spreadsheetId;
  }
  return spreadsheetId!;
}

async function resolveTitle(deckId: string): Promise<string> {
  if (titleById.has(deckId)) return titleById.get(deckId)!;
  await Sheets.listDecks(); // 캐시 갱신
  return titleById.get(deckId) || "";
}

export const Sheets = {
  async listDecks(): Promise<DeckWithCount[]> {
    const id = await ensureSpreadsheet();
    const meta = await gapi(`${SHEETS}/${id}?fields=sheets.properties(sheetId,title)`);
    const props = (meta.sheets || []).map((s: any) => s.properties);
    titleById.clear();
    if (!props.length) return [];
    const ranges = props.map((p: any) => `ranges=${enc(`${q1(p.title)}!A:B`)}`).join("&");
    const batch = await gapi(`${SHEETS}/${id}/values:batchGet?${ranges}`);
    const vrs = batch.valueRanges || [];
    const decks: DeckWithCount[] = [];
    props.forEach((p: any, i: number) => {
      const values: string[][] = vrs[i]?.values || [];
      const h = values[0] || [];
      if (h[0] !== "Front" || h[1] !== "Back") return; // 헤더 없는 기본 시트는 무시
      titleById.set(String(p.sheetId), p.title);
      decks.push({ id: String(p.sheetId), name: p.title, count: Math.max(0, values.length - 1) });
    });
    return decks;
  },

  async createDeck(name: string): Promise<Deck> {
    const id = await ensureSpreadsheet();
    const title = name.trim();
    const res = await gapi(`${SHEETS}/${id}:batchUpdate`, {
      method: "POST",
      body: JSON.stringify({ requests: [{ addSheet: { properties: { title } } }] }),
    });
    const sheetId = res.replies[0].addSheet.properties.sheetId;
    await gapi(`${SHEETS}/${id}/values/${enc(`${q1(title)}!A1:B1`)}?valueInputOption=RAW`, {
      method: "PUT",
      body: JSON.stringify({ values: [["Front", "Back"]] }),
    });
    titleById.set(String(sheetId), title);
    return { id: String(sheetId), name: title };
  },

  async deleteDeck(deckId: string): Promise<void> {
    const id = await ensureSpreadsheet();
    await gapi(`${SHEETS}/${id}:batchUpdate`, {
      method: "POST",
      body: JSON.stringify({ requests: [{ deleteSheet: { sheetId: Number(deckId) } }] }),
    });
    titleById.delete(deckId);
  },

  async listCards(deckId: string): Promise<Card[]> {
    const id = await ensureSpreadsheet();
    const title = await resolveTitle(deckId);
    if (!title) return [];
    const data = await gapi(`${SHEETS}/${id}/values/${enc(`${q1(title)}!A2:B`)}`);
    const rows: string[][] = data.values || [];
    return rows.map((r, i) => ({ id: String(i + 2), front: r[0] || "", back: r[1] || "" }));
  },

  async addCard(deckId: string, front: string, back: string): Promise<Card> {
    const id = await ensureSpreadsheet();
    const title = await resolveTitle(deckId);
    await gapi(`${SHEETS}/${id}/values/${enc(`${q1(title)}!A:B`)}:append?valueInputOption=RAW&insertDataOption=INSERT_ROWS`, {
      method: "POST",
      body: JSON.stringify({ values: [[front, back]] }),
    });
    return { id: "new", front, back }; // 호출부에서 곧 listCards로 다시 읽음
  },

  async updateCard(deckId: string, cardId: string, front: string, back: string): Promise<void> {
    const id = await ensureSpreadsheet();
    const title = await resolveTitle(deckId);
    await gapi(`${SHEETS}/${id}/values/${enc(`${q1(title)}!A${cardId}:B${cardId}`)}?valueInputOption=RAW`, {
      method: "PUT",
      body: JSON.stringify({ values: [[front, back]] }),
    });
  },

  async deleteCard(deckId: string, cardId: string): Promise<void> {
    const id = await ensureSpreadsheet();
    const row = Number(cardId);
    await gapi(`${SHEETS}/${id}:batchUpdate`, {
      method: "POST",
      body: JSON.stringify({
        requests: [{ deleteDimension: { range: { sheetId: Number(deckId), dimension: "ROWS", startIndex: row - 1, endIndex: row } } }],
      }),
    });
  },
};