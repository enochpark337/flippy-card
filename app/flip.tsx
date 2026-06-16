import { useState, useEffect, useRef } from "react";
import { View, Text, StyleSheet, Pressable, Dimensions, ScrollView, NativeSyntheticEvent, NativeScrollEvent } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { GestureDetector, Gesture } from "react-native-gesture-handler";
import Animated, {
  useSharedValue, useAnimatedStyle, withTiming, runOnJS, interpolate,
} from "react-native-reanimated";
import { router, useLocalSearchParams } from "expo-router";
import { Sheets, type Card } from "../lib/sheets";
import { t } from "../lib/i18n";


const { width } = Dimensions.get("window");
const C = { ink: "#211D1A", paper: "#FBF6EC", back: "#2A2622", accent: "#D14528" };
const STEP = 10;       // 한 틱에 스크롤할 픽셀 (속도)
const TICK = 16;       // ms
const clamp = (v: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, v));

export default function FlipScreen() {
  const { deckId, deckName, sort, seed } = useLocalSearchParams<{ deckId: string; deckName: string; sort?: string; seed?: string }>();
  const [cards, setCards] = useState<Card[]>([]);
  const [idx, setIdx] = useState(0);
  const [flipped, setFlipped] = useState(false);
  const [arrows, setArrows] = useState({ up: false, down: false });

  const flip = useSharedValue(0);
  const slide = useSharedValue(0);

  const frontRef = useRef<ScrollView>(null);
  const backRef = useRef<ScrollView>(null);
  // 각 면의 실제 측정값
  const m = useRef({
    f: { y: 0, layout: 0, content: 0 },
    b: { y: 0, layout: 0, content: 0 },
  });
  const flippedRef = useRef(false);
  const holdRef = useRef<ReturnType<typeof setInterval> | null>(null);

useEffect(() => {
    if (!deckId) return;
    Sheets.listCards(deckId).then((list) => {
      const arr = [...list];
      const s = Number(seed) || 1;
      if (sort === "recent") arr.sort((a, b) => Number(b.id) - Number(a.id));
      else if (sort === "az") arr.sort((a, b) => a.front.localeCompare(b.front, "ko"));
      else if (sort === "za") arr.sort((a, b) => b.front.localeCompare(a.front, "ko"));
      else if (sort === "shuffle") {
        let x = s;
        const rand = () => { x = (x * 9301 + 49297) % 233280; return x / 233280; };
        for (let i = arr.length - 1; i > 0; i--) { const j = Math.floor(rand() * (i + 1)); [arr[i], arr[j]] = [arr[j], arr[i]]; }
      } else arr.sort((a, b) => Number(a.id) - Number(b.id)); // added (기본)
      setCards(arr);
    });
  }, [deckId, sort, seed]);


  // 현재 보이는 면의 측정값으로 화살표 갱신 (값이 바뀔 때만 setState → 루프 차단)
  const refreshArrows = () => {
    const cur = flippedRef.current ? m.current.b : m.current.f;
    const max = Math.max(0, cur.content - cur.layout);
    const up = max > 2 && cur.y > 4;
    const down = max > 2 && cur.y < max - 4;
    setArrows((prev) => (prev.up === up && prev.down === down ? prev : { up, down }));
  };

  const goTo = (next: number) => { setIdx(next); flip.value = 0; setFlipped(false); };

  // 카드 바뀌면 스크롤·측정 초기화
  useEffect(() => {
    m.current.f.y = 0; m.current.b.y = 0;
    frontRef.current?.scrollTo({ y: 0, animated: false });
    backRef.current?.scrollTo({ y: 0, animated: false });
    refreshArrows();
  }, [idx]);

  useEffect(() => { flippedRef.current = flipped; refreshArrows(); }, [flipped]);
  useEffect(() => () => { if (holdRef.current) clearInterval(holdRef.current); }, []);

  const onScroll = (face: "f" | "b") => (e: NativeSyntheticEvent<NativeScrollEvent>) => {
    m.current[face].y = e.nativeEvent.contentOffset.y;
    if ((face === "b") === flippedRef.current) refreshArrows();
  };

  const scrollStep = (dir: number) => {
    const face = flippedRef.current ? "b" : "f";
    const ref = flippedRef.current ? backRef : frontRef;
    const cur = m.current[face];
    const max = Math.max(0, cur.content - cur.layout);
    const y = clamp(cur.y + dir * STEP, 0, max);
    cur.y = y;
    ref.current?.scrollTo({ y, animated: false });
    refreshArrows();
  };
  const startHold = (dir: number) => {
    stopHold();
    scrollStep(dir);
    holdRef.current = setInterval(() => scrollStep(dir), TICK);
  };
  const stopHold = () => { if (holdRef.current) { clearInterval(holdRef.current); holdRef.current = null; } };

  const tap = Gesture.Tap().onEnd(() => {
    const toBack = flip.value === 0;
    flip.value = withTiming(toBack ? 1 : 0, { duration: 400 });
    runOnJS(setFlipped)(toBack);
  });

  const pan = Gesture.Pan()
    .activeOffsetX([-15, 15])
    .onUpdate((e) => { slide.value = e.translationX; })
    .onEnd((e) => {
      const SWIPE = 60;
      if (e.translationX <= -SWIPE && idx < cards.length - 1) {
        slide.value = withTiming(-width, { duration: 180 }, () => {
          runOnJS(goTo)(idx + 1); slide.value = width; slide.value = withTiming(0, { duration: 180 });
        });
      } else if (e.translationX >= SWIPE && idx > 0) {
        slide.value = withTiming(width, { duration: 180 }, () => {
          runOnJS(goTo)(idx - 1); slide.value = -width; slide.value = withTiming(0, { duration: 180 });
        });
      } else {
        slide.value = withTiming(0, { duration: 150 });
      }
    });

  const frontStyle = useAnimatedStyle(() => ({
    transform: [{ translateX: slide.value }, { perspective: 1000 }, { rotateY: `${interpolate(flip.value, [0, 1], [0, 180])}deg` }],
    opacity: flip.value < 0.5 ? 1 : 0,
  }));
  const backStyle = useAnimatedStyle(() => ({
    transform: [{ translateX: slide.value }, { perspective: 1000 }, { rotateY: `${interpolate(flip.value, [0, 1], [180, 360])}deg` }],
    opacity: flip.value < 0.5 ? 0 : 1,
  }));

  if (!cards.length) {
    return (
      <SafeAreaView style={styles.screen}>
        <Pressable style={styles.close} onPress={() => router.back()}><Text style={styles.closeText}>✕</Text></Pressable>
        <View style={styles.center}><Text style={styles.empty}>{t.noCardsShort}</Text></View>
      </SafeAreaView>
    );
  }

  const card = cards[idx];
  const arrowBg = flipped ? "rgba(255,255,255,0.16)" : "rgba(34,30,26,0.10)";
  const arrowColor = flipped ? C.paper : C.ink;

  return (
    <SafeAreaView style={styles.screen}>
      <View style={styles.top}>
        <Text style={styles.title} numberOfLines={1}>{deckName}</Text>
        <Text style={styles.prog}>{idx + 1} / {cards.length}</Text>
        <Pressable style={styles.close} onPress={() => router.back()}><Text style={styles.closeText}>✕</Text></Pressable>
      </View>

      <View style={styles.stage}>
        <View style={styles.cardArea}>
          <GestureDetector gesture={Gesture.Exclusive(pan, tap)}>
            <View style={styles.cardWrap}>
              <Animated.View style={[styles.card, styles.front, frontStyle]}>
                <Text style={styles.lbl}>FRONT</Text>
                <ScrollView
                  ref={frontRef} scrollEnabled={false} scrollEventThrottle={16}
                  showsVerticalScrollIndicator={false} contentContainerStyle={styles.scrollContent}
                  onScroll={onScroll("f")}
                  onLayout={(e) => { m.current.f.layout = e.nativeEvent.layout.height; refreshArrows(); }}
                  onContentSizeChange={(_w, h) => { m.current.f.content = h; refreshArrows(); }}
                >
                  <Text style={styles.cardText}>{card.front || "—"}</Text>
                </ScrollView>
              </Animated.View>

              <Animated.View style={[styles.card, styles.cardBack, backStyle]}>
                <Text style={[styles.lbl, { color: "rgba(255,255,255,0.5)" }]}>BACK</Text>
                <ScrollView
                  ref={backRef} scrollEnabled={false} scrollEventThrottle={16}
                  showsVerticalScrollIndicator={false} contentContainerStyle={styles.scrollContent}
                  onScroll={onScroll("b")}
                  onLayout={(e) => { m.current.b.layout = e.nativeEvent.layout.height; refreshArrows(); }}
                  onContentSizeChange={(_w, h) => { m.current.b.content = h; refreshArrows(); }}
                >
                  <Text style={[styles.cardText, { color: C.paper }]}>{card.back || "—"}</Text>
                </ScrollView>
              </Animated.View>
            </View>
          </GestureDetector>

          {arrows.up && (
            <Pressable onPressIn={() => startHold(-1)} onPressOut={stopHold}
              style={[styles.arrowBtn, styles.arrowTop, { backgroundColor: arrowBg }]}>
              <Text style={[styles.arrowTxt, { color: arrowColor }]}>▲</Text>
            </Pressable>
          )}
          {arrows.down && (
            <Pressable onPressIn={() => startHold(1)} onPressOut={stopHold}
              style={[styles.arrowBtn, styles.arrowBottom, { backgroundColor: arrowBg }]}>
              <Text style={[styles.arrowTxt, { color: arrowColor }]}>▼</Text>
            </Pressable>
          )}
        </View>
      </View>

      <Text style={styles.hint}>{t.flipHint}</Text>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: C.ink },
  center: { flex: 1, alignItems: "center", justifyContent: "center" },
  empty: { color: C.paper, fontSize: 16 },
  top: { flexDirection: "row", alignItems: "center", paddingHorizontal: 18, paddingVertical: 12, gap: 12 },
  title: { flex: 1, color: C.paper, fontSize: 16, fontWeight: "700" },
  prog: { color: "rgba(251,246,236,0.6)", fontSize: 13 },
  close: { width: 32, height: 32, borderRadius: 8, backgroundColor: "rgba(255,255,255,0.1)", alignItems: "center", justifyContent: "center" },
  closeText: { color: C.paper, fontSize: 16 },
  stage: { flex: 1, alignItems: "center", justifyContent: "center", padding: 24 },
  cardArea: { width: width - 48, height: 340 },
  cardWrap: { width: "100%", height: "100%" },
  card: { position: "absolute", top: 0, left: 0, right: 0, bottom: 0, borderRadius: 22, overflow: "hidden", backfaceVisibility: "hidden" },
  front: { backgroundColor: C.paper },
  cardBack: { backgroundColor: C.back },
  lbl: { position: "absolute", top: 18, left: 22, fontSize: 10, letterSpacing: 2, color: C.accent, zIndex: 2 },
  scrollContent: { flexGrow: 1, justifyContent: "center", paddingHorizontal: 30, paddingTop: 48, paddingBottom: 48 },
  cardText: { fontSize: 24, fontWeight: "600", color: C.ink, textAlign: "center", lineHeight: 34 },
  arrowBtn: { position: "absolute", alignSelf: "center", width: 46, height: 28, borderRadius: 14, alignItems: "center", justifyContent: "center", zIndex: 3 },
  arrowTop: { top: 8 },
  arrowBottom: { bottom: 8 },
  arrowTxt: { fontSize: 13, fontWeight: "700" },
  hint: { textAlign: "center", color: "rgba(251,246,236,0.5)", fontSize: 12, paddingBottom: 24 },
});