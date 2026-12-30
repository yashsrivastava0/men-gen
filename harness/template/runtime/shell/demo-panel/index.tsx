/** The demo panel: only in preview builds, hidden with ?panel=0. Everything the pretend world can do (design 3.3). */
import * as Linking from 'expo-linking';
import { useEffect, useState } from 'react';
import { Pressable, ScrollView, Text, View } from 'react-native';
import { arrive, makeMessage, touch } from '../../app/messages';
import { openLink } from '../../app/moving/links';
import { host } from '../../app/moving/host';
import { ask } from '../../app/words/ask';
import { readInbox } from '../inbox';
import type { InboxRow } from '../inbox';
import { advanceClock, askServer, demoUsers, setInternet, signInAs } from '../seam';
import type { DemoUser } from '../seam';
import { clearShell } from '../clear';
import { setLook } from '../switches';

const DAY = 86_400_000;
const hidden = () => process.env.EXPO_OS === 'web' && new URLSearchParams(window.location.search).get('panel') === '0';

export function DemoPanel() {
  const [open, setOpen] = useState(false);
  const [users, setUsers] = useState<DemoUser[]>([]);
  const [inbox, setInbox] = useState<InboxRow[]>([]);
  const [on, setOn] = useState({ dark: false, largeText: false, offline: false });
  const [away] = useState(hidden);

  useEffect(() => {
    if (!open) return;
    void demoUsers().then(setUsers);
    void readInbox().then(setInbox);
  }, [open]);
  if (away) return null;
  if (!open) return <Key testID="demo.open" label="Demo" run={() => setOpen(true)} corner />;

  const move = async (ms: number) => {
    await askServer('/__test/clock', { advance: ms });
    await advanceClock(ms);
  };
  const reset = async () => {
    setOpen(false); // the question stands below the panel
    if (!(await ask({ title: 'Reset the demo data?', text: 'Everything you typed in this demo is lost.', yes: 'Reset', no: 'Keep it', danger: true, testID: 'demo.reset.ask' }))) return;
    await askServer('/__demo/reset', { set: 'typical' });
    clearShell();
    await signInAs(null);
  };
  const flip = (name: keyof typeof on) => {
    const next = { ...on, [name]: !on[name] };
    setOn(next);
    if (name === 'offline') setInternet(next.offline ? 'off' : 'on');
    else setLook({ dark: next.dark, largeText: next.largeText });
  };
  const openRow = (row: InboxRow) => {
    setOpen(false);
    if (row.link) return void openLink(row.link);
    const message = makeMessage(row.message ?? row.id, row.values ?? {}, `${row.id}:panel:${host.now()}`);
    if (message) {
      arrive(message);
      touch(message);
    }
  };
  return (
    <View testID="demo.panel" style={{ position: 'absolute', left: 0, right: 0, bottom: 0, maxHeight: '75%', backgroundColor: '#1c1c22', borderTopLeftRadius: 16, borderTopRightRadius: 16 }}>
      <ScrollView contentContainerStyle={{ padding: 16, gap: 8 }}>
        <Head text="Demo: nothing here is real" />
        <Key testID="demo.close" label="Close" run={() => setOpen(false)} />
        <Head text="Who uses the app" />
        {users.map((u) => <Key key={u.id} testID={`demo.user:${u.id}`} label={`${u.name ?? u.id}${u.role ? ` (${u.role})` : ''}`} run={() => void signInAs(u.id)} />)}
        <Key testID="demo.user.nobody" label="Nobody (signed out)" run={() => void signInAs(null)} />
        <Head text="Codes, links and messages" />
        {inbox.length === 0 ? <Head text="Nothing was sent yet." small /> : null}
        {inbox.map((m) => <Key key={`${m.id}${m.at ?? ''}`} testID={`demo.message:${m.id}`} label={`${m.channel ?? 'push'}: ${m.code ?? m.text ?? m.link ?? m.id}`} run={() => openRow(m)} />)}
        <Head text="Clock" />
        <Key testID="demo.clock.hour" label="One hour later" run={() => void move(DAY / 24)} />
        <Key testID="demo.clock.day" label="One day later" run={() => void move(DAY)} />
        <Key testID="demo.clock.week" label="One week later" run={() => void move(7 * DAY)} />
        <Head text="Phone" />
        <Key testID="demo.offline" label={on.offline ? 'Internet on' : 'Internet off'} run={() => flip('offline')} />
        <Key testID="demo.dark" label={on.dark ? 'Light' : 'Dark'} run={() => flip('dark')} />
        <Key testID="demo.large" label={on.largeText ? 'Normal text' : 'Large text'} run={() => flip('largeText')} />
        {process.env.EXPO_OS === 'web'
          ? <Key testID="demo.phone2" label="Open a second phone" run={() => void Linking.openURL(`${window.location.origin}/?phone=2`)} /> : null}
        <Key testID="demo.reset" label="Reset the demo data" run={() => void reset()} />
      </ScrollView>
    </View>
  );
}

const Head = ({ text, small }: { text: string; small?: boolean }) =>
  <Text style={{ color: '#fff', opacity: small ? 0.7 : 1, fontWeight: small ? '400' : '700', marginTop: small ? 0 : 8 }}>{text}</Text>;

function Key({ testID, label, run, corner }: { testID: string; label: string; run(): void; corner?: boolean }) {
  return (
    <Pressable testID={testID} accessibilityRole="button" onPress={run}
      style={[{ minHeight: 44, justifyContent: 'center', paddingHorizontal: 14, borderRadius: 10, backgroundColor: '#34343e' },
        corner ? { position: 'absolute', right: 8, top: 60, opacity: 0.8 } : null]}>
      <Text style={{ color: '#fff' }}>{label}</Text>
    </Pressable>
  );
}
