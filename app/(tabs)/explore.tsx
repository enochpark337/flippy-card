import { View, Text, StyleSheet, Pressable, Alert } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import * as MailComposer from "expo-mail-composer";
import { t } from "../../lib/i18n";

const CONTACT_EMAIL = "feedback@enowiz.com";

const C = { paper: "#FBF6EC", ink: "#211D1A", soft: "#6A6056", faint: "#9A8F80", accent: "#D14528", line: "#E5DCCB" };

export default function AboutScreen() {
  const emailUs = async () => {
    const available = await MailComposer.isAvailableAsync();
    if (!available) { Alert.alert(t.mailErrorTitle, t.mailErrorBody); return; }
    await MailComposer.composeAsync({
      recipients: [CONTACT_EMAIL],
      subject: "Flippy Card — Contact",
    });
  };

  return (
    <SafeAreaView style={styles.screen}>
      <View style={styles.content}>
        {/* ① 앱 소개 */}
        <View style={styles.hero}>
          <View style={styles.aceCard}>
            <View style={styles.aceCornerTL}>
              <Text style={styles.aceCornerLetter}>A</Text>
              <Text style={styles.aceCornerSuit}>♥</Text>
            </View>
            <Text style={styles.acePip}>♥</Text>
            <View style={styles.aceCornerBR}>
              <Text style={styles.aceCornerLetter}>A</Text>
              <Text style={styles.aceCornerSuit}>♥</Text>
            </View>
          </View>         
          <Text style={styles.sub}>{t.aboutSub}</Text>
        </View>

        {/* ② 내 데이터 */}
        <View style={styles.card}>
          <Text style={styles.cardTitle}>🔒 {t.aboutDataTitle}</Text>
          <Text style={styles.cardBody}>{t.aboutDataBody}</Text>
        </View>

        {/* ③ 문의 */}
        <View style={styles.card}>
          <Text style={styles.cardTitle}>✉️ {t.aboutContactTitle}</Text>
          <Text style={styles.cardBody}>{t.aboutContactBody}</Text>
          <Pressable style={styles.emailBtn} onPress={emailUs}>
            <Text style={styles.emailBtnText}>{t.aboutEmailBtn}</Text>
          </Pressable>
          <Text style={styles.email}>{CONTACT_EMAIL}</Text>
        </View>

        <View style={{ flex: 1 }} />
        <Text style={styles.version}>{t.aboutVersion}</Text>
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: C.paper },
  content: { flex: 1, padding: 24 },
  hero: { alignItems: "center", paddingTop: 24, paddingBottom: 28 },
  logo: { fontSize: 56 },
  brand: { fontSize: 30, fontWeight: "700", color: C.ink, marginTop: 10 },
  sub: { fontSize: 14, color: C.soft, marginTop: 6, textAlign: "center" },
  card: { backgroundColor: "#fff", borderWidth: 1, borderColor: C.line, borderRadius: 16, padding: 18, marginBottom: 14 },
  cardTitle: { fontSize: 16, fontWeight: "700", color: C.ink, marginBottom: 8 },
  cardBody: { fontSize: 14, color: C.soft, lineHeight: 21 },
  emailBtn: { backgroundColor: C.accent, paddingVertical: 12, borderRadius: 12, alignItems: "center", marginTop: 14 },
  emailBtnText: { color: "#fff", fontWeight: "700", fontSize: 14 },
  email: { fontSize: 13, color: C.faint, textAlign: "center", marginTop: 10 },
  version: { fontSize: 12, color: C.faint, textAlign: "center", paddingBottom: 8 },
  aceCard: {
    width: 64, height: 88, borderRadius: 10, backgroundColor: "#fff",
    borderWidth: 1, borderColor: C.line, alignItems: "center", justifyContent: "center",
    shadowColor: "#000", shadowOpacity: 0.12, shadowRadius: 8, shadowOffset: { width: 0, height: 4 }, elevation: 3,
  },
  aceCornerTL: { position: "absolute", top: 5, left: 7, alignItems: "center" },
  aceCornerBR: { position: "absolute", bottom: 5, right: 7, alignItems: "center", transform: [{ rotate: "180deg" }] },
  aceCornerLetter: { fontSize: 13, fontWeight: "800", color: "#D14528", lineHeight: 14 },
  aceCornerSuit: { fontSize: 10, color: "#D14528", lineHeight: 11 },
  acePip: { fontSize: 21, color: "#D14528" },
});