import { Ionicons } from '@expo/vector-icons';
import * as Haptics from 'expo-haptics';
import { useRouter } from 'expo-router';
import React, { useEffect, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Animated,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';

import { useActiveOrder } from '@/context/active-order';
import { EstadoPedido } from '@/hooks/use-order-status';

const USE_NATIVE = Platform.OS !== 'web';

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
};

const ORDEN: EstadoPedido[] = ['En Cola', 'Preparando', 'Listo', 'Entregado'];

const INFO: Record<
  EstadoPedido,
  {
    icono: keyof typeof Ionicons.glyphMap;
    titulo: string;
    detalle: string;
    color: string;
  }
> = {
  'En Cola': {
    icono: 'time',
    titulo: 'Orden recibida en cocina',
    detalle: 'Tu pedido está formado. En cuanto el chef lo tome verás el cambio aquí.',
    color: '#F59E0B',
  },
  Preparando: {
    icono: 'flame',
    titulo: 'Preparando tus alimentos',
    detalle: 'Estamos cocinando tu orden al momento. ¡Ya falta muy poco!',
    color: '#2563EB',
  },
  Listo: {
    icono: 'checkmark-circle',
    titulo: '¡Listo para recoger!',
    detalle: 'Pasa a la barra de Cafetería UMG y muestra tu número de orden.',
    color: '#10B981',
  },
  Entregado: {
    icono: 'ribbon',
    titulo: 'Pedido entregado',
    detalle: 'Gracias por pedir en Cafetería UMG. ¡Buen provecho!',
    color: '#64748B',
  },
};

const PASOS: { estado: EstadoPedido; nombre: string; sub: string }[] = [
  { estado: 'En Cola', nombre: 'Recibido en cola', sub: 'Confirmado por el sistema' },
  { estado: 'Preparando', nombre: 'En preparación', sub: 'Cocina trabajando en tu orden' },
  { estado: 'Listo', nombre: 'Listo en barra', sub: 'Disponible para entrega' },
];

function PuntoActivo({ color }: { color: string }) {
  const [escala] = useState(() => new Animated.Value(1));

  useEffect(() => {
    const animacion = Animated.loop(
      Animated.sequence([
        Animated.timing(escala, { toValue: 1.22, duration: 700, useNativeDriver: USE_NATIVE }),
        Animated.timing(escala, { toValue: 1, duration: 700, useNativeDriver: USE_NATIVE }),
      ])
    );
    animacion.start();
    return () => animacion.stop();
  }, [escala]);

  return (
    <Animated.View style={[styles.punto, { backgroundColor: color, transform: [{ scale: escala }] }]}>
      <View style={styles.puntoInterno} />
    </Animated.View>
  );
}

function Pasos({ estado }: { estado: EstadoPedido }) {
  const indiceActual = ORDEN.indexOf(estado);

  return (
    <View style={styles.pasosCard}>
      <Text style={styles.seccionTitulo}>Progreso de tu orden</Text>
      {PASOS.map((paso, i) => {
        const hecho = i < indiceActual || estado === 'Entregado';
        const actual = i === indiceActual && estado !== 'Entregado';
        const color = INFO[paso.estado].color;

        return (
          <View key={paso.estado} style={styles.pasoFila}>
            <View style={styles.pasoColumnaIcono}>
              {actual ? (
                <PuntoActivo color={color} />
              ) : (
                <View style={[styles.punto, { backgroundColor: hecho ? PALETA.exito : '#E2E8F0' }]}>
                  {hecho && <Ionicons name="checkmark" size={15} color="#FFF" />}
                </View>
              )}
              {i < PASOS.length - 1 && (
                <View style={[styles.linea, { backgroundColor: hecho ? PALETA.exito : '#E2E8F0' }]} />
              )}
            </View>
            <View style={styles.pasoTextos}>
              <Text
                style={[
                  styles.pasoTexto,
                  actual && { color, fontWeight: '800' },
                  hecho && { color: PALETA.texto, fontWeight: '700' },
                ]}
              >
                {paso.nombre}
              </Text>
              <Text style={styles.pasoSubtexto}>{paso.sub}</Text>
            </View>
          </View>
        );
      })}
    </View>
  );
}

export function OrderTracker() {
  const router = useRouter();
  const { pedido, idPedido, conectado, listo, terminarSeguimiento } = useActiveOrder();

  const estadoAnteriorRef = useRef<EstadoPedido | null>(null);
  const [cardScale] = useState(() => new Animated.Value(1));

  useEffect(() => {
    if (!pedido) return;
    if (estadoAnteriorRef.current && estadoAnteriorRef.current !== pedido.estado) {
      if (Platform.OS !== 'web') {
        Haptics.notificationAsync(
          pedido.estado === 'Listo'
            ? Haptics.NotificationFeedbackType.Success
            : Haptics.NotificationFeedbackType.Warning
        );
      }
      Animated.sequence([
        Animated.timing(cardScale, { toValue: 1.03, duration: 120, useNativeDriver: USE_NATIVE }),
        Animated.spring(cardScale, { toValue: 1, friction: 5, useNativeDriver: USE_NATIVE }),
      ]).start();
    }
    estadoAnteriorRef.current = pedido.estado;
  }, [pedido, cardScale]);

  if (!listo || (idPedido != null && !pedido)) {
    return (
      <View style={styles.centro}>
        <ActivityIndicator size="large" color={PALETA.primario} />
        <Text style={styles.centroTexto}>Sincronizando con cocina…</Text>
      </View>
    );
  }

  if (!pedido) {
    return (
      <View style={styles.centro}>
        <View style={styles.emptyCard}>
          <View style={styles.emptyIconCircle}>
            <Ionicons name="receipt-outline" size={44} color={PALETA.primario} />
          </View>
          <Text style={styles.centroTitulo}>Aún no tienes pedidos activos</Text>
          <Text style={styles.centroTexto}>
            Explora el menú del día, arma tu orden y sigue su preparación en tiempo real desde aquí.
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
      </View>
    );
  }

  const info = INFO[pedido.estado] ?? INFO['En Cola'];
  const entregado = pedido.estado === 'Entregado';

  return (
    <ScrollView contentContainerStyle={styles.contenido} showsVerticalScrollIndicator={false}>
      <View style={styles.maxContainer}>
        <View style={styles.ticketHeader}>
          <View style={styles.ticketTopRow}>
            <View>
              <Text style={styles.ticketEtiqueta}>TICKET DE ENTREGA</Text>
              <Text style={styles.numeroOrden}>#{pedido.id_pedido}</Text>
            </View>
            <View style={styles.badgePagoTicket}>
              <Ionicons
                name={pedido.metodo_pago === 'Tarjeta' ? 'card-outline' : 'cash-outline'}
                size={15}
                color={PALETA.acento}
              />
              <Text style={styles.badgePagoTxt}>{pedido.metodo_pago ?? 'En caja'}</Text>
            </View>
          </View>

          <View style={styles.ticketDivider} />

          <View style={styles.ticketAlumnoRow}>
            <Ionicons name="person-circle-outline" size={18} color="#CBD5E1" />
            <Text style={styles.encabezadoNombre}>{pedido.nombre_estudiante}</Text>
          </View>
        </View>

        <Animated.View
          style={[
            styles.estadoCaja,
            {
              backgroundColor: PALETA.tarjeta,
              borderColor: info.color,
              transform: [{ scale: cardScale }],
            },
          ]}
        >
          <View style={[styles.estadoIconCircle, { backgroundColor: info.color + '18' }]}>
            <Ionicons name={info.icono} size={36} color={info.color} />
          </View>
          <Text style={[styles.estadoTitulo, { color: info.color }]}>{info.titulo}</Text>
          <Text style={styles.estadoDetalle}>{info.detalle}</Text>

          {pedido.estado === 'En Cola' && (
            <View style={styles.colaPill}>
              <Ionicons
                name={pedido.pedidos_antes === 0 ? 'sparkles' : 'hourglass-outline'}
                size={15}
                color={PALETA.primario}
              />
              <Text style={styles.colaTxt}>
                {pedido.pedidos_antes === 0
                  ? '¡Eres el siguiente en turno!'
                  : `${pedido.pedidos_antes} ${pedido.pedidos_antes === 1 ? 'orden antes' : 'órdenes antes'} que la tuya`}
              </Text>
            </View>
          )}
        </Animated.View>

        <Pasos estado={pedido.estado} />

        <View style={styles.resumen}>
          <View style={styles.resumenHeader}>
            <Ionicons name="bag-check-outline" size={19} color={PALETA.primario} />
            <Text style={styles.seccionTitulo}>Detalle de tu consumo</Text>
          </View>

          {pedido.items.map((item, i) => (
            <View key={i} style={styles.resumenFila}>
              <View style={styles.cantBadge}>
                <Text style={styles.cantBadgeTxt}>{item.cantidad}x</Text>
              </View>
              <Text style={styles.resumenItem}>{item.nombre}</Text>
            </View>
          ))}

          <View style={styles.resumenTotal}>
            <Text style={styles.resumenTotalLabel}>Total a pagar</Text>
            <Text style={styles.resumenTotalMonto}>${Number(pedido.total).toFixed(2)} MXN</Text>
          </View>
        </View>

        {!entregado && (
          <View style={styles.conexionBox}>
            <View
              style={[
                styles.conexionDot,
                { backgroundColor: conectado ? PALETA.exito : PALETA.acento },
              ]}
            />
            <Text style={styles.conexionTxt}>
              {conectado ? 'Conectado en tiempo real con cocina' : 'Reconectando con servidor…'}
            </Text>
          </View>
        )}

        {entregado && (
          <TouchableOpacity
            activeOpacity={0.85}
            style={styles.botonExito}
            onPress={async () => {
              await terminarSeguimiento();
              router.navigate('/');
            }}
          >
            <Ionicons name="add-circle-outline" size={20} color="#FFF" />
            <Text style={styles.botonTexto}>Hacer otro pedido</Text>
          </TouchableOpacity>
        )}
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  contenido: {
    paddingHorizontal: 18,
    paddingTop: 8,
    paddingBottom: 36,
    alignItems: 'center',
  },
  maxContainer: {
    width: '100%',
    maxWidth: 520,
  },
  centro: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    padding: 24,
  },
  emptyCard: {
    backgroundColor: PALETA.tarjeta,
    borderRadius: 22,
    padding: 28,
    alignItems: 'center',
    width: '100%',
    maxWidth: 420,
    borderWidth: 1,
    borderColor: PALETA.borde,
    shadowColor: '#0F172A',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.06,
    shadowRadius: 10,
    elevation: 3,
  },
  emptyIconCircle: {
    width: 84,
    height: 84,
    borderRadius: 42,
    backgroundColor: '#EFF6FF',
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 16,
  },
  centroTitulo: {
    fontSize: 20,
    fontWeight: '800',
    color: PALETA.primario,
    textAlign: 'center',
  },
  centroTexto: {
    color: PALETA.textoSecundario,
    textAlign: 'center',
    marginTop: 8,
    marginBottom: 22,
    fontSize: 14,
    lineHeight: 20,
  },
  ticketHeader: {
    backgroundColor: PALETA.primario,
    borderRadius: 20,
    padding: 20,
    marginBottom: 14,
    shadowColor: PALETA.primario,
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.22,
    shadowRadius: 10,
    elevation: 5,
  },
  ticketTopRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
  },
  ticketEtiqueta: {
    fontSize: 11,
    letterSpacing: 1.5,
    color: '#CBD5E1',
    fontWeight: '700',
  },
  numeroOrden: {
    fontSize: 44,
    fontWeight: '900',
    color: PALETA.acento,
    lineHeight: 48,
    marginTop: 2,
  },
  badgePagoTicket: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: 'rgba(255,255,255,0.12)',
    paddingVertical: 6,
    paddingHorizontal: 12,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: 'rgba(245, 158, 11, 0.35)',
  },
  badgePagoTxt: {
    color: '#FFFFFF',
    fontWeight: '700',
    fontSize: 13,
  },
  ticketDivider: {
    height: 1,
    backgroundColor: 'rgba(255,255,255,0.14)',
    marginVertical: 12,
  },
  ticketAlumnoRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  encabezadoNombre: {
    color: '#F8FAFC',
    fontSize: 15,
    fontWeight: '600',
  },
  estadoCaja: {
    borderWidth: 2,
    borderRadius: 18,
    padding: 20,
    alignItems: 'center',
    marginBottom: 14,
    shadowColor: '#0F172A',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.05,
    shadowRadius: 6,
    elevation: 2,
  },
  estadoIconCircle: {
    width: 68,
    height: 68,
    borderRadius: 34,
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 8,
  },
  estadoTitulo: {
    fontSize: 21,
    fontWeight: '800',
    textAlign: 'center',
  },
  estadoDetalle: {
    color: PALETA.textoSecundario,
    textAlign: 'center',
    marginTop: 6,
    fontSize: 14,
    lineHeight: 20,
  },
  colaPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginTop: 14,
    backgroundColor: '#EFF6FF',
    paddingVertical: 8,
    paddingHorizontal: 14,
    borderRadius: 10,
  },
  colaTxt: {
    fontWeight: '700',
    color: PALETA.primario,
    fontSize: 13,
  },
  pasosCard: {
    backgroundColor: PALETA.tarjeta,
    borderRadius: 18,
    padding: 18,
    marginBottom: 14,
    borderWidth: 1,
    borderColor: PALETA.borde,
  },
  seccionTitulo: {
    fontWeight: '800',
    fontSize: 15,
    color: PALETA.primario,
    marginBottom: 12,
  },
  pasoFila: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    minHeight: 56,
  },
  pasoColumnaIcono: {
    width: 34,
    alignItems: 'center',
  },
  punto: {
    width: 26,
    height: 26,
    borderRadius: 13,
    alignItems: 'center',
    justifyContent: 'center',
  },
  puntoInterno: {
    width: 10,
    height: 10,
    borderRadius: 5,
    backgroundColor: '#fff',
  },
  linea: {
    width: 3,
    flex: 1,
    marginVertical: 3,
    borderRadius: 2,
  },
  pasoTextos: {
    marginLeft: 12,
    flex: 1,
  },
  pasoTexto: {
    fontSize: 15,
    color: '#94A3B8',
    fontWeight: '600',
  },
  pasoSubtexto: {
    fontSize: 12,
    color: PALETA.textoSecundario,
    marginTop: 2,
  },
  resumen: {
    backgroundColor: PALETA.tarjeta,
    borderRadius: 18,
    padding: 18,
    borderWidth: 1,
    borderColor: PALETA.borde,
  },
  resumenHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginBottom: 4,
  },
  resumenFila: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 6,
    gap: 10,
  },
  cantBadge: {
    backgroundColor: '#EFF6FF',
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 7,
  },
  cantBadgeTxt: {
    fontSize: 13,
    fontWeight: '800',
    color: PALETA.primario,
  },
  resumenItem: {
    fontSize: 15,
    color: PALETA.texto,
    fontWeight: '500',
  },
  resumenTotal: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    borderTopWidth: 1,
    borderTopColor: PALETA.borde,
    marginTop: 12,
    paddingTop: 12,
  },
  resumenTotalLabel: {
    fontWeight: '700',
    fontSize: 15,
    color: PALETA.textoSecundario,
  },
  resumenTotalMonto: {
    fontWeight: '800',
    fontSize: 18,
    color: PALETA.primario,
  },
  conexionBox: {
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
    gap: 8,
    marginTop: 16,
  },
  conexionDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
  },
  conexionTxt: {
    fontSize: 12,
    fontWeight: '600',
    color: PALETA.textoSecundario,
  },
  botonPrimario: {
    backgroundColor: PALETA.primario,
    paddingVertical: 14,
    paddingHorizontal: 26,
    borderRadius: 14,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  botonExito: {
    backgroundColor: PALETA.exito,
    paddingVertical: 16,
    paddingHorizontal: 28,
    borderRadius: 16,
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
    gap: 8,
    marginTop: 18,
    shadowColor: PALETA.exito,
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.25,
    shadowRadius: 8,
    elevation: 4,
  },
  botonTexto: {
    color: '#fff',
    fontWeight: '800',
    fontSize: 16,
  },
});