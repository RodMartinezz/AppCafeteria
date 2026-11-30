import React from 'react';
import { Image, StatusBar, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { OrderTracker } from '@/components/order-tracker';

export default function MiPedidoScreen() {
  return (
    <SafeAreaView style={styles.safe} edges={['top']}>
      <StatusBar barStyle="dark-content" backgroundColor="#F4F6F9" />

      <View style={styles.headerContainer}>
        <View>
          <Text style={styles.subtitulo}>Estado en tiempo real</Text>
          <View style={styles.tituloRow}>
            <Text style={styles.header}>Mi Pedido</Text>
            <View style={styles.badgeCampus}>
              <Text style={styles.badgeCampusTxt}>UMG</Text>
            </View>
          </View>
        </View>
        <View style={styles.logoCircle}>
          <Image
            source={require('../../assets/images/logo-marista.png')}
            style={{ width: 28, height: 28 }}
            resizeMode="contain"
          />
        </View>
      </View>

      <OrderTracker />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: {
    flex: 1,
    backgroundColor: '#F4F6F9',
  },
  headerContainer: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 18,
    paddingTop: 10,
    paddingBottom: 8,
  },
  subtitulo: {
    fontSize: 13,
    color: '#64748B',
    fontWeight: '600',
  },
  tituloRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  header: {
    fontSize: 25,
    fontWeight: '800',
    color: '#0F294A',
    letterSpacing: -0.5,
  },
  badgeCampus: {
    backgroundColor: '#FEF3C7',
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 6,
    borderWidth: 1,
    borderColor: '#FDE68A',
  },
  badgeCampusTxt: {
    fontSize: 10,
    fontWeight: '800',
    color: '#B45309',
  },
  logoCircle: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: '#FFFFFF',
    justifyContent: 'center',
    alignItems: 'center',
    borderWidth: 1.5,
    borderColor: '#F59E0B',
  },
});