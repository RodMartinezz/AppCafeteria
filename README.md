# ☕ Cafetería UMG - Sistema de Gestión de Pedidos
> **Digitalizing the university snack bar experience with a Full-Stack approach.**

![React Native](https://img.shields.io/badge/React_Native-20232A?style=for-the-badge&logo=react&logoColor=61DAFB)
![FastAPI](https://img.shields.io/badge/FastAPI-005571?style=for-the-badge&logo=fastapi)
![MySQL](https://img.shields.io/badge/MySQL-00000f?style=for-the-badge&logo=mysql&logoColor=white)
![Expo](https://img.shields.io/badge/Expo-000020?style=for-the-badge&logo=expo&logoColor=white)

---

## 🇪🇸 Resumen del Proyecto (Spanish)
Este sistema permite a los estudiantes de la **Universidad Marista de Guadalajara** realizar pedidos desde su dispositivo móvil. La aplicación requiere identificación estudiantil (nombre y matrícula numérica de 6 dígitos), separa automáticamente el menú en **Comidas** y **Bebidas**, y gestiona las órdenes en tiempo real mediante una base de datos centralizada en MySQL y WebSockets. Además, cada alumno conserva su sesión en el dispositivo y puede consultar sus pedidos anteriores desde la pestaña **Historial**.

### 🛠️ Arquitectura Técnica
- **Base de Datos:** MySQL (XAMPP) para persistencia de datos con pool de conexiones. Incluye la tabla `Estudiantes` y el historial de pedidos por matrícula.
- **Backend:** API REST y WebSockets construidos con FastAPI (Python).
- **Frontend:** Aplicación móvil desarrollada en React Native con Expo Go (SDK 58).
- **Historial:** endpoint `GET /estudiante/{matricula}/pedidos` y pestaña **Historial** en la app.

---

## 🇺🇸 Project Overview (English)
A Full-Stack ordering system designed for university students. It features a gated institutional login screen (6-digit student ID validation), a modern UMG-branded mobile UI with smooth animations, and real-time order tracking connected directly to the kitchen display system (KDS). The app also keeps the student session on the device and includes a **History** tab to review previous orders.

### 🌟 Key Features
- **Student Authentication Gate:** Mandatory login with name and 6-digit numeric student ID before accessing the menu or order tracker. The session persists on the device until logout.
- **Order History:** A dedicated tab shows past orders with items, totals, payment method, and status.
- **Per-student Active Order:** The order being tracked is stored per student ID, so another student on the same device cannot see it.
- **Real-time synchronization** via WebSockets between the mobile app, MySQL database, and kitchen KDS.
- **Modern Institutional UI:** UMG visual identity (`#0F294A` & `#F59E0B`), skeleton loaders, animated category tabs, and haptic feedback.
- **Mouse-Friendly Kitchen KDS (`/admin`):** Real-time order tickets, payment method badges (`Efectivo` / `Tarjeta`), sound alerts, and 1-click complete/delete actions.

---

## 🚀 Guía de Ejecución / Execution Guide

### 0. Base de Datos (XAMPP)
1. Abrir XAMPP y encender **Apache** y **MySQL**.
2. Crear la base `cafeteria_umg` e importar `backend_api/bd.sql` desde phpMyAdmin, o ejecutar:

    ```powershell
    & "C:\xampp\mysql\bin\mysql.exe" -u root -e "CREATE DATABASE IF NOT EXISTS cafeteria_umg"
    & "C:\xampp\mysql\bin\mysql.exe" -u root cafeteria_umg < backend_api\bd.sql
    ```

3. Opcional: si quieres recuperar el estado de la entrega (productos, pedidos y alumnos de prueba), importa `base_datos/cafeteria_umg.sql` en lugar del paso anterior. Ese respaldo ya incluye la creación de la base.

### 1. Backend Setup (Terminal 1)
    # Navegar a la carpeta / Navigate to folder
    cd backend_api

    # Crear y activar entorno virtual / Create and activate venv
    python -m venv .venv
    .\.venv\Scripts\activate

    # Instalar dependencias (incluye 'websockets' para el tiempo real)
    pip install -r requirements.txt

    # Iniciar servidor / Start Server
    python -m uvicorn main:app --reload --host 0.0.0.0 --port 8000

Panel de cocina (KDS): abre `http://<IP-de-tu-PC>:8000/admin` en el navegador de la cocina.

Documentación interactiva de la API: `http://localhost:8000/docs`.

### 2. Frontend Setup (Terminal 2)
    # Navegar a la carpeta / Navigate to folder
    cd app_estudiantes

    # Instalar dependencias / Install dependencies
    npm install

    # Iniciar Expo / Start Expo
    npx expo start -c

### ⚠️ Troubleshooting / Solución de Problemas

| Error | Cause / Causa | Solution / Solución |
| :--- | :--- | :--- |
| **Network Request Failed** | IP mismatch (IP cambió) | Update `API_URL` in `constants/api.ts` with your current IPv4. |
| **AbortError** | Server Offline (Servidor apagado) | Ensure the Python terminal shows "Application startup complete". |
| **No module named uvicorn** | Venv issues (Entorno virtual) | Run `pip install -r requirements.txt`. |
| **"No supported WebSocket library detected"** | Falta `websockets` | `pip install "uvicorn[standard]"` (la app sigue funcionando por polling, pero sin avisos instantáneos). |
| **La app no encuentra el servidor** | IP distinta | La app detecta la IP de tu PC sola; si usas `--tunnel`, crea `app_estudiantes/.env` con `EXPO_PUBLIC_API_URL=http://TU_IP:8000`. |
| **Connection Refused** | Firewall blocking (Bloqueo) | Disable Windows Firewall or add an inbound rule for port 8000. |
| **Project is incompatible with Expo Go** | SDK mismatch | Run `npx expo install --fix` inside `app_estudiantes` and verify that Expo Go supports SDK 58. |

---

## 🔔 Seguimiento del pedido en tiempo real

Estados en la BD → lo que ve el alumno:

| BD (`Pedidos.estado`) | App del alumno |
| :--- | :--- |
| `En Cola` | Orden recibida en cocina |
| `Preparando` | Preparando tus alimentos |
| `Listo` | ¡Listo para recoger! |
| `Entregado` | Pedido entregado |

- La cocina cambia el estado con `PUT /pedido/{id}/estado` o elimina órdenes canceladas con `DELETE /pedido/{id}`.
- El servidor avisa por **WebSocket** (`/ws/pedido/{id}` para el alumno, `/ws/cocina` para el KDS).
- Si el WebSocket falla, la app consulta `GET /pedido/{id}` cada 4 s (respaldo por polling).
- Pruebas del backend: abre `http://localhost:8000/docs` para probar los endpoints. El archivo `test_tiempo_real.py` está pendiente de actualización.

---

## 📚 Historial de pedidos

La app incluye una pestaña **Historial** para consultar los pedidos anteriores del alumno:

- La sesión se guarda en `AsyncStorage` (`estudiante_sesion`); el botón **Salir** la borra.
- El historial se consulta con `GET /estudiante/{matricula}/pedidos?limite=20` (máximo 100).
- Cada pedido nuevo se enlaza con el alumno en la tabla `Estudiantes` mediante `id_estudiante`.
- El pedido activo se guarda por matrícula (`pedido_activo_id:<matricula>`), no de forma global.
- La cocina sigue actualizando estados con `PUT /pedido/{id}/estado` y eliminando órdenes con `DELETE /pedido/{id}`.

---

## 📊 Database Schema (SQL)
El sistema utiliza una estructura relacional de cuatro tablas principales:

- **Productos:** Catálogo de alimentos y bebidas.
- **Estudiantes:** Identidad del alumno por matrícula (`id_estudiante`, `matricula` única, `nombre`, `creado_en`).
- **Pedidos:** Cabecera de la orden con nombre, matrícula, `id_estudiante`, método de pago, estado, fecha y total.
- **Detalle_Pedidos:** Desglose de productos por orden.

El índice `idx_pedidos_matricula (matricula, fecha_hora)` acelera la consulta del historial.

---

## 📝 UPDATES

- Base de datos actualizada con los precios reales de la cafetería y pool de conexiones en MySQL.
- Control de estados en tiempo real vía WebSockets y soporte para múltiples pedidos simultáneos.
- Expo migrado a SDK 58 con nueva identidad visual institucional (Universidad Marista de Guadalajara), animaciones nativas, *skeleton loaders* y vibración háptica.
- Pantalla de acceso obligatorio con validación de matrícula numérica de 6 dígitos antes de acceder al menú o al seguimiento.
- Panel KDS (`/admin`) renovado para operación 100% con mouse: método de pago visible, alertas sonoras, reloj en vivo y botones directos de finalizar/eliminar.
- Historial de pedidos por matrícula con endpoint dedicado y pestaña en la app.
- Sesión persistente y pedido activo aislado por alumno mediante `AsyncStorage`.
- Migración completa a Expo SDK 58 (Expo 58.1.0, React Native 0.88.1, React 19.3.0) y corrección de incompatibilidades.
- Mejoras de accesibilidad en botones de login, menú, pago, envío y cierre de sesión.

---

**Developed by:**
- Rodrigo Martínez Martínez — Ingeniería en Cibernética (8vo Semestre)
- Ulises Josell Gonzales Lopez — Ingeniería en Cibernética (8vo Semestre)
- Luis Fernando Salazar Torres — Ingeniería en Inteligencia Artificial (7mo Semestre)

**Institution:** Universidad Marista de Guadalajara (UMG)  

*IT'S NOT FINISHED YET*
