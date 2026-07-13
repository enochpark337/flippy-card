import { useEffect, useState, useCallback } from "react";
import {
  View, Text, StyleSheet, Pressable, FlatList,
  TextInput, Modal, Alert, ActivityIndicator, ScrollView,
  KeyboardAvoidingView, Platform, BackHandler,
} from "react-native";
import { SafeAreaView, useSafeAreaInsets } from "react-native-safe-area-context";
import { GoogleSignin, GoogleSigninButton } from "@react-native-google-signin/google-signin";
import { router, useFocusEffect } from "expo-router";
import * as MailComposer from "expo-mail-composer";
import { Sheets, type DeckWithCount, type Card, type Deck } from "../../lib/sheets";
import { t } from "../../lib/i18n";
GoogleSignin.configure({
  webClientId: process.env.EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID,
  scopes: ["https://www.googleapis.com/auth/drive.file"],
  offlineAccess: true,
});
const FEEDBACK_EMAIL = "feedback@enowiz.com";
const C = { paper: "#FBF6EC", ink: "#211D1A", soft: "#6A6056", faint: "#9A8F80", accent: "#D14528", line: "#E5DCCB", green: "#2F9E5B" };
type SortKey = "added" | "recent" | "az" | "za" | "shuffle";
const SORT_LABELS: Record<SortKey, string> = {
  added: t.sortAdded, recent: t.sortRecent, az: t.sortAz, za: t.sortZa, shuffle: t.sortShuffle,
};
const SORT_SHORT: Record<SortKey, string> = {
  added: t.sortShortAdded, recent: t.sortShortRecent, az: t.sortShortAz, za: t.sortShortZa, shuffle: t.sortShortShuffle,
};
function sortCards(cards: Card[], key: SortKey, seed: number): Card[] {
  const arr = [...cards];
  switch (key) {
    case "added": return arr.sort((a, b) => Number(a.id) - Number(b.id));
    case "recent": return arr.sort((a, b) => Number(b.id) - Number(a.id));
    case "az": return arr.sort((a, b) => a.front.localeCompare(b.front, "ko"));
    case "za": return arr.sort((a, b) => b.front.localeCompare(a.front, "ko"));
    case "shuffle": {
      let s = seed || 1;
      const rand = () => { s = (s * 9301 + 49297) % 233280; return s / 233280; };
      for (let i = arr.length - 1; i > 0; i--) {
        const j = Math.floor(rand() * (i + 1));
        [arr[i], arr[j]] = [arr[j], arr[i]];
      }
      return arr;
    }
  }
}
export default function HomeScreen() {
  const insets = useSafeAreaInsets();
  const [user, setUser] = useState<any>(null);
  const [view, setView] = useState<"decks" | "cards">("decks");
  const [decks, setDecks] = useState<DeckWithCount[]>([]);
  const [deck, setDeck] = useState<Deck | null>(null);
  const [cards, setCards] = useState<Card[]>([]);
  const [loading, setLoading] = useState(false);
  const [sortKey, setSortKey] = useState<SortKey>("added");
  const [sortSeed, setSortSeed] = useState(1);
  const [sortModal, setSortModal] = useState(false);
  const visibleCards = sortCards(cards, sortKey, sortSeed);
  const pickSort = (k: SortKey) => {
    setSortKey(k);
    if (k === "shuffle") setSortSeed(Date.now() % 233280);
    setSortModal(false);
  };
  const [selecting, setSelecting] = useState(false);
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [deckModal, setDeckModal] = useState(false);
  const [deckName, setDeckName] = useState("");
  const [cardModal, setCardModal] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [front, setFront] = useState("");
  const [back, setBack] = useState("");
  // 매뉴얼 + 피드백
  const [manualModal, setManualModal] = useState(false);
  const [feedback, setFeedback] = useState("");
  const signIn = async () => {
    try {
      await GoogleSignin.hasPlayServices();
      const res: any = await GoogleSignin.signIn();
      setUser(res.data?.user ?? res.user);
    } catch (e: any) {
      Alert.alert(t.loginError, e?.message ?? String(e));
    }
  };
  const signOut = async () => { await GoogleSignin.signOut(); setUser(null); };
  const loadDecks = async () => { setDecks(await Sheets.listDecks()); };
  useEffect(() => { if (user) loadDecks(); }, [user]);

// 현재 화면에 맞게 드라이브에서 최신 데이터 다시 불러오기
const refresh = async () => {
  setLoading(true);
  try {
    if (view === "cards" && deck) {
      setCards(await Sheets.listCards(deck.id));
    }
    await loadDecks(); // 덱 개수/목록도 갱신
  } catch (e: any) {
    Alert.alert(t.loginError, e?.message ?? String(e));
  } finally {
    setLoading(false);
  }
};

  // 안드로이드 하드웨어 back 버튼 처리 (Home 탭 포커스 시에만)
  useFocusEffect(
    useCallback(() => {
      const onBack = () => {
        if (manualModal) { setManualModal(false); return true; }
        if (cardModal) { setCardModal(false); return true; }
        if (deckModal) { setDeckModal(false); return true; }
        if (sortModal) { setSortModal(false); return true; }
        if (selecting) { exitSelect(); return true; }
        if (view === "cards") { setView("decks"); return true; }
        return false; // 덱 목록(최상위) → 기본 동작(앱 종료)
      };
      const sub = BackHandler.addEventListener("hardwareBackPress", onBack);
      return () => sub.remove();
    }, [manualModal, cardModal, deckModal, sortModal, selecting, view])
  );

  const exitSelect = () => { setSelecting(false); setSelected(new Set()); };
  const enterSelect = (id: string) => { setSelecting(true); setSelected(new Set([id])); };
  const toggleSelect = (id: string) => {
    setSelected((prev) => {
      const next = new Set(prev);
      next.has(id) ? next.delete(id) : next.add(id);
      return next;
    });
  };
  const openDeck = async (d: Deck) => {
    setDeck(d); setLoading(true); setView("cards");
    setCards(await Sheets.listCards(d.id)); setLoading(false);
  };
  const createDeck = async () => {
    if (!deckName.trim()) return;
    const d = await Sheets.createDeck(deckName);
    setDeckName(""); setDeckModal(false);
    await loadDecks(); openDeck(d);
  };
  const openAddCard = () => { setEditingId(null); setFront(""); setBack(""); setCardModal(true); };
  const openEditCard = (c: Card) => { setEditingId(c.id); setFront(c.front); setBack(c.back); setCardModal(true); };
  const saveCard = async () => {
    if (!front.trim() && !back.trim()) return;
    if (!deck) return;
    if (editingId) await Sheets.updateCard(deck.id, editingId, front, back);
    else await Sheets.addCard(deck.id, front, back);
    setCardModal(false);
    setCards(await Sheets.listCards(deck.id)); loadDecks();
  };
  const deleteSelected = () => {
    const n = selected.size;
    if (!n) return;
    const isDecks = view === "decks";
    Alert.alert(
      isDecks ? t.deleteDeckTitle : t.deleteCardTitle,
      isDecks ? t.deleteDeckMsg(n) : t.deleteCardMsg(n),
      [
        { text: t.cancel, style: "cancel" },
        {
          text: t.confirmDelete, style: "destructive",
          onPress: async () => {
            const ids = [...selected];
            if (isDecks) {
              for (const id of ids) await Sheets.deleteDeck(id);
              exitSelect(); await loadDecks();
            } else if (deck) {
              const sorted = ids.sort((a, b) => Number(b) - Number(a));
              for (const id of sorted) await Sheets.deleteCard(deck.id, id);
              exitSelect();
              setCards(await Sheets.listCards(deck.id)); loadDecks();
            }
          },
        },
      ]
    );
  };
  // ── 피드백 메일 보내기 ──
  const sendFeedback = async () => {
    if (!feedback.trim()) { Alert.alert(t.feedbackEmptyl); return; }
    const available = await MailComposer.isAvailableAsync();
    if (!available) { Alert.alert(t.mailErrorTitle, t.mailErrorBody); return; }
    await MailComposer.composeAsync({
      recipients: [FEEDBACK_EMAIL],
      subject: "Flippy Card Feedback",
      body: feedback,
    });
    setFeedback("");
    setManualModal(false);
  };
  if (!user) {
    return (
      <SafeAreaView style={styles.center}>
        <Text style={styles.brand}>Flippy Card</Text>
        <Text style={styles.tagline}>{t.tagline}</Text>
        <View style={{ height: 24 }} />
        <GoogleSigninButton size={GoogleSigninButton.Size.Wide} color={GoogleSigninButton.Color.Dark} onPress={signIn} />
      </SafeAreaView>
    );
  }
  const Check = ({ on }: { on: boolean }) => (
    <View style={[styles.check, on && styles.checkOn]}>
      {on && <Text style={styles.checkMark}>✓</Text>}
    </View>
  );
  const ManualItem = ({ title, body }: { title: string; body: string }) => (
    <View style={styles.mItem}>
      <Text style={styles.mItemTitle}>{title}</Text>
      <Text style={styles.mItemBody}>{body}</Text>
    </View>
  );
  return (
    <SafeAreaView style={styles.screen}>
      <View style={styles.topbar}>
        {selecting ? (
          <>
            <Pressable onPress={exitSelect} hitSlop={10}><Text style={styles.back}>✕ {t.cancel}</Text></Pressable>
            <View style={{ flex: 1 }} />
            <Text style={styles.selCount}>{t.selected(selected.size)}</Text>
          </>
        ) : (
          <>
            {view === "cards" ? (
              <Pressable onPress={() => setView("decks")} hitSlop={10}><Text style={styles.back}>‹ {t.decks}</Text></Pressable>
            ) : (
              <Text style={styles.logo}>Flippy Card</Text>
            )}
            <View style={{ flex: 1 }} />
            <Pressable onPress={refresh} hitSlop={10} disabled={loading}><Text style={styles.manualBtn}>⟳ {t.refresh}</Text></Pressable>
            <Pressable onPress={() => setManualModal(true)} hitSlop={10} style={{ marginLeft: 16 }}><Text style={styles.manualBtn}>{t.manual}</Text></Pressable>
            <Pressable onPress={signOut} hitSlop={10} style={{ marginLeft: 16 }}><Text style={styles.signout}>{t.logout}</Text></Pressable>
          </>
        )}
      </View>
      {view === "decks" ? (
        <FlatList
          data={decks}
          keyExtractor={(d) => d.id}
          contentContainerStyle={styles.list}
          ListHeaderComponent={
            selecting ? null : (
              <View style={styles.listHead}>
                <Text style={styles.h2}>{t.decks}</Text>
                <Pressable style={styles.addBtn} onPress={() => setDeckModal(true)}>
                  <Text style={styles.addBtnText}>＋ {t.newDeck}</Text>
                </Pressable>
              </View>
            )
          }
          ListEmptyComponent={<Text style={styles.empty}>{t.noDecks}</Text>}
          renderItem={({ item }) => {
            const on = selected.has(item.id);
            return (
              <Pressable
                style={[styles.row, on && styles.rowOn]}
                onPress={() => (selecting ? toggleSelect(item.id) : openDeck(item))}
                onLongPress={() => enterSelect(item.id)}
              >
                {selecting ? <Check on={on} /> : <View style={styles.dot} />}
                <Text style={styles.rowTitle} numberOfLines={1}>{item.name}</Text>
                <Text style={styles.count}>{item.count}</Text>
              </Pressable>
            );
          }}
        />
      ) : (
        <>
          {!selecting && (
            <View style={styles.cardHead}>
              <Text style={styles.deckTitle} numberOfLines={1}>{deck?.name}</Text>
              <View style={styles.cardHeadBtns}>
                <Pressable style={styles.sortBtn} onPress={() => setSortModal(true)}>
                  <Text style={styles.sortBtnText}>↕ {SORT_SHORT[sortKey]}</Text>
                </Pressable>
                <Pressable style={styles.flipBtn} onPress={() => router.push({ pathname: "/flip", params: { deckId: deck!.id, deckName: deck!.name, sort: sortKey, seed: String(sortSeed) } })}>
                  <Text style={styles.flipBtnText}>▶ {t.flipMode}</Text>
                </Pressable>
                <Pressable style={styles.addBtn} onPress={openAddCard}>
                  <Text style={styles.addBtnText}>＋ {t.addCard}</Text>
                </Pressable>
              </View>
            </View>
          )}
          {loading ? (
            <ActivityIndicator style={{ marginTop: 40 }} color={C.accent} />
          ) : (
            <FlatList
              data={visibleCards}
              keyExtractor={(c) => c.id}
              contentContainerStyle={styles.list}
              ListEmptyComponent={<Text style={styles.empty}>{t.noCards}</Text>}
              renderItem={({ item, index }) => {
                const on = selected.has(item.id);
                return (
                  <Pressable
                    style={[styles.cardRow, on && styles.rowOn]}
                    onPress={() => (selecting ? toggleSelect(item.id) : openEditCard(item))}
                    onLongPress={() => enterSelect(item.id)}
                  >
                    {selecting ? <Check on={on} /> : <Text style={styles.cardNum}>{index + 1}</Text>}
                    <View style={{ flex: 1 }}>
                      <Text style={styles.cardFront} numberOfLines={2}>{item.front || "—"}</Text>
                      <Text style={styles.cardBack} numberOfLines={3} ellipsizeMode="tail">{item.back || "—"}</Text>
                    </View>
                  </Pressable>
                );
              }}
            />
          )}
        </>
      )}
      {selecting && (
        <View style={styles.deleteBar}>
          <Pressable
            style={[styles.deleteBtn, selected.size === 0 && styles.deleteBtnOff]}
            onPress={deleteSelected}
            disabled={selected.size === 0}
          >
            <Text style={styles.deleteBtnText}>{t.delete(selected.size)}</Text>
          </Pressable>
        </View>
      )}
      <Modal visible={deckModal} transparent animationType="fade" onRequestClose={() => setDeckModal(false)}>
        <View style={styles.overlay}>
          <View style={styles.modal}>
            <Text style={styles.modalTitle}>{t.newDeckTitle}</Text>
            <TextInput style={styles.input} placeholder={t.deckNamePlaceholder} value={deckName}
              onChangeText={setDeckName} autoFocus placeholderTextColor={C.faint} />
            <View style={styles.modalFoot}>
              <Pressable onPress={() => { setDeckModal(false); setDeckName(""); }}><Text style={styles.cancel}>{t.cancel}</Text></Pressable>
              <Pressable style={styles.saveBtn} onPress={createDeck}><Text style={styles.saveBtnText}>{t.create}</Text></Pressable>
            </View>
          </View>
        </View>
      </Modal>
      <Modal visible={sortModal} transparent animationType="fade" onRequestClose={() => setSortModal(false)}>
        <Pressable style={styles.overlay} onPress={() => setSortModal(false)}>
          <View style={styles.sheet}>
            <Text style={styles.modalTitle}>{t.sortTitle}</Text>
            {(Object.keys(SORT_LABELS) as SortKey[]).map((k) => (
              <Pressable key={k} style={styles.sortOption} onPress={() => pickSort(k)}>
                <Text style={[styles.sortOptionText, k === sortKey && styles.sortOptionOn]}>{SORT_LABELS[k]}</Text>
                {k === sortKey && <Text style={styles.sortCheck}>✓</Text>}
              </Pressable>
            ))}
          </View>
        </Pressable>
      </Modal>
      <Modal visible={cardModal} transparent animationType="fade" onRequestClose={() => setCardModal(false)}>
        <View style={styles.overlay}>
          <View style={styles.modal}>
            <Text style={styles.modalTitle}>{editingId ? t.editCard : t.addCardTitle}</Text>
            <Text style={styles.label}>{t.front}</Text>
            <TextInput style={[styles.input, styles.multiline]} placeholder={t.frontPlaceholder} value={front}
              onChangeText={setFront} multiline placeholderTextColor={C.faint} />
            <Text style={styles.label}>{t.back}</Text>
            <TextInput style={[styles.input, styles.multiline]} placeholder={t.backPlaceholder} value={back}
              onChangeText={setBack} multiline placeholderTextColor={C.faint} />
            <View style={styles.modalFoot}>
              <Pressable onPress={() => setCardModal(false)}><Text style={styles.cancel}>{t.cancel}</Text></Pressable>
              <Pressable style={styles.saveBtn} onPress={saveCard}><Text style={styles.saveBtnText}>{t.save}</Text></Pressable>
            </View>
          </View>
        </View>
      </Modal>
      {/* 매뉴얼 + 피드백 모달 */}
      <Modal visible={manualModal} transparent animationType="slide" onRequestClose={() => setManualModal(false)}>
        <KeyboardAvoidingView
          style={styles.manualOverlay}
          behavior={Platform.OS === "ios" ? "padding" : "height"}
        >
          <View style={[styles.manualSheet, { paddingBottom: insets.bottom + 16 }]}>
            <View style={styles.manualHead}>
              <Text style={styles.modalTitle}>{t.manualTitle}</Text>
              <Pressable onPress={() => setManualModal(false)} hitSlop={10}><Text style={styles.closeX}>✕</Text></Pressable>
            </View>
            <ScrollView
              contentContainerStyle={{ paddingBottom: 24 }}
              showsVerticalScrollIndicator={false}
              keyboardShouldPersistTaps="handled"
            >
              <ManualItem title={t.m1Title} body={t.m1Body} />
              <ManualItem title={t.m2Title} body={t.m2Body} />
              <ManualItem title={t.m3Title} body={t.m3Body} />
              <ManualItem title={t.m4Title} body={t.m4Body} />
              <ManualItem title={t.m5Title} body={t.m5Body} />
              <ManualItem title={t.m6Title} body={t.m6Body} />
              <View style={styles.fbDivider} />
              <Text style={styles.fbTitle}>{t.feedbackTitle}</Text>
              <TextInput
                style={[styles.input, styles.fbInput]}
                placeholder={t.feedbackPlaceholder}
                value={feedback}
                onChangeText={setFeedback}
                multiline
                placeholderTextColor={C.faint}
              />
              <Pressable style={styles.fbSend} onPress={sendFeedback}>
                <Text style={styles.fbSendText}>{t.sendFeedback}</Text>
              </Pressable>
            </ScrollView>
          </View>
        </KeyboardAvoidingView>
      </Modal>
    </SafeAreaView>
  );
}
const styles = StyleSheet.create({
  center: { flex: 1, alignItems: "center", justifyContent: "center", backgroundColor: C.paper, padding: 24 },
  screen: { flex: 1, backgroundColor: C.paper },
  brand: { fontSize: 38, fontWeight: "700", color: C.ink },
  tagline: { fontSize: 14, color: C.soft, marginTop: 6 },
  topbar: { flexDirection: "row", alignItems: "center", paddingHorizontal: 18, paddingVertical: 12, borderBottomWidth: 1, borderBottomColor: C.line },
  logo: { fontSize: 20, fontWeight: "700", color: C.ink },
  back: { fontSize: 16, color: C.accent, fontWeight: "600" },
  manualBtn: { fontSize: 13, color: C.accent, fontWeight: "700" },
  signout: { fontSize: 13, color: C.soft },
  selCount: { fontSize: 15, fontWeight: "700", color: C.ink },
  list: { padding: 16, gap: 10 },
  listHead: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", marginBottom: 8 },
  h2: { fontSize: 16, fontWeight: "700", color: C.soft },
  addBtn: { backgroundColor: C.accent, paddingVertical: 8, paddingHorizontal: 14, borderRadius: 10 },
  addBtnText: { color: "#fff", fontWeight: "700", fontSize: 13 },
  empty: { textAlign: "center", color: C.faint, marginTop: 40, fontSize: 14 },
  row: { flexDirection: "row", alignItems: "center", gap: 12, backgroundColor: "#fff", borderWidth: 1, borderColor: C.line, borderRadius: 14, padding: 16 },
  rowOn: { borderColor: C.green, backgroundColor: "#F1FAF4" },
  dot: { width: 9, height: 9, borderRadius: 3, backgroundColor: "#E6A12E" },
  rowTitle: { flex: 1, fontSize: 16, fontWeight: "600", color: C.ink },
  count: { fontSize: 13, color: C.faint },
  check: { width: 22, height: 22, borderRadius: 11, borderWidth: 2, borderColor: C.faint, alignItems: "center", justifyContent: "center" },
  checkOn: { backgroundColor: C.green, borderColor: C.green },
  checkMark: { color: "#fff", fontSize: 13, fontWeight: "900" },
  cardHead: { paddingHorizontal: 16, paddingTop: 14, paddingBottom: 6 },
  deckTitle: { fontSize: 24, fontWeight: "700", color: C.ink, marginBottom: 10 },
  cardHeadBtns: { flexDirection: "row", gap: 8 },
  flipBtn: { backgroundColor: C.ink, paddingVertical: 8, paddingHorizontal: 14, borderRadius: 10 },
  sortBtn: { backgroundColor: "#fff", borderWidth: 1, borderColor: C.line, paddingVertical: 8, paddingHorizontal: 12, borderRadius: 10 },
  sortBtnText: { color: C.ink, fontWeight: "700", fontSize: 13 },
  sheet: { backgroundColor: C.paper, borderRadius: 18, padding: 12, paddingTop: 18 },
  sortOption: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", paddingVertical: 14, paddingHorizontal: 12, borderRadius: 10 },
  sortOptionText: { fontSize: 16, color: C.ink },
  sortOptionOn: { fontWeight: "800", color: C.accent },
  sortCheck: { color: C.accent, fontWeight: "900", fontSize: 16 },
  flipBtnText: { color: C.paper, fontWeight: "700", fontSize: 13 },
  cardRow: { flexDirection: "row", alignItems: "center", gap: 12, backgroundColor: "#fff", borderWidth: 1, borderColor: C.line, borderRadius: 14, padding: 14 },
  cardNum: { fontSize: 12, color: C.faint, width: 22, textAlign: "center" },
  cardFront: { fontSize: 15, fontWeight: "600", color: C.ink },
  cardBack: { fontSize: 14, color: C.soft, marginTop: 4 },
  deleteBar: { padding: 16, borderTopWidth: 1, borderTopColor: C.line, backgroundColor: C.paper },
  deleteBtn: { backgroundColor: C.accent, paddingVertical: 14, borderRadius: 12, alignItems: "center" },
  deleteBtnOff: { backgroundColor: C.faint, opacity: 0.5 },
  deleteBtnText: { color: "#fff", fontWeight: "700", fontSize: 15 },
  overlay: { flex: 1, backgroundColor: "rgba(34,30,26,0.45)", justifyContent: "center", padding: 24 },
  modal: { backgroundColor: C.paper, borderRadius: 18, padding: 20 },
  modalTitle: { fontSize: 18, fontWeight: "700", color: C.ink, marginBottom: 14 },
  label: { fontSize: 11, letterSpacing: 1, color: C.faint, marginBottom: 6, marginTop: 6 },
  input: { backgroundColor: "#fff", borderWidth: 1, borderColor: C.line, borderRadius: 10, paddingHorizontal: 12, paddingVertical: 10, fontSize: 15, color: C.ink },
  multiline: { minHeight: 64, maxHeight: 160, textAlignVertical: "top" },
  modalFoot: { flexDirection: "row", justifyContent: "flex-end", alignItems: "center", gap: 18, marginTop: 18 },
  cancel: { color: C.soft, fontSize: 15 },
  saveBtn: { backgroundColor: C.accent, paddingVertical: 9, paddingHorizontal: 18, borderRadius: 10 },
  saveBtnText: { color: "#fff", fontWeight: "700" },
  manualOverlay: { flex: 1, backgroundColor: "rgba(34,30,26,0.45)", justifyContent: "flex-end" },
  manualSheet: { backgroundColor: C.paper, borderTopLeftRadius: 22, borderTopRightRadius: 22, paddingHorizontal: 20, paddingTop: 20, maxHeight: "90%" },
  manualHead: { flexDirection: "row", alignItems: "center", justifyContent: "space-between" },
  closeX: { fontSize: 18, color: C.soft },
  mItem: { marginBottom: 16 },
  mItemTitle: { fontSize: 15, fontWeight: "700", color: C.ink, marginBottom: 4 },
  mItemBody: { fontSize: 14, color: C.soft, lineHeight: 20 },
  fbDivider: { height: 1, backgroundColor: C.line, marginVertical: 10 },
  fbTitle: { fontSize: 16, fontWeight: "700", color: C.ink, marginBottom: 10 },
  fbInput: { minHeight: 90, maxHeight: 140, textAlignVertical: "top" },
  fbSend: { backgroundColor: C.accent, paddingVertical: 13, borderRadius: 12, alignItems: "center", marginTop: 12 },
  fbSendText: { color: "#fff", fontWeight: "700", fontSize: 15 },
});