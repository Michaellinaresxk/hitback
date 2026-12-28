import React, { useState } from 'react';
import { View, Text, StyleSheet, TextInput, Pressable } from 'react-native';

type Props = {
  connected: boolean;
  roomCode: string | null;
  presence: { gm:{connected:boolean}; displays:{connectedCount:number}; players:Array<{playerId:string;name:string;connected:boolean}> } | null;
  error: string | null;
  onConnect?: (roomCode: string, gmToken: string) => void;
};

export function RealtimeRoomBadge({ connected, roomCode, presence, error, onConnect }: Props) {
  const [codeInput, setCodeInput] = useState('');
  const [tokenInput, setTokenInput] = useState('');
  const players = presence?.players || [];
  const connectedPlayers = players.filter((p) => p.connected).length;
  return (
    <View style={styles.card}>
      <View style={styles.row}>
        <Text style={styles.title}>Streaming Realtime</Text>
        <Text style={[styles.pill, connected ? styles.ok : styles.bad]}>{connected ? 'CONECTADO' : 'OFFLINE'}</Text>
      </View>
      <Text style={styles.codeLabel}>Código de sala</Text>
      <Text style={styles.code}>{roomCode || '----'}</Text>
      <Text style={styles.meta}>GM: {presence?.gm.connected ? '🟢' : '⚪'}  ·  Displays: {presence?.displays.connectedCount ?? 0}  ·  Players: {connectedPlayers}/{players.length}</Text>
      {players.length > 0 && (
        <Text style={styles.players} numberOfLines={2}>
          {players.map((p) => `${p.connected ? '🟢' : '⚪'} ${p.name}`).join('  ')}
        </Text>
      )}

      {!connected && (
        <View style={{ marginTop: 10 }}>
          <Text style={styles.hint}>Conectar por código (flujo web):</Text>
          <TextInput value={codeInput} onChangeText={setCodeInput} placeholder="ROOM CODE" placeholderTextColor="#7f89ad" style={styles.input} autoCapitalize="characters" />
          <TextInput value={tokenInput} onChangeText={setTokenInput} placeholder="GM TOKEN" placeholderTextColor="#7f89ad" style={styles.input} autoCapitalize="none" />
          <Pressable style={styles.btn} onPress={() => onConnect?.(codeInput.trim(), tokenInput.trim())}>
            <Text style={styles.btnText}>Conectar sala</Text>
          </Pressable>
        </View>
      )}

      {!!error && <Text style={styles.error}>{error}</Text>}
      <Text style={styles.hint}>Web: http://localhost:5173  (players/display ponen el código)</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  card: { backgroundColor: '#151b31', borderColor: '#2a335a', borderWidth: 1, borderRadius: 14, padding: 12, marginHorizontal: 16, marginBottom: 12 },
  row: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  title: { color: '#f5f7ff', fontWeight: '800', fontSize: 14 },
  pill: { paddingHorizontal: 10, paddingVertical: 4, borderRadius: 999, fontSize: 11, fontWeight: '800', overflow: 'hidden' },
  ok: { backgroundColor: '#1f6f4a', color: '#d8ffe9' },
  bad: { backgroundColor: '#6b2330', color: '#ffd8de' },
  codeLabel: { color: '#b8c3ee', fontSize: 11, marginTop: 8 },
  code: { color: '#ffffff', fontSize: 28, fontWeight: '900', letterSpacing: 2 },
  meta: { color: '#d7def7', fontSize: 12, marginTop: 4 },
  players: { color: '#b8c3ee', fontSize: 12, marginTop: 6 },
  error: { color: '#ff9aa8', fontSize: 12, marginTop: 6 },
  hint: { color: '#8f99bf', fontSize: 11, marginTop: 6 },
  input: { marginTop: 8, backgroundColor:'#0f1530', color:'#fff', borderColor:'#3a4678', borderWidth:1, borderRadius:8, paddingHorizontal:10, paddingVertical:8 },
  btn: { marginTop: 10, backgroundColor:'#2d6cdf', paddingVertical:10, borderRadius:8, alignItems:'center' },
  btnText: { color:'#fff', fontWeight:'800' },
});
