import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  Image,
  FlatList,
  TouchableOpacity,
  StyleSheet,
  Alert,
  Modal,
  ActivityIndicator,
  StatusBar,
  Animated,
  Platform,
  LayoutAnimation,
  UIManager,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import * as Haptics from 'expo-haptics';

import { API_URL } from '@/constants/api';
import { useActiveOrder } from '@/context/active-order';
import { useStudentAuth } from '@/context/student-auth';

if (Platform.OS === 'android' && UIManager.setLayoutAnimationEnabledExperimental) {
  UIManager.setLayoutAnimationEnabledExperimental(true);
}

const USE_NATIVE = Platform.OS !== 'web';

interface Producto {
  id_producto: number;
  nombre: string;
  precio: string | number;
  categoria: 'Comida' | 'Bebida';
}

const ETIQUETA_ESTADO: Record<string, string> = {
  'En Cola': 'Pendiente en cocina',
  'Preparando': 'Preparando tu orden',
  'Listo': '¡Listo para recoger!',
};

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

function TarjetaProductoAnimada({
  item,
  index,
  cantidad,
  onAgregar,
  onQuitar,
}: {
  item: Producto;
  index: number;
  cantidad: number;
  onAgregar: (p: Producto) => void;
  onQuitar: (id: number) => void;
}) {
  const [fadeAnim] = useState(() => new Animated.Value(0));
  const [slideAnim] = useState(() => new Animated.Value(18));
  const [scaleAnim] = useState(() => new Animated.Value(1));

  useEffect(() => {
    Animated.parallel([
      Animated.timing(fadeAnim, {
        toValue: 1,
        duration: 280,
        delay: Math.min(index * 45, 300),
        useNativeDriver: USE_NATIVE,
      }),
      Animated.spring(slideAnim, {
        toValue: 0,
        friction: 7,
        tension: 65,
        delay: Math.min(index * 45, 300),
        useNativeDriver: USE_NATIVE,
      }),
    ]).start();
  }, [index, fadeAnim, slideAnim]);

  const animarPulso = () => {
    Animated.sequence([
      Animated.timing(scaleAnim, {
        toValue: 0.96,
        duration: 80,
        useNativeDriver: USE_NATIVE,
      }),
      Animated.spring(scaleAnim, {
        toValue: 1,
        friction: 4,
        tension: 120,
        useNativeDriver: USE_NATIVE,
      }),
    ]).start();
  };

  return (
    <Animated.View
      style={[
        styles.card,
        cantidad > 0 && styles.cardSeleccionada,
        {
          opacity: fadeAnim,
          transform: [{ translateY: slideAnim }, { scale: scaleAnim }],
        },
      ]}
    >
      <View style={styles.cardIconBox}>
        <Ionicons
          name={item.categoria === 'Comida' ? 'restaurant' : 'cafe'}
          size={22}
          color={PALETA.primario}
        />
      </View>

      <View style={{ flex: 1, paddingRight: 10 }}>
        <Text style={styles.nom}>{item.nombre}</Text>
        <Text style={styles.precio}>${Number(item.precio).toFixed(2)} MXN</Text>
      </View>

      {cantidad === 0 ? (
        <TouchableOpacity
          accessibilityRole="button"
          accessibilityLabel={`Agregar ${item.nombre}`}
          activeOpacity={0.75}
          onPress={() => {
            animarPulso();
            onAgregar(item);
          }}
          style={styles.btnAdd}
        >
          <Ionicons name="add" size={18} color="#FFF" />
          <Text style={styles.txtBtnAdd}>Agregar</Text>
        </TouchableOpacity>
      ) : (
        <View style={styles.counterBox}>
          <TouchableOpacity
            onPress={() => {
              animarPulso();
              onQuitar(item.id_producto);
            }}
            style={styles.counterBtn}
          >
            <Ionicons name="remove" size={16} color={PALETA.primario} />
          </TouchableOpacity>
          <Text style={styles.counterTxt}>{cantidad}</Text>
          <TouchableOpacity
            onPress={() => {
              animarPulso();
              onAgregar(item);
            }}
            style={[styles.counterBtn, styles.counterBtnPlus]}
          >
            <Ionicons name="add" size={16} color="#FFF" />
          </TouchableOpacity>
        </View>
      )}
    </Animated.View>
  );
}

function SkeletonMenu() {
  const [pulseAnim] = useState(() => new Animated.Value(0.45));

  useEffect(() => {
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(pulseAnim, {
          toValue: 1,
          duration: 700,
          useNativeDriver: USE_NATIVE,
        }),
        Animated.timing(pulseAnim, {
          toValue: 0.45,
          duration: 700,
          useNativeDriver: USE_NATIVE,
        }),
      ])
    );
    loop.start();
    return () => loop.stop();
  }, [pulseAnim]);

  return (
    <View style={{ paddingTop: 4 }}>
      {[1, 2, 3, 4, 5].map((item) => (
        <Animated.View
          key={item}
          style={[styles.card, { opacity: pulseAnim, borderColor: '#E2E8F0' }]}
        >
          <View style={styles.skeletonIcon} />
          <View style={{ flex: 1, paddingRight: 16, gap: 8 }}>
            <View style={styles.skeletonTitle} />
            <View style={styles.skeletonPrice} />
          </View>
          <View style={styles.skeletonBtn} />
        </Animated.View>
      ))}
    </View>
  );
}

export default function App() {
  const router = useRouter();
  const { pedido: pedidoActivo, iniciarSeguimiento } = useActiveOrder();
  const { estudiante, cerrarSesion } = useStudentAuth();

  const [menu, setMenu] = useState<Producto[]>([]);
  const [filtro, setFiltro] = useState<'Comida' | 'Bebida'>('Comida');
  const [carrito, setCarrito] = useState<Producto[]>([]);
  const [errorDebug, setErrorDebug] = useState<string | null>(null);
  const [cargandoMenu, setCargandoMenu] = useState(true);
  const [modalVisible, setModalVisible] = useState(false);
  const [metodoPago, setMetodoPago] = useState('Efectivo');
  const [enviando, setEnviando] = useState(false);

  const [menuOpacity] = useState(() => new Animated.Value(0));
  const [menuSlideY] = useState(() => new Animated.Value(28));

  const [orderBtnScale] = useState(() => new Animated.Value(1));
  const [bannerPulse] = useState(() => new Animated.Value(1));
  const [tabSlideAnim] = useState(() => new Animated.Value(0));
  const [segmentWidth, setSegmentWidth] = useState(0);

  const cargarDatos = async () => {
    try {
      setCargandoMenu(true);
      setErrorDebug(null);
      const res = await fetch(`${API_URL}/menu`);
      const d = await res.json();
      setMenu(d.menu || []);
    } catch (e: any) {
      setErrorDebug('Sin conexión con la cafetería: ' + e.message);
    } finally {
      setCargandoMenu(false);
    }
  };

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    cargarDatos();
    Animated.parallel([
      Animated.timing(menuOpacity, {
        toValue: 1,
        duration: 340,
        useNativeDriver: USE_NATIVE,
      }),
      Animated.spring(menuSlideY, {
        toValue: 0,
        friction: 7,
        tension: 60,
        useNativeDriver: USE_NATIVE,
      }),
    ]).start();
  }, [menuOpacity, menuSlideY]);

  useEffect(() => {
    if (pedidoActivo && pedidoActivo.estado !== 'Entregado') {
      const loop = Animated.loop(
        Animated.sequence([
          Animated.timing(bannerPulse, {
            toValue: 1.18,
            duration: 750,
            useNativeDriver: USE_NATIVE,
          }),
          Animated.timing(bannerPulse, {
            toValue: 1,
            duration: 750,
            useNativeDriver: USE_NATIVE,
          }),
        ])
      );
      loop.start();
      return () => loop.stop();
    }
  }, [pedidoActivo, bannerPulse]);

  const cambiarCategoria = (nuevaCategoria: 'Comida' | 'Bebida') => {
    if (nuevaCategoria === filtro) return;
    if (Platform.OS !== 'web') {
      Haptics.selectionAsync();
    }
    LayoutAnimation.configureNext(LayoutAnimation.Presets.easeInEaseOut);
    setFiltro(nuevaCategoria);
    Animated.spring(tabSlideAnim, {
      toValue: nuevaCategoria === 'Comida' ? 0 : 1,
      friction: 7,
      tension: 80,
      useNativeDriver: USE_NATIVE,
    }).start();
  };

  const rebotarBotonOrden = () => {
    Animated.sequence([
      Animated.timing(orderBtnScale, {
        toValue: 1.04,
        duration: 100,
        useNativeDriver: USE_NATIVE,
      }),
      Animated.spring(orderBtnScale, {
        toValue: 1,
        friction: 4,
        tension: 110,
        useNativeDriver: USE_NATIVE,
      }),
    ]).start();
  };

  const agregarAlCarrito = (producto: Producto) => {
    if (Platform.OS !== 'web') {
      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    }
    setCarrito((prev) => [...prev, producto]);
    rebotarBotonOrden();
  };

  const quitarDelCarrito = (idProducto: number) => {
    if (Platform.OS !== 'web') {
      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    }
    setCarrito((prev) => {
      const idx = prev.findIndex((p) => p.id_producto === idProducto);
      if (idx === -1) return prev;
      const copia = [...prev];
      copia.splice(idx, 1);
      return copia;
    });
    rebotarBotonOrden();
  };

  const obtenerCantidad = (idProducto: number) =>
    carrito.filter((p) => p.id_producto === idProducto).length;

  const agruparCarrito = (productos: { id_producto: number }[]) => {
    const porId: Record<number, number> = {};
    productos.forEach((p) => {
      porId[p.id_producto] = (porId[p.id_producto] || 0) + 1;
    });
    return Object.entries(porId).map(([id, cantidad]) => ({
      id_producto: Number(id),
      cantidad,
      notas: '',
    }));
  };

  const totalCarrito = carrito.reduce((acc, item) => acc + Number(item.precio), 0);

  const abrirModalPago = () => {
    if (carrito.length === 0) {
      return Alert.alert('Carrito vacío', 'Selecciona al menos un producto del menú.');
    }
    if (Platform.OS !== 'web') {
      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
    }
    setModalVisible(true);
  };

  const procesarPedido = async () => {
    if (!estudiante) return;
    setEnviando(true);
    try {
      const res = await fetch(`${API_URL}/ordenar`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          nombre_estudiante: estudiante.nombre,
          matricula: estudiante.matricula,
          metodo_pago: metodoPago,
          items: agruparCarrito(carrito),
        }),
      });

      const d = await res.json();

      if (res.ok) {
        if (Platform.OS !== 'web') {
          Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
        }
        setModalVisible(false);
        await iniciarSeguimiento(d.numero_orden);
        setCarrito([]);
        setMetodoPago('Efectivo');
        router.navigate('/mi-pedido');
      } else {
        Alert.alert('Error', typeof d.detail === 'string' ? d.detail : 'Revisa los datos de tu pedido.');
      }
    } catch {
      Alert.alert('Error de red', 'No se pudo conectar con el servidor para enviar la orden.');
    } finally {
      setEnviando(false);
    }
  };

  const nombreUsuario = estudiante?.nombre ?? '';
  const matriculaUsuario = estudiante?.matricula ?? '';
  const primerNombre = nombreUsuario.split(' ')[0];

  const translateXTab = tabSlideAnim.interpolate({
    inputRange: [0, 1],
    outputRange: [0, segmentWidth / 2],
  });

  return (
    <SafeAreaView style={styles.safe}>
      <StatusBar barStyle="dark-content" />

      <Animated.View
        style={{
          flex: 1,
          opacity: menuOpacity,
          transform: [{ translateY: menuSlideY }],
        }}
      >
        <View style={styles.headerContainer}>
          <View>
            <Text style={styles.saludo}>¡Hola, {primerNombre}!</Text>
            <View style={styles.tituloRow}>
              <Text style={styles.header}>Cafetería UMG</Text>
              <View style={styles.badgeCampus}>
                <Text style={styles.badgeCampusTxt}>CAMPUS</Text>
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

        <View style={styles.credencialBar}>
          <View style={styles.credencialInfo}>
            <Ionicons name="person-circle" size={22} color={PALETA.primario} />
            <View>
              <Text style={styles.credencialNombre} numberOfLines={1}>
                {nombreUsuario}
              </Text>
              <Text style={styles.credencialMat}>Matrícula: {matriculaUsuario}</Text>
            </View>
          </View>
          <TouchableOpacity
            accessibilityRole="button"
            accessibilityLabel="Cerrar sesión"
            onPress={() => {
              if (Platform.OS !== 'web') Haptics.selectionAsync();
              cerrarSesion();
            }}
            style={styles.btnCambiar}
          >
            <Ionicons name="log-out-outline" size={15} color={PALETA.primario} />
            <Text style={styles.txtCambiar}>Salir</Text>
          </TouchableOpacity>
        </View>

        {pedidoActivo && pedidoActivo.estado !== 'Entregado' && (
          <TouchableOpacity
            activeOpacity={0.85}
            style={[
              styles.bannerPedido,
              pedidoActivo.estado === 'Listo' && styles.bannerListo,
            ]}
            onPress={() => router.navigate('/mi-pedido')}
          >
            <View style={styles.bannerLeft}>
              <Animated.View style={{ transform: [{ scale: bannerPulse }] }}>
                <Ionicons
                  name={pedidoActivo.estado === 'Listo' ? 'checkmark-circle' : 'time'}
                  size={20}
                  color="#FFF"
                />
              </Animated.View>
              <Text style={styles.bannerTxt}>
                Orden #{pedidoActivo.id_pedido} • {ETIQUETA_ESTADO[pedidoActivo.estado] || pedidoActivo.estado}
              </Text>
            </View>
            <Ionicons name="chevron-forward" size={18} color="#FFF" />
          </TouchableOpacity>
        )}

        {errorDebug && (
          <View style={styles.errorBox}>
            <Text style={styles.errorTxt}>{errorDebug}</Text>
            <TouchableOpacity onPress={cargarDatos} style={styles.btnRetry}>
              <Ionicons name="refresh" size={14} color="#FFF" />
              <Text style={styles.txtRetry}>Reintentar conexión</Text>
            </TouchableOpacity>
          </View>
        )}

        <View
          style={styles.segmentedContainer}
          onLayout={(e) => setSegmentWidth(e.nativeEvent.layout.width - 8)}
        >
          {segmentWidth > 0 && (
            <Animated.View
              style={[
                styles.slidingPill,
                {
                  width: segmentWidth / 2,
                  transform: [{ translateX: translateXTab }],
                },
              ]}
            />
          )}

          <TouchableOpacity
            activeOpacity={0.8}
            onPress={() => cambiarCategoria('Comida')}
            style={styles.segmentBtn}
          >
            <Ionicons
              name="fast-food"
              size={18}
              color={filtro === 'Comida' ? PALETA.primario : PALETA.textoSecundario}
            />
            <Text style={filtro === 'Comida' ? styles.txtSegActivo : styles.txtSegInactivo}>
              Comida
            </Text>
          </TouchableOpacity>

          <TouchableOpacity
            activeOpacity={0.8}
            onPress={() => cambiarCategoria('Bebida')}
            style={styles.segmentBtn}
          >
            <Ionicons
              name="wine"
              size={18}
              color={filtro === 'Bebida' ? PALETA.primario : PALETA.textoSecundario}
            />
            <Text style={filtro === 'Bebida' ? styles.txtSegActivo : styles.txtSegInactivo}>
              Bebidas
            </Text>
          </TouchableOpacity>
        </View>

        {cargandoMenu ? (
          <SkeletonMenu />
        ) : (
          <FlatList
            key={filtro}
            data={menu.filter((item) => item.categoria === filtro)}
            keyExtractor={(item) => item.id_producto.toString()}
            showsVerticalScrollIndicator={false}
            contentContainerStyle={{ paddingBottom: 20 }}
            ListEmptyComponent={
              <View style={styles.emptyBox}>
                <Ionicons name="restaurant-outline" size={40} color="#CBD5E1" />
                <Text style={styles.empty}>No hay productos disponibles en esta categoría.</Text>
              </View>
            }
            renderItem={({ item, index }) => (
              <TarjetaProductoAnimada
                item={item}
                index={index}
                cantidad={obtenerCantidad(item.id_producto)}
                onAgregar={agregarAlCarrito}
                onQuitar={quitarDelCarrito}
              />
            )}
          />
        )}

        <Animated.View style={{ transform: [{ scale: orderBtnScale }] }}>
          <TouchableOpacity
            accessibilityRole="button"
            accessibilityLabel="Revisar y pedir"
            activeOpacity={0.85}
            onPress={abrirModalPago}
            style={[styles.btnOrder, carrito.length === 0 && styles.btnOrderDisabled]}
          >
            <View style={styles.orderBadge}>
              <Text style={styles.orderBadgeTxt}>{carrito.length}</Text>
            </View>
            <Text style={styles.txtOrder}>Revisar y Pedir</Text>
            <Text style={styles.txtOrderPrecio}>${totalCarrito.toFixed(2)}</Text>
          </TouchableOpacity>
        </Animated.View>
      </Animated.View>

      <Modal
        animationType="slide"
        transparent={true}
        visible={modalVisible}
        onRequestClose={() => setModalVisible(false)}
      >
        <View style={styles.modalOverlay}>
          <View style={styles.modalContent}>
            <View style={styles.modalHandle} />
            <Text style={styles.modalTitulo}>Confirmar Método de Pago</Text>
            <Text style={styles.modalSubtitulo}>
              Total a liquidar en caja:{' '}
              <Text style={{ fontWeight: '700', color: PALETA.primario }}>
                ${totalCarrito.toFixed(2)} MXN
              </Text>
            </Text>

            <TouchableOpacity
              accessibilityRole="radio"
              accessibilityLabel="Pago en efectivo"
              accessibilityState={{ checked: metodoPago === 'Efectivo' }}
              activeOpacity={0.8}
              style={[styles.opcionPago, metodoPago === 'Efectivo' && styles.opcionSeleccionada]}
              onPress={() => setMetodoPago('Efectivo')}
            >
              <View style={styles.opcionLeft}>
                <View style={[styles.iconPagoBox, metodoPago === 'Efectivo' && styles.iconPagoActivo]}>
                  <Ionicons
                    name="cash-outline"
                    size={22}
                    color={metodoPago === 'Efectivo' ? '#FFF' : PALETA.primario}
                  />
                </View>
                <View>
                  <Text style={styles.opcionTexto}>Efectivo</Text>
                  <Text style={styles.opcionDesc}>Paga directamente al recoger</Text>
                </View>
              </View>
              <View style={[styles.radioCircle, metodoPago === 'Efectivo' && styles.radioSelected]}>
                {metodoPago === 'Efectivo' && <View style={styles.radioInner} />}
              </View>
            </TouchableOpacity>

            <TouchableOpacity
              accessibilityRole="radio"
              accessibilityLabel="Pago con tarjeta"
              accessibilityState={{ checked: metodoPago === 'Tarjeta' }}
              activeOpacity={0.8}
              style={[styles.opcionPago, metodoPago === 'Tarjeta' && styles.opcionSeleccionada]}
              onPress={() => setMetodoPago('Tarjeta')}
            >
              <View style={styles.opcionLeft}>
                <View style={[styles.iconPagoBox, metodoPago === 'Tarjeta' && styles.iconPagoActivo]}>
                  <Ionicons
                    name="card-outline"
                    size={22}
                    color={metodoPago === 'Tarjeta' ? '#FFF' : PALETA.primario}
                  />
                </View>
                <View>
                  <Text style={styles.opcionTexto}>Tarjeta</Text>
                  <Text style={styles.opcionDesc}>Terminal bancaria en mostrador</Text>
                </View>
              </View>
              <View style={[styles.radioCircle, metodoPago === 'Tarjeta' && styles.radioSelected]}>
                {metodoPago === 'Tarjeta' && <View style={styles.radioInner} />}
              </View>
            </TouchableOpacity>

            <View style={styles.modalBotones}>
              <TouchableOpacity
                accessibilityRole="button"
                accessibilityLabel="Volver"
                style={styles.btnCancelar}
                onPress={() => setModalVisible(false)}
                disabled={enviando}
              >
                <Text style={styles.txtCancelar}>Volver</Text>
              </TouchableOpacity>

              <TouchableOpacity
                accessibilityRole="button"
                accessibilityLabel="Enviar orden"
                style={styles.btnAceptar}
                onPress={procesarPedido}
                disabled={enviando}
              >
                {enviando ? (
                  <ActivityIndicator color="#fff" />
                ) : (
                  <>
                    <Ionicons name="checkmark-circle-outline" size={20} color="#FFF" />
                    <Text style={styles.txtAceptar}>Enviar Orden</Text>
                  </>
                )}
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: {
    flex: 1,
    paddingHorizontal: 18,
    paddingTop: 10,
    paddingBottom: 14,
    backgroundColor: PALETA.fondo,
  },
  headerContainer: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 12,
  },
  saludo: {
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
  credencialBar: {
    backgroundColor: PALETA.tarjeta,
    borderRadius: 14,
    paddingVertical: 10,
    paddingHorizontal: 14,
    marginBottom: 12,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    borderWidth: 1,
    borderColor: PALETA.borde,
  },
  credencialInfo: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    flex: 1,
  },
  credencialNombre: {
    fontSize: 14,
    fontWeight: '700',
    color: PALETA.texto,
  },
  credencialMat: {
    fontSize: 12,
    color: PALETA.textoSecundario,
    fontWeight: '600',
  },
  btnCambiar: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: '#EFF6FF',
    paddingVertical: 6,
    paddingHorizontal: 10,
    borderRadius: 8,
  },
  txtCambiar: {
    fontSize: 12,
    fontWeight: '700',
    color: PALETA.primario,
  },
  bannerPedido: {
    backgroundColor: PALETA.primario,
    paddingVertical: 12,
    paddingHorizontal: 16,
    borderRadius: 14,
    marginBottom: 12,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  bannerListo: {
    backgroundColor: PALETA.exito,
  },
  bannerLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  bannerTxt: {
    color: '#fff',
    fontWeight: '700',
    fontSize: 14,
  },
  errorBox: {
    backgroundColor: '#FEF2F2',
    borderWidth: 1,
    borderColor: '#FECACA',
    padding: 12,
    borderRadius: 12,
    marginBottom: 12,
  },
  errorTxt: {
    color: PALETA.peligro,
    textAlign: 'center',
    fontSize: 13,
    fontWeight: '500',
  },
  btnRetry: {
    marginTop: 8,
    backgroundColor: PALETA.peligro,
    paddingVertical: 8,
    paddingHorizontal: 12,
    borderRadius: 8,
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
    gap: 6,
  },
  txtRetry: {
    color: 'white',
    fontWeight: '700',
    fontSize: 12,
  },
  segmentedContainer: {
    flexDirection: 'row',
    backgroundColor: '#E2E8F0',
    borderRadius: 14,
    padding: 4,
    marginBottom: 14,
    position: 'relative',
  },
  slidingPill: {
    position: 'absolute',
    top: 4,
    left: 4,
    bottom: 4,
    backgroundColor: PALETA.tarjeta,
    borderRadius: 10,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.08,
    shadowRadius: 3,
    elevation: 2,
  },
  segmentBtn: {
    flex: 1,
    flexDirection: 'row',
    paddingVertical: 10,
    borderRadius: 10,
    justifyContent: 'center',
    alignItems: 'center',
    gap: 6,
    zIndex: 1,
  },
  txtSegActivo: {
    color: PALETA.primario,
    fontWeight: '700',
    fontSize: 15,
  },
  txtSegInactivo: {
    color: PALETA.textoSecundario,
    fontWeight: '600',
    fontSize: 15,
  },
  card: {
    backgroundColor: PALETA.tarjeta,
    padding: 14,
    borderRadius: 16,
    marginBottom: 10,
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 1,
    borderColor: PALETA.borde,
    shadowColor: '#0F172A',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.04,
    shadowRadius: 4,
    elevation: 2,
  },
  cardSeleccionada: {
    borderColor: PALETA.primarioClaro,
    backgroundColor: '#F8FAFC',
  },
  cardIconBox: {
    width: 44,
    height: 44,
    borderRadius: 12,
    backgroundColor: '#EFF6FF',
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 12,
  },
  nom: {
    fontSize: 16,
    fontWeight: '700',
    color: PALETA.texto,
  },
  precio: {
    color: PALETA.primarioClaro,
    fontWeight: '700',
    fontSize: 14,
    marginTop: 3,
  },
  btnAdd: {
    backgroundColor: PALETA.primario,
    paddingVertical: 9,
    paddingHorizontal: 14,
    borderRadius: 10,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  txtBtnAdd: {
    color: '#fff',
    fontWeight: '700',
    fontSize: 13,
  },
  counterBox: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#F1F5F9',
    borderRadius: 10,
    padding: 3,
    gap: 8,
  },
  counterBtn: {
    width: 28,
    height: 28,
    borderRadius: 8,
    backgroundColor: '#FFF',
    justifyContent: 'center',
    alignItems: 'center',
    borderWidth: 1,
    borderColor: PALETA.borde,
  },
  counterBtnPlus: {
    backgroundColor: PALETA.primario,
    borderColor: PALETA.primario,
  },
  counterTxt: {
    fontSize: 15,
    fontWeight: '800',
    color: PALETA.primario,
    minWidth: 16,
    textAlign: 'center',
  },
  btnOrder: {
    backgroundColor: PALETA.exito,
    paddingVertical: 15,
    paddingHorizontal: 18,
    borderRadius: 16,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: 6,
    shadowColor: PALETA.exito,
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.25,
    shadowRadius: 8,
    elevation: 5,
  },
  btnOrderDisabled: {
    backgroundColor: '#94A3B8',
    shadowOpacity: 0,
    elevation: 0,
  },
  orderBadge: {
    backgroundColor: 'rgba(0,0,0,0.18)',
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 8,
  },
  orderBadgeTxt: {
    color: '#FFF',
    fontWeight: '800',
    fontSize: 14,
  },
  txtOrder: {
    color: '#fff',
    fontWeight: '800',
    fontSize: 16,
  },
  txtOrderPrecio: {
    color: '#fff',
    fontWeight: '800',
    fontSize: 16,
  },
  emptyBox: {
    alignItems: 'center',
    marginTop: 40,
    gap: 10,
  },
  empty: {
    textAlign: 'center',
    color: PALETA.textoSecundario,
    fontSize: 14,
  },
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(15, 23, 42, 0.55)',
    justifyContent: 'flex-end',
  },
  modalContent: {
    backgroundColor: '#fff',
    width: '100%',
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    padding: 24,
    paddingBottom: 32,
  },
  modalHandle: {
    width: 40,
    height: 4,
    backgroundColor: '#CBD5E1',
    borderRadius: 2,
    alignSelf: 'center',
    marginBottom: 16,
  },
  modalTitulo: {
    fontSize: 20,
    fontWeight: '800',
    color: PALETA.primario,
    textAlign: 'center',
    marginBottom: 4,
  },
  modalSubtitulo: {
    fontSize: 14,
    textAlign: 'center',
    color: PALETA.textoSecundario,
    marginBottom: 20,
  },
  opcionPago: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    padding: 14,
    borderRadius: 14,
    borderWidth: 1.5,
    borderColor: PALETA.borde,
    marginBottom: 12,
  },
  opcionSeleccionada: {
    borderColor: PALETA.primario,
    backgroundColor: '#F8FAFC',
  },
  opcionLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  iconPagoBox: {
    width: 42,
    height: 42,
    borderRadius: 12,
    backgroundColor: '#EFF6FF',
    justifyContent: 'center',
    alignItems: 'center',
  },
  iconPagoActivo: {
    backgroundColor: PALETA.primario,
  },
  opcionTexto: {
    fontSize: 16,
    fontWeight: '700',
    color: PALETA.texto,
  },
  opcionDesc: {
    fontSize: 12,
    color: PALETA.textoSecundario,
    marginTop: 2,
  },
  radioCircle: {
    width: 22,
    height: 22,
    borderRadius: 11,
    borderWidth: 2,
    borderColor: '#CBD5E1',
    justifyContent: 'center',
    alignItems: 'center',
  },
  radioSelected: {
    borderColor: PALETA.primario,
  },
  radioInner: {
    width: 11,
    height: 11,
    borderRadius: 6,
    backgroundColor: PALETA.primario,
  },
  modalBotones: {
    flexDirection: 'row',
    marginTop: 14,
    gap: 12,
  },
  btnCancelar: {
    flex: 1,
    padding: 15,
    borderRadius: 14,
    backgroundColor: '#F1F5F9',
    alignItems: 'center',
  },
  txtCancelar: {
    color: PALETA.textoSecundario,
    fontWeight: '700',
    fontSize: 15,
  },
  btnAceptar: {
    flex: 1.4,
    padding: 15,
    borderRadius: 14,
    backgroundColor: PALETA.exito,
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
    gap: 6,
  },
  txtAceptar: {
    color: '#fff',
    fontWeight: '800',
    fontSize: 15,
  },
  skeletonIcon: {
    width: 44,
    height: 44,
    borderRadius: 12,
    backgroundColor: '#E2E8F0',
    marginRight: 12,
  },
  skeletonTitle: {
    height: 15,
    width: '72%',
    borderRadius: 6,
    backgroundColor: '#E2E8F0',
  },
  skeletonPrice: {
    height: 12,
    width: '40%',
    borderRadius: 6,
    backgroundColor: '#EEF2F6',
  },
  skeletonBtn: {
    width: 78,
    height: 34,
    borderRadius: 10,
    backgroundColor: '#E2E8F0',
  },
});