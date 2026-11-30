import React, { createContext, useContext, useState } from 'react';

interface Estudiante {
  nombre: string;
  matricula: string;
}

interface StudentAuthContextType {
  estudiante: Estudiante | null;
  iniciarSesion: (nombre: string, matricula: string) => void;
  cerrarSesion: () => void;
}

const StudentAuthContext = createContext<StudentAuthContextType>({
  estudiante: null,
  iniciarSesion: () => {},
  cerrarSesion: () => {},
});

export function StudentAuthProvider({ children }: { children: React.ReactNode }) {
  const [estudiante, setEstudiante] = useState<Estudiante | null>(null);

  const iniciarSesion = (nombre: string, matricula: string) => {
    setEstudiante({ nombre: nombre.trim(), matricula: matricula.trim() });
  };

  const cerrarSesion = () => {
    setEstudiante(null);
  };

  return (
    <StudentAuthContext.Provider value={{ estudiante, iniciarSesion, cerrarSesion }}>
      {children}
    </StudentAuthContext.Provider>
  );
}

export const useStudentAuth = () => useContext(StudentAuthContext);