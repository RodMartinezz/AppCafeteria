import { Ionicons } from '@expo/vector-icons';
import { useFocusEffect, useRouter } from 'expo-router';
import React, { useCallback, useState } from 'react';
import {
  ActivityIndicator,
  FlatList,
  Image,
  RefreshControl,
  StatusBar,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { API_URL } from '@/constants/api';
import { useStudentAuth } from '@/context/student-auth';

type EstadoPedido = 'En Cola' | 'Preparando' | 'Listo' | 'Entregado';

interface ItemHistorial {
  cantidad: number;
  nombre: string;
  notas?: string | null;
  precio?: number;
}

interface PedidoHistorial {
  id_pedido: number;
  nombre_estudiante: string;
  matricula: string;
  estado: EstadoPedido;
  fecha_hora: string;
  total: number;
  metodo_pago: string | null;
  items: ItemHistorial[];
}

const PALETA = {
  primario: '#0F294A',
  primarioClaro: '#1E467A',
  acento: '#F59E0B',
  exito: '#10B981',
  fondo: '#F4F6F9',
  tarjeta: '#FFFFFF',
  texto: '#1E293B',
  textoSecundario: '#64748B',
  borde: '#E2E8F0',
  peligro: '#EF4444',
};

const ESTADO_INFO: Record<
  EstadoPedido,
  { etiqueta: string; color: string; fondo: string; icono: keyof typeof Ionicons.glyphMap }
> = {
  'En Cola': { etiqueta: 'En cola', color: '#B45309', fondo: '#FEF3C7', icono: 'time' },
  Preparando: { etiqueta: 'Preparando', color: '#1D4ED8', fondo: '#DBEAFE', icono: 'flame' },
  Listo: { etiqueta: 'Listo', color: '#047857', fondo: '#D1FAE5', icono: 'checkmark-circle' },
  Entregado: { etiqueta: 'Entregado', color: '#475569', fondo: '#E2E8F0', icono: 'ribbon' },
};

const MESES = ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sep', 'oct', 'nov', 'dic'];

function formatearFecha(valor: string): string {
  const fecha = new Date(valor.includes('T') ? valor : valor.replace(' ', 'T'));
  if (Number.isNaN(fecha.getTime())) return valor;
  const dia = String(fecha.getDate()).padStart(2, '0');
  const mes = MESES[fecha.getMonth()];
  const anio = fecha.getFullYear();
  const horas = String(fecha.getHours()).padStart(2, '0');
  const minutos = String(fecha.getMinutes()).padStart(2, '0');
  return `${dia} ${mes} ${anio} · ${horas}:${minutos}`;
}

function TarjetaPedido({ pedido }: { pedido: PedidoHistorial }) {
  const info = ESTADO_INFO[pedido.estado] ?? ESTADO_INFO.Entregado;
  const visibles = pedido.items.slice(0, 4);
  const restantes = pedido.items.length - visibles.length;

  return (
    <View style={styles.tarjeta}>
      <View style={styles.tarjetaTop}>
        <View style={{ flex: 1, paddingRight: 8 }}>
          <Text style={styles.numero}>Pedido #{pedido.id_pedido}</Text>
          <Text style={styles.fecha}>{formatearFecha(pedido.fecha_hora)}</Text>
        </View>
        <View style={[styles.estadoBadge, { backgroundColor: info.fondo }]}>
          <Ionicons name={info.icono} size={13} color={info.color} />
          <Text style={[styles.estadoTxt, { color: info.color }]}>{info.etiqueta}</Text>
        </View>
      </View>

      <View style={styles.divisor} />

      {visibles.map((item, indice) => (
        <View key={`${pedido.id_pedido}-${indice}`} style={styles.itemFila}>
          <View style={styles.cantBadge}>
            <Text style={styles.cantTxt}>{item.cantidad}x</Text>
          </View>
          <Text style={styles.itemNombre} numberOfLines={1}>
            {item.nombre}
          </Text>
          {item.precio != null && (
            <Text style={styles.itemPrecio}>
              ${(Number(item.precio) * item.cantidad).toFixed(2)}
            </Text>
          )}
        </View>
      ))}

      {restantes > 0 && (
        <Text style={styles.masItems}>
          +{restantes} producto{restantes === 1 ? '' : 's'} más
        </Text>
      )}

      <View style={styles.tarjetaFooter}>
        <View style={styles.pagoBox}>
          <Ionicons
            name={pedido.metodo_pago === 'Tarjeta' ? 'card-outline' : 'cash-outline'}
            size={15}
            color={PALETA.textoSecundario}
          />
          <Text style={styles.pagoTxt}>{pedido.metodo_pago ?? 'En caja'}</Text>
        </View>
        <Text style={styles.totalTxt}>${Number(pedido.total).toFixed(2)} MXN</Text>
      </View>
    </View>
  );
}

export default function HistorialScreen() {
  const router = useRouter();
  const { estudiante } = useStudentAuth();
  const matricula = estudiante?.matricula ?? '';

  const [pedidos, setPedidos] = useState<PedidoHistorial[]>([]);
  const [cargando, setCargando] = useState(true);
  const [refrescando, setRefrescando] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const cargar = useCallback(
    async (esRefresco = false) => {
      if (!matricula) {
        setCargando(false);
        return;
      }
      if (esRefresco) setRefrescando(true);
      else setCargando(true);
      setError(null);

      try {
        const res = await fetch(`${API_URL}/estudiante/${matricula}/pedidos?limite=50`);
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        const datos = await res.json();
        setPedidos(Array.isArray(datos.pedidos) ? datos.pedidos : []);
      } catch {
        setError('No se pudo cargar tu historial. Revisa que el servidor esté encendido.');
      } finally {
        setCargando(false);
        setRefrescando(false);
      }
    },
    [matricula],
  );

  useFocusEffect(
    useCallback(() => {
      cargar();
    }, [cargar]),
  );

  const totalGastado = pedidos.reduce((acumulado, pedido) => acumulado + Number(pedido.total), 0);

  const resumen =
    pedidos.length > 0 ? (
      <View style={styles.resumen}>
        <View style={styles.resumenBloque}>
          <Text style={styles.resumenValor}>{pedidos.length}</Text>
          <Text style={styles.resumenLabel}>{pedidos.length === 1 ? 'pedido' : 'pedidos'}</Text>
        </View>
        <View style={styles.resumenSeparador} />
        <View style={styles.resumenBloque}>
          <Text style={styles.resumenValor}>${totalGastado.toFixed(2)}</Text>
          <Text style={styles.resumenLabel}>Total en estos pedidos</Text>
        </View>
      </View>
    ) : undefined;

  const vacio = (
    <View style={styles.vacioCard}>
      <View style={styles.vacioIcono}>
        <Ionicons name="receipt-outline" size={42} color={PALETA.primario} />
      </View>
      <Text style={styles.vacioTitulo}>Todavía no tienes pedidos</Text>
      <Text style={styles.vacioTexto}>
        Cuando ordenes algo en la cafetería, aparecerá aquí para que puedas consultarlo después.
      </Text>
      <TouchableOpacity
        activeOpacity={0.85}
        style={styles.botonPrimario}
        onPress={() => router.navigate('/')}
      >
        <Ionicons name="restaurant" size={18} color="#FFF" />
        <Text style={styles.botonTexto}>Ir al Menú</Text>
      </TouchableOpacity>
    </View>
  );

  return (
    <SafeAreaView style={styles.safe} edges={['top']}>
      <StatusBar barStyle="dark-content" />

      <View style={styles.headerContainer}>
        <View>
          <Text style={styles.subtitulo}>Tus órdenes anteriores</Text>
          <View style={styles.tituloRow}>
            <Text style={styles.header}>Historial</Text>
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

      {cargando && pedidos.length === 0 ? (
        <View style={styles.centro}>
          <ActivityIndicator size="large" color={PALETA.primario} />
          <Text style={styles.centroTexto}>Cargando tus pedidos…</Text>
        </View>
      ) : (
        <FlatList
          data={pedidos}
          keyExtractor={(pedido) => String(pedido.id_pedido)}
          renderItem={({ item }) => <TarjetaPedido pedido={item} />}
          contentContainerStyle={[styles.lista, pedidos.length === 0 && styles.listaVacia]}
          showsVerticalScrollIndicator={false}
          ListHeaderComponent={resumen}
          refreshControl={
            <RefreshControl
              refreshing={refrescando}
              onRefresh={() => cargar(true)}
              tintColor={PALETA.primario}
              colors={[PALETA.primario]}
            />
          }
          ListEmptyComponent={
            error ? (
              <View style={styles.errorCard}>
                <Ionicons name="cloud-offline-outline" size={38} color={PALETA.peligro} />
                <Text style={styles.errorTitulo}>Sin conexión con el historial</Text>
                <Text style={styles.errorTexto}>{error}</Text>
                <TouchableOpacity
                  activeOpacity={0.85}
                  style={styles.botonReintentar}
                  onPress={() => cargar()}
                >
                  <Ionicons name="refresh" size={16} color="#FFF" />
                  <Text style={styles.botonTexto}>Reintentar</Text>
                </TouchableOpacity>
              </View>
            ) : (
              vacio
            )
          }
        />
      )}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: {
    flex: 1,
    backgroundColor: PALETA.fondo,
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
    color: PALETA.textoSecundario,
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
    color: PALETA.primario,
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
    borderColor: PALETA.acento,
  },
  lista: {
    paddingHorizontal: 18,
    paddingBottom: 30,
    flexGrow: 1,
  },
  listaVacia: {
    justifyContent: 'center',
  },
  resumen: {
    backgroundColor: PALETA.primario,
    borderRadius: 18,
    paddingVertical: 16,
    paddingHorizontal: 18,
    marginBottom: 14,
    flexDirection: 'row',
    alignItems: 'center',
  },
  resumenBloque: {
    flex: 1,
    alignItems: 'center',
  },
  resumenValor: {
    color: '#FFFFFF',
    fontSize: 22,
    fontWeight: '900',
  },
  resumenLabel: {
    color: '#CBD5E1',
    fontSize: 11,
    fontWeight: '600',
    marginTop: 2,
    textAlign: 'center',
  },
  resumenSeparador: {
    width: 1,
    height: 34,
    backgroundColor: 'rgba(255,255,255,0.18)',
  },
  tarjeta: {
    backgroundColor: PALETA.tarjeta,
    borderRadius: 16,
    padding: 15,
    marginBottom: 12,
    borderWidth: 1,
    borderColor: PALETA.borde,
    shadowColor: '#0F172A',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.05,
    shadowRadius: 5,
    elevation: 2,
  },
  tarjetaTop: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
  },
  numero: {
    fontSize: 16,
    fontWeight: '800',
    color: PALETA.primario,
  },
  fecha: {
    fontSize: 12,
    color: PALETA.textoSecundario,
    fontWeight: '600',
    marginTop: 2,
  },
  estadoBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 9,
    paddingVertical: 4,
    borderRadius: 8,
  },
  estadoTxt: {
    fontSize: 11,
    fontWeight: '800',
  },
  divisor: {
    height: 1,
    backgroundColor: PALETA.borde,
    marginVertical: 10,
  },
  itemFila: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingVertical: 3,
  },
  cantBadge: {
    backgroundColor: '#EFF6FF',
    borderRadius: 6,
    paddingHorizontal: 7,
    paddingVertical: 2,
    minWidth: 30,
    alignItems: 'center',
  },
  cantTxt: {
    fontSize: 12,
    fontWeight: '800',
    color: PALETA.primario,
  },
  itemNombre: {
    flex: 1,
    fontSize: 14,
    color: PALETA.texto,
    fontWeight: '500',
  },
  itemPrecio: {
    fontSize: 13,
    color: PALETA.primarioClaro,
    fontWeight: '700',
  },
  masItems: {
    fontSize: 12,
    color: PALETA.textoSecundario,
    fontWeight: '600',
    marginTop: 4,
    marginLeft: 38,
  },
  tarjetaFooter: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    borderTopWidth: 1,
    borderTopColor: PALETA.borde,
    marginTop: 10,
    paddingTop: 10,
  },
  pagoBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
  },
  pagoTxt: {
    fontSize: 12,
    color: PALETA.textoSecundario,
    fontWeight: '600',
  },
  totalTxt: {
    fontSize: 16,
    fontWeight: '800',
    color: PALETA.primario,
  },
  centro: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    padding: 24,
  },
  centroTexto: {
    marginTop: 10,
    color: PALETA.textoSecundario,
    fontWeight: '600',
    fontSize: 14,
  },
  vacioCard: {
    backgroundColor: PALETA.tarjeta,
    borderRadius: 22,
    padding: 26,
    alignItems: 'center',
    width: '100%',
    maxWidth: 420,
    alignSelf: 'center',
    borderWidth: 1,
    borderColor: PALETA.borde,
    shadowColor: '#0F172A',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.06,
    shadowRadius: 10,
    elevation: 3,
  },
  vacioIcono: {
    width: 80,
    height: 80,
    borderRadius: 40,
    backgroundColor: '#EFF6FF',
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 14,
  },
  vacioTitulo: {
    fontSize: 19,
    fontWeight: '800',
    color: PALETA.primario,
    textAlign: 'center',
  },
  vacioTexto: {
    fontSize: 14,
    color: PALETA.textoSecundario,
    textAlign: 'center',
    lineHeight: 20,
    marginTop: 6,
    marginBottom: 20,
  },
  botonPrimario: {
    backgroundColor: PALETA.primario,
    paddingVertical: 13,
    paddingHorizontal: 22,
    borderRadius: 13,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  botonTexto: {
    color: '#FFF',
    fontWeight: '800',
    fontSize: 15,
  },
  errorCard: {
    backgroundColor: '#FEF2F2',
    borderRadius: 22,
    padding: 26,
    alignItems: 'center',
    width: '100%',
    maxWidth: 420,
    alignSelf: 'center',
    borderWidth: 1,
    borderColor: '#FECACA',
  },
  errorTitulo: {
    fontSize: 18,
    fontWeight: '800',
    color: PALETA.peligro,
    textAlign: 'center',
    marginTop: 10,
  },
  errorTexto: {
    fontSize: 13,
    color: '#991B1B',
    textAlign: 'center',
    lineHeight: 19,
    marginTop: 6,
    marginBottom: 18,
  },
  botonReintentar: {
    backgroundColor: PALETA.peligro,
    paddingVertical: 12,
    paddingHorizontal: 20,
    borderRadius: 12,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
});
