import AsyncStorage from '@react-native-async-storage/async-storage';
import * as Haptics from 'expo-haptics';
import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import { Alert, Platform, Vibration } from 'react-native';

import { useStudentAuth } from '@/context/student-auth';
import { EstadoPedido, Pedido, useOrderStatus } from '@/hooks/use-order-status';

const CLAVE_PEDIDO_ACTIVO = 'pedido_activo_id';
const clavePedido = (matricula: string) => `${CLAVE_PEDIDO_ACTIVO}:${matricula}`;

interface ActiveOrderContextValue {
  /** Último estado conocido del pedido que se está siguiendo (null si no hay) */
  pedido: Pedido | null;
  idPedido: number | null;
  /** true = WebSocket abierto ("en vivo"); false = respaldo por polling */
  conectado: boolean;
  /** false mientras se lee el pedido guardado en el teléfono */
  listo: boolean;
  iniciarSeguimiento: (id: number) => Promise<void>;
  terminarSeguimiento: () => Promise<void>;
}

const ActiveOrderContext = createContext<ActiveOrderContextValue | null>(null);

/** Vibración / háptico + aviso al cambiar de estado (no se dispara en la primera carga) */
function avisarCambio(nuevo: EstadoPedido, idPedido: number) {
  if (nuevo === 'Listo') {
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
    if (Platform.OS === 'android') Vibration.vibrate([0, 400, 200, 400]);
    Alert.alert(
      '🎉 ¡Tu pedido está listo!',
      `Pasa a la barra a recoger tu orden #${idPedido}.`,
    );
  } else if (nuevo === 'Preparando') {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium).catch(() => {});
  }
}

export function ActiveOrderProvider({ children }: { children: React.ReactNode }) {
  const { estudiante, cargando: cargandoSesion } = useStudentAuth();
  const matricula = estudiante?.matricula ?? null;

  // Pedido activo por matrícula: al cambiar de alumno no se hereda el pedido del anterior
  const [idsPorMatricula, setIdsPorMatricula] = useState<Record<string, number>>({});
  const [listo, setListo] = useState(false);
  const idPedido = matricula ? idsPorMatricula[matricula] ?? null : null;

  // Recupera el pedido en curso del alumno actual al abrir la app o cambiar de sesión
  useEffect(() => {
    if (cargandoSesion) return;
    if (!matricula) {
      setListo(true);
      return;
    }

    let activo = true;
    setListo(false);
    AsyncStorage.getItem(clavePedido(matricula))
      .then((guardado) => {
        if (!activo) return;
        const id = guardado ? Number(guardado) : NaN;
        if (Number.isInteger(id) && id > 0) {
          setIdsPorMatricula((previo) => ({ ...previo, [matricula]: id }));
        }
      })
      .catch(() => {})
      .finally(() => {
        if (activo) setListo(true);
      });

    return () => {
      activo = false;
    };
  }, [matricula, cargandoSesion]);

  const { pedido, conectado, noExiste } = useOrderStatus(idPedido);

  const iniciarSeguimiento = useCallback(
    async (id: number) => {
      if (!matricula) return;
      setIdsPorMatricula((previo) => ({ ...previo, [matricula]: id }));
      await AsyncStorage.setItem(clavePedido(matricula), String(id)).catch(() => {});
    },
    [matricula],
  );

  const terminarSeguimiento = useCallback(async () => {
    if (!matricula) return;
    setIdsPorMatricula((previo) => {
      const copia = { ...previo };
      delete copia[matricula];
      return copia;
    });
    await AsyncStorage.removeItem(clavePedido(matricula)).catch(() => {});
  }, [matricula]);

  // Pedido guardado que ya no existe en el servidor (p. ej. se reinició la BD)
  useEffect(() => {
    if (noExiste) terminarSeguimiento();
  }, [noExiste, terminarSeguimiento]);

  // Detecta transiciones reales de estado
  const ultimoEstado = useRef<{ id: number; estado: EstadoPedido } | null>(null);
  useEffect(() => {
    if (!pedido) {
      ultimoEstado.current = null;
      return;
    }
    const previo = ultimoEstado.current;
    ultimoEstado.current = { id: pedido.id_pedido, estado: pedido.estado };
    if (previo && previo.id === pedido.id_pedido && previo.estado !== pedido.estado) {
      avisarCambio(pedido.estado, pedido.id_pedido);
    }
  }, [pedido]);

  const value = useMemo(
    () => ({ pedido, idPedido, conectado, listo, iniciarSeguimiento, terminarSeguimiento }),
    [pedido, idPedido, conectado, listo, iniciarSeguimiento, terminarSeguimiento],
  );

  return <ActiveOrderContext.Provider value={value}>{children}</ActiveOrderContext.Provider>;
}

export function useActiveOrder() {
  const ctx = useContext(ActiveOrderContext);
  if (!ctx) throw new Error('useActiveOrder debe usarse dentro de <ActiveOrderProvider>');
  return ctx;
}
