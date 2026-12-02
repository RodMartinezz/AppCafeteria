import { Ionicons } from '@expo/vector-icons';
import * as Haptics from 'expo-haptics';
import React, { useState } from 'react';
import {
  Animated,
  Image,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  StatusBar,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { useStudentAuth } from '@/context/student-auth';

const USE_NATIVE = Platform.OS !== 'web';

const PALETA = {
  primario: '#0F294A',
  acento: '#F59E0B',
  exito: '#10B981',
  texto: '#1E293B',
  textoSecundario: '#64748B',
  borde: '#E2E8F0',
  peligro: '#EF4444',
};

export function LoginScreen() {
  const { iniciarSesion } = useStudentAuth();
  const [nombre, setNombre] = useState('');
  const [matricula, setMatricula] = useState('');
  const [errorAcceso, setErrorAcceso] = useState<string | null>(null);

  const [shakeAnim] = useState(() => new Animated.Value(0));
  const [fadeOutAnim] = useState(() => new Animated.Value(1));
  const [slideUpAnim] = useState(() => new Animated.Value(0));

  const manejarCambioMatricula = (texto: string) => {
    const soloNumeros = texto.replace(/[^0-9]/g, '').slice(0, 6);
    setMatricula(soloNumeros);
    if (errorAcceso) setErrorAcceso(null);
  };

  const sacudirFormulario = () => {
    if (Platform.OS !== 'web') {
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error);
    }
    Animated.sequence([
      Animated.timing(shakeAnim, { toValue: -10, duration: 55, useNativeDriver: USE_NATIVE }),
      Animated.timing(shakeAnim, { toValue: 10, duration: 55, useNativeDriver: USE_NATIVE }),
      Animated.timing(shakeAnim, { toValue: -8, duration: 55, useNativeDriver: USE_NATIVE }),
      Animated.timing(shakeAnim, { toValue: 8, duration: 55, useNativeDriver: USE_NATIVE }),
      Animated.timing(shakeAnim, { toValue: 0, duration: 55, useNativeDriver: USE_NATIVE }),
    ]).start();
  };

  const manejarIngreso = () => {
    if (nombre.trim().length < 3) {
      setErrorAcceso('Ingresa tu nombre completo (mínimo 3 letras).');
      sacudirFormulario();
      return;
    }
    if (!/^\d{6}$/.test(matricula)) {
      setErrorAcceso('La matrícula debe contener exactamente 6 números.');
      sacudirFormulario();
      return;
    }

    if (Platform.OS !== 'web') {
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    }

    Animated.parallel([
      Animated.timing(fadeOutAnim, {
        toValue: 0,
        duration: 260,
        useNativeDriver: USE_NATIVE,
      }),
      Animated.timing(slideUpAnim, {
        toValue: -30,
        duration: 260,
        useNativeDriver: USE_NATIVE,
      }),
    ]).start(() => {
      iniciarSesion(nombre, matricula);
    });
  };

  const matriculaValida = /^\d{6}$/.test(matricula);
  const formularioListo = nombre.trim().length >= 3 && matriculaValida;

  return (
    <SafeAreaView style={styles.loginSafe}>
      <StatusBar barStyle="light-content" />
      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        style={{ flex: 1 }}
      >
        <ScrollView
          contentContainerStyle={styles.loginScroll}
          keyboardShouldPersistTaps="handled"
        >
          <Animated.View
            style={[
              styles.loginContainer,
              {
                opacity: fadeOutAnim,
                transform: [{ translateY: slideUpAnim }, { translateX: shakeAnim }],
              },
            ]}
          >
            <View style={styles.escudoOuter}>
              <Image
                source={require('../assets/images/logo-marista.png')}
                style={styles.logoMaristaImg}
                resizeMode="contain"
              />
            </View>

            <Text style={styles.uniNombre}>UNIVERSIDAD MARISTA</Text>
            <Text style={styles.uniCiudad}>DE GUADALAJARA</Text>
            <View style={styles.goldLine} />
            <Text style={styles.appTitle}>Cafetería Campus</Text>
            <Text style={styles.appSubtitle}>
              Identifícate con tu credencial estudiantil para acceder al menú y seguir tus órdenes
            </Text>

            <View style={styles.loginCard}>
              <Text style={styles.labelCampo}>Nombre Completo</Text>
              <View style={styles.loginInputBox}>
                <Ionicons name="person" size={20} color={PALETA.primario} />
                <TextInput
                  style={styles.loginInput}
                  placeholder="Ej. Rodrigo Martínez"
                  placeholderTextColor="#94A3B8"
                  value={nombre}
                  onChangeText={(t) => {
                    setNombre(t);
                    if (errorAcceso) setErrorAcceso(null);
                  }}
                  autoCapitalize="words"
                  accessibilityLabel="Nombre completo"
                />
                {nombre.trim().length >= 3 && (
                  <Ionicons name="checkmark-circle" size={20} color={PALETA.exito} />
                )}
              </View>

              <View style={styles.labelRow}>
                <Text style={styles.labelCampo}>Matrícula (6 dígitos)</Text>
                <Text
                  style={[
                    styles.contadorDigitos,
                    matriculaValida && { color: PALETA.exito, fontWeight: '800' },
                  ]}
                >
                  {matricula.length}/6 dígitos
                </Text>
              </View>
              <View
                style={[
                  styles.loginInputBox,
                  matriculaValida && styles.loginInputBoxValid,
                ]}
              >
                <Ionicons name="id-card" size={20} color={PALETA.primario} />
                <TextInput
                  style={[styles.loginInput, styles.matriculaInput]}
                  placeholder="000000"
                  placeholderTextColor="#94A3B8"
                  keyboardType="number-pad"
                  maxLength={6}
                  value={matricula}
                  onChangeText={manejarCambioMatricula}
                  accessibilityLabel="Matrícula"
                />
                {matriculaValida && (
                  <Ionicons name="checkmark-circle" size={20} color={PALETA.exito} />
                )}
              </View>

              {errorAcceso && (
                <View style={styles.alertaAcceso}>
                  <Ionicons name="alert-circle" size={16} color={PALETA.peligro} />
                  <Text style={styles.alertaAccesoTxt}>{errorAcceso}</Text>
                </View>
              )}

              <TouchableOpacity
                activeOpacity={0.85}
                accessibilityRole="button"
                accessibilityLabel="Ingresar a Cafetería"
                onPress={manejarIngreso}
                style={[
                  styles.btnIngresar,
                  !formularioListo && styles.btnIngresarIncompleto,
                ]}
              >
                <Text style={styles.txtBtnIngresar}>Ingresar a Cafetería</Text>
                <Ionicons name="arrow-forward-circle" size={22} color="#111827" />
              </TouchableOpacity>
            </View>
          </Animated.View>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  loginSafe: {
    flex: 1,
    backgroundColor: PALETA.primario,
  },
  loginScroll: {
    flexGrow: 1,
    justifyContent: 'center',
    alignItems: 'center',
    padding: 24,
  },
  loginContainer: {
    width: '100%',
    maxWidth: 460,
    alignItems: 'center',
  },
  escudoOuter: {
    width: 112,
    height: 112,
    borderRadius: 56,
    backgroundColor: '#FFFFFF',
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 16,
    borderWidth: 3,
    borderColor: PALETA.acento,
    padding: 12,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.25,
    shadowRadius: 10,
    elevation: 6,
  },
  logoMaristaImg: {
    width: '100%',
    height: '100%',
  },
  uniNombre: {
    color: '#FFFFFF',
    fontSize: 18,
    fontWeight: '900',
    letterSpacing: 1.5,
    textAlign: 'center',
  },
  uniCiudad: {
    color: PALETA.acento,
    fontSize: 12,
    fontWeight: '800',
    letterSpacing: 2.5,
    marginTop: 2,
  },
  goldLine: {
    width: 50,
    height: 3,
    backgroundColor: PALETA.acento,
    borderRadius: 2,
    marginVertical: 14,
  },
  appTitle: {
    color: '#FFFFFF',
    fontSize: 28,
    fontWeight: '800',
    letterSpacing: -0.5,
  },
  appSubtitle: {
    color: '#CBD5E1',
    fontSize: 14,
    textAlign: 'center',
    marginTop: 6,
    marginBottom: 24,
    paddingHorizontal: 10,
  },
  loginCard: {
    backgroundColor: '#FFFFFF',
    width: '100%',
    borderRadius: 22,
    padding: 20,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 10 },
    shadowOpacity: 0.25,
    shadowRadius: 16,
    elevation: 8,
  },
  labelRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  labelCampo: {
    fontSize: 13,
    fontWeight: '700',
    color: PALETA.primario,
    marginBottom: 6,
  },
  contadorDigitos: {
    fontSize: 12,
    color: PALETA.textoSecundario,
    marginBottom: 6,
  },
  loginInputBox: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#F8FAFC',
    borderWidth: 1.5,
    borderColor: PALETA.borde,
    borderRadius: 12,
    paddingHorizontal: 12,
    height: 50,
    marginBottom: 14,
    gap: 10,
  },
  loginInputBoxValid: {
    borderColor: PALETA.exito,
    backgroundColor: '#F0FDF4',
  },
  loginInput: {
    flex: 1,
    fontSize: 16,
    color: PALETA.texto,
    fontWeight: '600',
  },
  matriculaInput: {
    letterSpacing: 3,
    fontWeight: '800',
  },
  alertaAcceso: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#FEF2F2',
    padding: 10,
    borderRadius: 10,
    marginBottom: 12,
    gap: 6,
  },
  alertaAccesoTxt: {
    color: PALETA.peligro,
    fontSize: 13,
    fontWeight: '600',
    flex: 1,
  },
  btnIngresar: {
    backgroundColor: PALETA.acento,
    paddingVertical: 15,
    borderRadius: 14,
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
    gap: 8,
    marginTop: 4,
    shadowColor: PALETA.acento,
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.3,
    shadowRadius: 8,
    elevation: 4,
  },
  btnIngresarIncompleto: {
    backgroundColor: '#E2E8F0',
    shadowOpacity: 0,
    elevation: 0,
  },
  txtBtnIngresar: {
    color: '#111827',
    fontWeight: '800',
    fontSize: 16,
  },
});