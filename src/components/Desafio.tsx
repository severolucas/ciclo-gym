import { useState } from 'react';
import { Modal, Pressable, Text, View } from 'react-native';
import { WebView } from 'react-native-webview';
import { SafeAreaView } from 'react-native-safe-area-context';
import { cor } from '@/lib/tema';
import { htmlTurnstile, URL_BASE } from '@/lib/captcha';

// Mostra o desafio do Turnstile dentro do app. Cada ação usa um token novo (ele vale uma vez).
export function Desafio({ visivel, onToken, onFechar }: { visivel: boolean; onToken: (token: string) => void; onFechar: () => void }) {
  const [erro, setErro] = useState<string | null>(null);

  function receber(dados: string) {
    try {
      const msg = JSON.parse(dados) as { tipo: string; token?: string };
      if (msg.tipo === 'token' && msg.token) { setErro(null); onToken(msg.token); return; }
      if (msg.tipo === 'erro' || msg.tipo === 'expirou') setErro('Não deu para confirmar agora. Toque em Fechar e tente de novo.');
    } catch {
      setErro('Não deu para confirmar agora. Tente de novo.');
    }
  }

  return (
    <Modal visible={visivel} animationType="slide" onRequestClose={onFechar}>
      <SafeAreaView style={{ flex: 1, backgroundColor: cor.bg }} edges={['top', 'bottom']}>
        <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingHorizontal: 16, paddingVertical: 12 }}>
          <Text style={{ color: cor.ink, fontSize: 16, fontWeight: '600' }}>Confirme que você não é um robô</Text>
          <Pressable onPress={onFechar} accessibilityRole="button" accessibilityLabel="Fechar" hitSlop={8}>
            <Text style={{ color: cor.accentInk, fontSize: 16 }}>Fechar</Text>
          </Pressable>
        </View>
        {erro ? <Text style={{ color: cor.bad, paddingHorizontal: 16, paddingBottom: 8 }}>{erro}</Text> : null}
        {visivel ? (
          <WebView
            originWhitelist={['*']}
            source={{ html: htmlTurnstile(), baseUrl: URL_BASE }}
            javaScriptEnabled
            onMessage={(e) => receber(e.nativeEvent.data)}
            style={{ flex: 1, backgroundColor: cor.bg }}
          />
        ) : null}
      </SafeAreaView>
    </Modal>
  );
}
