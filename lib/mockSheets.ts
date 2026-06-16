// lib/mockSheets.ts
// ── MOCK SHEETS ADAPTER ───────────────────────────────────────────
// 나중에 이 함수들의 '속'만 진짜 Google Sheets API 호출로 교체.
// 데이터 구조 = 스프레드시트 "FlippyCard Stack":
//   Deck = 시트 탭 / 카드 = 행 / 컬럼 = Front | Back
// 시그니처만 그대로 유지하면 UI/로직은 안 바뀜.

export type Deck = { id: string; name: string };
export type DeckWithCount = Deck & { count: number };
export type Card = { id: string; front: string; back: string };

let seq = 100;
const uid = () => "id" + ++seq;

let decks: Deck[] = [
  { id: "d1", name: "TOEIC 빈출 단어" },
  { id: "d2", name: "React Native 개념" },
];
let cards: Record<string, Card[]> = {
  d1: [
    { id: "c1", front: "tentative", back: "잠정적인, 확정되지 않은" },
    { id: "c2", front: "in light of ~", back: "~을 고려하여" },
    { id: "c3", front: "comply with", back: "~을 준수하다 (= follow)" },
  ],
  d2: [
    { id: "c4", front: "useState 는 무엇을 반환하나?", back: "[값, setter] 배열" },
    { id: "c5", front: "Expo Go 에서 안 되는 것은?", back: "네이티브 모듈 — dev build 필요" },
  ],
};

const delay = (ms = 120) => new Promise((r) => setTimeout(r, ms));

export const Sheets = {
  async listDecks(): Promise<DeckWithCount[]> {
    await delay();
    return decks.map((d) => ({ ...d, count: (cards[d.id] || []).length }));
  },
  async createDeck(name: string): Promise<Deck> {
    await delay();
    const deck = { id: uid(), name: name.trim() };
    decks.push(deck);
    cards[deck.id] = [];
    return deck;
  },
  async deleteDeck(deckId: string): Promise<void> {
    await delay();
    decks = decks.filter((d) => d.id !== deckId);
    delete cards[deckId];
  },
  async listCards(deckId: string): Promise<Card[]> {
    await delay();
    return [...(cards[deckId] || [])];
  },
  async addCard(deckId: string, front: string, back: string): Promise<Card> {
    await delay();
    const card = { id: uid(), front, back };
    (cards[deckId] = cards[deckId] || []).push(card);
    return card;
  },
  async updateCard(deckId: string, cardId: string, front: string, back: string): Promise<void> {
    await delay();
    const c = (cards[deckId] || []).find((x) => x.id === cardId);
    if (c) { c.front = front; c.back = back; }
  },
  async deleteCard(deckId: string, cardId: string): Promise<void> {
    await delay();
    cards[deckId] = (cards[deckId] || []).filter((x) => x.id !== cardId);
  },
};