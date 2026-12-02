import AsyncStorage from '@react-native-async-storage/async-storage';
import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from 'react';

const CLAVE_SESION = 'estudiante_sesion';

interface Estudiante {
  nombre: string;
  matricula: string;
}

interface StudentAuthContextType {
  estudiante: Estudiante | null;
  /** true mientras se intenta recuperar la sesión guardada en el teléfono */
  cargando: boolean;
  iniciarSesion: (nombre: string, matricula: string) => Promise<void>;
  cerrarSesion: () => Promise<void>;
}

const StudentAuthContext = createContext<StudentAuthContextType>({
  estudiante: null,
  cargando: false,
  iniciarSesion: async () => {},
  cerrarSesion: async () => {},
});

export function StudentAuthProvider({ children }: { children: React.ReactNode }) {
  const [estudiante, setEstudiante] = useState<Estudiante | null>(null);
  const [cargando, setCargando] = useState(true);

  // Recupera la sesión al abrir la app (el alumno no tiene que volver a escribir sus datos)
  useEffect(() => {
    let activo = true;
    AsyncStorage.getItem(CLAVE_SESION)
      .then((guardado) => {
        if (!activo || !guardado) return;
        const datos = JSON.parse(guardado) as Partial<Estudiante>;
        if (typeof datos.nombre === 'string' && typeof datos.matricula === 'string') {
          setEstudiante({ nombre: datos.nombre, matricula: datos.matricula });
        }
      })
      .catch(() => {})
      .finally(() => {
        if (activo) setCargando(false);
      });

    return () => {
      activo = false;
    };
  }, []);

  const iniciarSesion = useCallback(async (nombre: string, matricula: string) => {
    const nuevo = { nombre: nombre.trim(), matricula: matricula.trim() };
    setEstudiante(nuevo);
    try {
      await AsyncStorage.setItem(CLAVE_SESION, JSON.stringify(nuevo));
    } catch {
      // Si falla el guardado, la sesión sigue activa en memoria
    }
  }, []);

  const cerrarSesion = useCallback(async () => {
    setEstudiante(null);
    try {
      await AsyncStorage.removeItem(CLAVE_SESION);
    } catch {
      // No había sesión guardada
    }
  }, []);

  const value = useMemo(
    () => ({ estudiante, cargando, iniciarSesion, cerrarSesion }),
    [estudiante, cargando, iniciarSesion, cerrarSesion],
  );

  return <StudentAuthContext.Provider value={value}>{children}</StudentAuthContext.Provider>;
}

export const useStudentAuth = () => useContext(StudentAuthContext);
