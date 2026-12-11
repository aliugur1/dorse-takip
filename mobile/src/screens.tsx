import { useState, type ReactNode } from "react";
import { Alert, Modal, Pressable, RefreshControl, ScrollView, SectionList, Text, TextInput, View, type TextStyle } from "react-native";
import { atolye } from "@dorse-takip/kurallar";
import { availableCommand, canReportWeldError, inspectionResults, openJob, roles, workQueue, type Action, type InspectionResult, type Member, type MobileRole, type Order } from "./domain";
import { palette, styles as s } from "./styles";

const day = new Intl.DateTimeFormat("sv-SE", { timeZone: atolye.saatDilimi });
const decimal = new Intl.NumberFormat("tr-TR", { maximumFractionDigits: 2 });
const stationName = (order: Order) => order.istasyon ? atolye.istasyonlar[order.istasyon].etiket : "";
const orderNo = (order: Order) => "D-" + order.acilis_tarihi.slice(0, 4) + "-" + String(order.no).padStart(3, "0");
const goal = (order: Order) => order.istasyon ? atolye.istasyonlar[order.istasyon].hedefSureGun : 0;
const dateLabel = (date: string) => day.format(new Date(date)).split("-").reverse().join(".");
function age(start: string, now: Date) {
  return Math.max(0, (Date.parse(day.format(now)) - Date.parse(day.format(new Date(start)))) / 86_400_000);
}

function Label({ children, style }: { children: ReactNode; style?: TextStyle | TextStyle[] }) {
  return <Text style={[s.text, style]}>{children}</Text>;
}

function Notice({ text }: { text: string }) {
  return text ? <Text selectable accessibilityLiveRegion="polite" style={[s.text, s.error]}>{text}</Text> : null;
}

function Button({ title, onPress, disabled, secondary }: {
  title: string; onPress: () => void; disabled?: boolean; secondary?: boolean;
}) {
  return <Pressable accessibilityRole="button" accessibilityState={{ disabled }} disabled={disabled} onPress={onPress}
    style={({ pressed }) => [s.button, secondary && s.secondary, disabled && s.disabled, pressed && s.pressed]}>
    <Label style={s.buttonText}>{title}</Label>
  </Pressable>;
}

function Header({ title, meta, mono, back, disabled }: {
  title: string; meta?: ReactNode; mono?: boolean; back?: () => void; disabled?: boolean;
}) {
  return <View style={s.head}>
    {back && <Pressable accessibilityRole="button" accessibilityLabel="İş listesi" disabled={disabled} onPress={back} style={s.back}>
      <Label style={[s.strong, s.backText]}>‹ İş listesi</Label>
    </Pressable>}
    <Text accessibilityRole="header" style={[s.title, mono && s.mono]}>{title}</Text>
    {meta ? <Label style={s.meta}>{meta}</Label> : null}
  </View>;
}

export function PairingScreen({ onPair, busy, notice }: {
  onPair: (code: string, role: MobileRole) => void; busy: boolean; notice: string;
}) {
  const [code, setCode] = useState("");
  const [role, setRole] = useState(roles[0]);
  const [showRoles, setShowRoles] = useState(false);

  return <>
    <Header title="Demoya bağlan" />
    <ScrollView contentContainerStyle={s.scroll} keyboardShouldPersistTaps="handled" contentInsetAdjustmentBehavior="automatic">
      <View style={s.body}>
        <View style={s.field}>
          <Label style={s.strong}>Web’de gösterilen kod</Label>
          <TextInput accessibilityLabel="Web’de gösterilen kod" style={[s.text, s.input, s.mono]} value={code}
            placeholder="7M4P-9K2H" placeholderTextColor={palette.muted} maxLength={24}
            editable={!busy} autoCapitalize="characters" autoCorrect={false} spellCheck={false} onChangeText={setCode} />
        </View>
        <View style={s.field}>
          <Label style={s.strong}>Rol</Label>
          <Pressable accessibilityRole="button" accessibilityLabel={"Rol, " + role.label} disabled={busy}
            style={[s.input, s.jobRow]} onPress={() => setShowRoles(true)}>
            <Label>{role.label}</Label><Label>⌄</Label>
          </Pressable>
        </View>
        <Notice text={notice} />
      </View>
      <View style={s.footer}>
        <Button title={busy ? "Bağlanıyor…" : "Bağlan"} disabled={busy}
          onPress={() => onPair(code, role)} />
      </View>
    </ScrollView>
    {showRoles && <RolePicker current={role} close={() => setShowRoles(false)} choose={(choice) => {
      setRole(choice);
      setShowRoles(false);
    }} />}
  </>;
}

function RolePicker({ current, close, choose }: {
  current?: MobileRole; close: () => void; choose: (role: MobileRole) => void;
}) {
  return <Modal transparent animationType="fade" onRequestClose={close}>
    <View style={s.overlay}>
      <View style={s.menu} accessibilityViewIsModal>
        <ScrollView>
          {roles.map((choice) => <Pressable key={choice.label} accessibilityRole="radio"
            accessibilityState={{ checked: choice === current }} onPress={() => choose(choice)}
            style={[s.menuItem, choice === current && s.selected]}><Label>{choice.label}</Label></Pressable>)}
        </ScrollView>
        <Button secondary title="Kapat" onPress={close} />
      </View>
    </View>
  </Modal>;
}

export function QueueScreen({ orders, member, busy, notice, refresh, select, retry, now, changeRole }: {
  orders: Order[]; member: Member; busy: boolean; notice: string; refresh: () => void;
  select: (id: string) => void; retry?: () => void; now: Date; changeRole: (role: MobileRole) => void;
}) {
  const [showRoles, setShowRoles] = useState(false);
  const currentRole = roles.find((role) => role.rol === member.rol && role.uzmanlik === member.uzmanlik);
  const { running, waiting } = workQueue(orders, member);
  const station = member.uzmanlik ? atolye.istasyonlar[member.uzmanlik].etiket : atolye.istasyonlar.son_kontrol.etiket;
  const sections = [{ title: "Süren iş", data: running }, { title: "Bekleyen işler", data: waiting }]
    .filter((section) => section.data.length > 0);
  return <>
    <Header title={station + " iş listesi"} meta={member.ad + " · " + (running.length + waiting.length) + " iş"} />
    <SectionList sections={sections} contentContainerStyle={s.list} stickySectionHeadersEnabled={false}
      contentInsetAdjustmentBehavior="automatic" keyExtractor={(order) => order.id}
      refreshControl={<RefreshControl refreshing={busy} onRefresh={refresh} tintColor={palette.ink} />}
      ListHeaderComponent={<View style={{ marginTop: 12, gap: 8 }}>
        <Button secondary title="Rol değiştir" disabled={busy || Boolean(retry)} onPress={() => setShowRoles(true)} />
        <Notice text={notice} />
        {retry && <Button title="Komutu yeniden dene" disabled={busy} onPress={retry} />}
      </View>}
      ListEmptyComponent={busy ? undefined : <Label style={[s.meta, s.sectionTitle]}>Kuyrukta iş yok.</Label>}
      renderSectionHeader={({ section }) => <Text accessibilityRole="header" style={s.sectionTitle}>{section.title}</Text>}
      renderItem={({ item }) => {
        const job = openJob(item);
        const over = job ? age(job.baslangic, now) - goal(item) : 0;
        const type = atolye.tipler[item.tip].etiket;
        return <Pressable accessibilityRole="button" accessibilityLabel={orderNo(item) + ", " + type}
          onPress={() => select(item.id)} style={[s.jobCard, over > 0 && s.lateCard]}>
          <View style={s.jobRow}><Label style={s.mono}>{orderNo(item)}</Label><Label style={s.strong}>›</Label></View>
          <Label>{type}{item.istasyon === "kaynak_tamiri" ? " · " + stationName(item) : job ? "" : " · hedef " + goal(item) + " gün"}</Label>
          {over > 0 && <Label style={s.error}>İstasyon hedefi {over} gün aşıldı</Label>}
        </Pressable>;
      }} />
    {showRoles && <RolePicker current={currentRole} close={() => setShowRoles(false)} choose={(role) => {
      setShowRoles(false);
      if (role !== currentRole) changeRole(role);
    }} />}
  </>;
}

export function OrderScreen({ order, member, now, back, notice, busy, stale, pending, submit, retry, refresh }: {
  order: Order; member: Member; now: Date; back: () => void; notice: string; busy: boolean; stale: boolean;
  pending?: boolean; submit: (action: Action) => void; retry?: () => void; refresh: () => void;
}) {
  const job = openJob(order);
  const type = atolye.tipler[order.tip].etiket;
  const number = orderNo(order);
  const timestamp = now.toISOString();
  const command = availableCommand(order, member, timestamp);
  const report = canReportWeldError(order, member, timestamp);
  const [form, setForm] = useState<"kaynak_hatasi_bildir" | "kontrol_sonucu_gir" | null>(null);

  const startLabel = order.istasyon === "son_kontrol" ? "Kontrole başla"
    : order.istasyon === "kaynak_tamiri" ? "Tamire başla" : "İşe başla";
  const previous = job ? age(job.baslangic, now) : 0;
  const over = previous - goal(order);
  return <>
    <Header title={job ? number : stationName(order)} mono={Boolean(job)} back={back} disabled={busy}
      meta={job ? type + " · " + stationName(order) : <>Bekliyor · <Text style={s.mono}>{number}</Text></>} />
    <ScrollView contentContainerStyle={s.scroll} contentInsetAdjustmentBehavior="automatic">
      <View style={s.body}>
        {job ? <>
          <View style={s.jobCard}>
            <Label style={s.figure}>{previous} gün</Label>
            {over > 0 && <Label style={s.error}>İstasyon hedefi {over} gün aşıldı</Label>}
          </View>
          <DetailRow label="Durum" value="Sürüyor" />
          <DetailRow label="Başlangıç" value={dateLabel(job.baslangic)} />
          <DetailRow label="İstasyon hedefi" value={goal(order) + " gün"} />
        </> : <>
          <View style={s.jobCard}><Label>{type} · {order.dingil} dingil · {decimal.format(order.boy)} m</Label></View>
          <Label style={s.meta}>İstasyon hedefi {goal(order)} gün</Label>
        </>}
        <Notice text={notice} />
      </View>
      <View style={s.footer}>
        {stale ? <Button secondary title="Kuyruğu yenile" disabled={busy} onPress={refresh} />
          : retry ? <Button title="Komutu yeniden dene" disabled={busy} onPress={retry} />
          : command && !pending ? <>
            {job && command.nextStation && <Label>Sonraki istasyon <Text style={s.strong}>{atolye.istasyonlar[command.nextStation].etiket}</Text></Label>}
            <Button title={command.tur === "ise_basla" ? startLabel : command.tur === "tamiri_bitir" ? "Tamiri bitir"
              : command.tur === "kontrol_sonucu_gir" ? "Kontrol sonucu gir" : "İşi bitir"} disabled={busy}
              onPress={() => {
                if (command.tur === "kontrol_sonucu_gir") setForm(command.tur);
                else if (command.tur === "ise_basla" || command.tur === "isi_bitir" || command.tur === "tamiri_bitir") {
                  submit({ tur: command.tur });
                }
              }} />
            {report && <Button secondary title="Kaynak hatası bildir" disabled={busy} onPress={() => setForm("kaynak_hatasi_bildir")} />}
          </> : null}
      </View>
    </ScrollView>
    {form && <ResultForm form={form} close={() => setForm(null)} submit={(action) => {
      setForm(null);
      submit(action);
    }} />}
  </>;
}

function ResultForm({ form, close, submit }: {
  form: "kaynak_hatasi_bildir" | "kontrol_sonucu_gir"; close: () => void; submit: (action: Action) => void;
}) {
  const [result, setResult] = useState<InspectionResult>();
  const [description, setDescription] = useState("");
  const isReport = form === "kaynak_hatasi_bildir";
  const requiresDescription = isReport || (result !== undefined && result !== "hata_yok");
  const explanation = description.trim();
  const title = isReport ? "Kaynak hatası bildir" : "Kontrol sonucu";

  function confirm() {
    if (requiresDescription && !explanation) return;
    const action: Action | undefined = isReport ? { tur: form, aciklama: explanation }
      : result && { tur: form, sonuc: result, ...(requiresDescription ? { aciklama: explanation } : {}) };
    if (!action) return;
    Alert.alert(isReport ? "Hata bildirilsin mi?" : "Kontrol sonucu kaydedilsin mi?",
      isReport ? "Sipariş kaynak tamirine gönderilecek." : inspectionResults.find(([value]) => value === result)?.[1],
      [{ text: "Vazgeç", style: "cancel" }, { text: "Onayla", onPress: () => submit(action) }]);
  }

  return <Modal transparent animationType="fade" onRequestClose={close}>
    <View style={s.overlay}>
      <View style={s.menu} accessibilityViewIsModal>
        <ScrollView keyboardShouldPersistTaps="handled">
          <Text accessibilityRole="header" style={s.sectionTitle}>{title}</Text>
          {!isReport && inspectionResults.map(([value, label]) => <Pressable key={value} accessibilityRole="radio"
            accessibilityState={{ checked: result === value }} style={[s.menuItem, result === value && s.selected]}
            onPress={() => setResult(value)}><Label>{label}</Label></Pressable>)}
          {requiresDescription && <TextInput accessibilityLabel="Hata açıklaması" placeholder="Hata açıklaması"
            placeholderTextColor={palette.muted} style={[s.text, s.input]} multiline maxLength={1000}
            value={description} onChangeText={setDescription} />}
        </ScrollView>
        <Button title={isReport ? "Bildir" : "Sonucu kaydet"} disabled={(!isReport && !result) || (requiresDescription && !explanation)}
          onPress={confirm} />
        <Button secondary title="Vazgeç" onPress={close} />
      </View>
    </View>
  </Modal>;
}

function DetailRow({ label, value }: { label: string; value: string }) {
  return <View style={s.detailRow}><Label style={s.meta}>{label}</Label><Label style={s.strong}>{value}</Label></View>;
}
