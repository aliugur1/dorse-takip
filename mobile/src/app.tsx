import { useCallback, useEffect, useRef, useState } from "react";
import { ActivityIndicator, AppState, BackHandler, StatusBar, Text, View } from "react-native";
import { SafeAreaProvider, SafeAreaView } from "react-native-safe-area-context";
import { useFonts } from "expo-font";
import { randomUUID } from "expo-crypto";
import { abandonSession, currentConnection, DataError, loadOrders, pair, sendCommand, supabase, switchRole, type Connection } from "./data";
import { commandRecovery, commandIntent, issueLabel, pairingCode, type Action, type Command, type MobileRole, type Order } from "./domain";
import { OrderScreen, PairingScreen, QueueScreen } from "./screens";
import { palette, styles as s } from "./styles";

const demoExpired = "Demo süresi doldu. Web’den yeni bir kod alın.";
const invalidSession = "Oturum sona erdi. Demoya yeniden bağlanın.";
const toIssue = (error: unknown) => error instanceof DataError ? error : new DataError(0);

export default function App() {
  const [fontsLoaded, fontsError] = useFonts({
    Archivo: require("../assets/fonts/Archivo.ttf"),
    Manrope: require("../assets/fonts/Manrope.ttf"),
    JetBrainsMono: require("../assets/fonts/JetBrainsMono.ttf"),
  });
  return <SafeAreaProvider><SafeAreaView style={s.screen}>
    <StatusBar barStyle="dark-content" />
    {fontsLoaded || fontsError ? <Workshop /> : <View style={s.centered}><ActivityIndicator color={palette.ink} /></View>}
  </SafeAreaView></SafeAreaProvider>;
}

function Workshop() {
  const active = useRef<Connection | null>(null);
  const running = useRef(false);
  const [connection, setConnection] = useState<Connection | null>(null);
  const [initial, setInitial] = useState(true);
  const [busy, setBusy] = useState(false);
  const [orders, setOrders] = useState<Order[]>([]);
  const [selected, setSelected] = useState<string | null>(null);
  const [pending, setPending] = useState<Command>();
  const [notice, setNotice] = useState("");
  const [stale, setStale] = useState(false);
  const [now, setNow] = useState(() => new Date());

  const leave = useCallback((message: string) => {
    active.current = null;
    setConnection(null);
    setOrders([]);
    setSelected(null);
    setPending(undefined);
    setNotice(message);
    setStale(false);
  }, []);

  const endSession = useCallback(async (message: string) => {
    leave(message);
    await abandonSession().catch(() => {});
  }, [leave]);

  const run = useCallback(async (operation: () => Promise<void>) => {
    if (running.current) return;
    running.current = true;
    setBusy(true);
    try {
      await operation();
    } catch (error) {
      const issue = toIssue(error);
      if (issue.status === 401) await endSession(invalidSession);
      else setNotice(issueLabel(issue));
    } finally {
      running.current = false;
      setInitial(false);
      setBusy(false);
    }
  }, [endSession]);

  const updateQueue = useCallback(async (current: Connection) => {
    if (Date.parse(current.expiresAt) <= Date.now()) {
      await endSession(demoExpired);
      return;
    }
    if (active.current && active.current.generation !== current.generation) {
      setSelected(null);
      setPending(undefined);
      setOrders([]);
    }
    active.current = current;
    setConnection(current);
    setStale(true);
    const rows = await loadOrders(current.member.atolye_id);
    if (active.current !== current) return;
    setOrders(rows);
    setSelected((id) => rows.some((order) => order.id === id) ? id : null);
    setStale(false);
    setNow(new Date());
  }, [endSession]);

  const synchronize = useCallback(async () => {
    const current = await currentConnection();
    if (current) await updateQueue(current);
    else if (active.current) await endSession(demoExpired);
  }, [endSession, updateQueue]);

  useEffect(() => {
    if (!supabase) { setInitial(false); return; }
    const auth = supabase.auth;
    if (AppState.currentState === "active") auth.startAutoRefresh();
    void run(synchronize);
    const appState = AppState.addEventListener("change", (state) => {
      if (state === "active") {
        auth.startAutoRefresh();
        if (active.current) void run(synchronize);
      } else {
        auth.stopAutoRefresh();
      }
    });
    const { data: { subscription } } = auth.onAuthStateChange((event) => {
      if (event === "SIGNED_OUT" && active.current) leave(invalidSession);
    });
    return () => {
      appState.remove();
      subscription.unsubscribe();
      auth.stopAutoRefresh();
    };
  }, [run, synchronize, leave]);

  useEffect(() => {
    if (!connection) return;
    const timer = setTimeout(() => {
      if (active.current !== connection) return;
      void endSession(demoExpired);
    }, Math.max(0, Date.parse(connection.expiresAt) - Date.now()));
    return () => clearTimeout(timer);
  }, [connection, endSession]);

  useEffect(() => {
    if (!selected) return;
    const handler = BackHandler.addEventListener("hardwareBackPress", () => {
      if (!running.current) setSelected(null);
      return true;
    });
    return () => handler.remove();
  }, [selected]);

  function connect(rawCode: string, role: MobileRole) {
    const code = pairingCode(rawCode);
    if (!code) { setNotice("Web’deki 8 karakterlik eşleştirme kodunu girin."); return; }
    void run(async () => {
      setNotice("");
      await updateQueue(await pair({ kod: code, rol: role.rol, uzmanlik: role.uzmanlik }));
    });
  }

  function changeRole(role: MobileRole) {
    if (!connection || pending) return;
    void run(async () => {
      setNotice("");
      setSelected(null);
      setStale(true);
      try {
        await switchRole(role, connection.generation);
      } finally {
        await synchronize();
      }
    });
  }

  function execute(intent: Command) {
    void run(async () => {
      setNotice("");
      setPending(intent);
      try {
        await sendCommand(intent);
      } catch (error) {
        const issue = toIssue(error);
        const recovery = commandRecovery(intent, issue);
        setPending(recovery.pending);
        if (recovery.action !== "reload") throw error;
        if (issue.code === "demo_nesli_uyusmuyor") {
          setSelected(null);
          setOrders([]);
        }
        setStale(true);
        await synchronize();
        if (active.current) setNotice(issueLabel(issue));
        return;
      }
      setPending(undefined);
      setStale(true);
      await synchronize();
    });
  }

  const refresh = () => { setNotice(""); void run(synchronize); };
  const retry = pending ? () => execute(pending) : undefined;
  const selectedOrder = orders.find((order) => order.id === selected);

  if (!supabase) return <View style={s.centered}>
    <Text style={s.text}>Yerel bağlantı ayarları eksik. npm run web:setup komutunu çalıştırın.</Text>
  </View>;
  if (initial) return <View style={s.centered}><ActivityIndicator color={palette.ink} /></View>;
  if (!connection) return <PairingScreen busy={busy} notice={notice} onPair={connect} />;
  if (selectedOrder) return <OrderScreen key={selectedOrder.id + ":" + selectedOrder.surum} order={selectedOrder} member={connection.member} now={now} busy={busy}
    back={() => setSelected(null)} notice={notice} stale={stale} refresh={refresh} pending={Boolean(pending)}
    retry={pending?.siparis_id === selectedOrder.id ? retry : undefined}
    submit={(action: Action) => execute(commandIntent(selectedOrder, connection.generation, action, randomUUID))} />;
  return <QueueScreen orders={orders} member={connection.member} now={now} busy={busy} notice={notice}
    refresh={refresh} select={setSelected} retry={retry} changeRole={changeRole} />;
}
