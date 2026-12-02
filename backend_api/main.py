import asyncio
from collections import defaultdict
from contextlib import contextmanager
from pathlib import Path
from typing import Dict, List, Optional, Set

import mysql.connector
from fastapi import FastAPI, HTTPException, Query, WebSocket, WebSocketDisconnect
from fastapi.concurrency import run_in_threadpool
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import FileResponse
from mysql.connector import pooling
from pydantic import BaseModel, Field

app = FastAPI(title="API Cafetería UMG")

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# Pool de conexiones a MySQL (XAMPP)
db_pool = pooling.MySQLConnectionPool(
    pool_name="umg_pool",
    pool_size=10,
    host="localhost",
    user="root",
    password="",
    database="cafeteria_umg",
)

ORDEN_ESTADOS = ["En Cola", "Preparando", "Listo", "Entregado"]


@contextmanager
def db(transaccion: bool = False):
    conn = db_pool.get_connection()
    cursor = conn.cursor(dictionary=True)
    try:
        yield conn, cursor
        if transaccion:
            conn.commit()
    except Exception:
        if transaccion:
            conn.rollback()
        raise
    finally:
        cursor.close()
        conn.close()


# --- MODELOS PYDANTIC ---
class ItemOrden(BaseModel):
    id_producto: int
    cantidad: int = Field(gt=0)
    notas: Optional[str] = ""


class NuevaOrden(BaseModel):
    nombre_estudiante: str = Field(min_length=2)
    matricula: str = Field(min_length=4)
    metodo_pago: str = "Efectivo"
    items: List[ItemOrden]


class CambioEstado(BaseModel):
    nuevo_estado: str


# --- GESTOR DE WEBSOCKETS ---
class ConnectionManager:
    def __init__(self):
        self.cocina: Set[WebSocket] = set()
        self.pedidos: Dict[int, Set[WebSocket]] = defaultdict(set)

    async def conectar_cocina(self, ws: WebSocket):
        await ws.accept()
        self.cocina.add(ws)

    def desconectar_cocina(self, ws: WebSocket):
        self.cocina.discard(ws)

    async def conectar_pedido(self, id_pedido: int, ws: WebSocket):
        await ws.accept()
        self.pedidos[id_pedido].add(ws)

    def desconectar_pedido(self, id_pedido: int, ws: WebSocket):
        self.pedidos[id_pedido].discard(ws)
        if not self.pedidos[id_pedido]:
            self.pedidos.pop(id_pedido, None)

    async def notificar_cocina(self):
        muertos = []
        for ws in list(self.cocina):
            try:
                await ws.send_json({"tipo": "actualizar"})
            except Exception:
                muertos.append(ws)
        for ws in muertos:
            self.desconectar_cocina(ws)

    async def notificar_pedido(self, id_pedido: int, payload: dict):
        muertos = []
        for ws in list(self.pedidos.get(id_pedido, [])):
            try:
                await ws.send_json(payload)
            except Exception:
                muertos.append(ws)
        for ws in muertos:
            self.desconectar_pedido(id_pedido, ws)


manager = ConnectionManager()


# --- HELPERS DE BASE DE DATOS ---
def transicion_valida(actual: str, nuevo: str) -> bool:
    if actual == nuevo:
        return True
    if actual == "Entregado":
        return False
    if nuevo == "Entregado":
        return True
    return abs(ORDEN_ESTADOS.index(actual) - ORDEN_ESTADOS.index(nuevo)) == 1


def _items_de_pedidos(cursor, ids: List[int]) -> Dict[int, List[dict]]:
    agrupado: Dict[int, List[dict]] = defaultdict(list)
    if not ids:
        return agrupado
    placeholders = ",".join(["%s"] * len(ids))
    cursor.execute(
        f"""
        SELECT dp.id_pedido, dp.cantidad, dp.notas, p.nombre, p.precio
        FROM Detalle_Pedidos dp
        JOIN Productos p ON dp.id_producto = p.id_producto
        WHERE dp.id_pedido IN ({placeholders})
        """,
        tuple(ids),
    )
    for row in cursor.fetchall():
        agrupado[row["id_pedido"]].append(row)
    return agrupado


def pedidos_activos_db() -> List[dict]:
    with db() as (_, cursor):
        cursor.execute(
            """
            SELECT id_pedido, nombre_estudiante, matricula, estado,
                   fecha_hora, total, metodo_pago
            FROM Pedidos
            WHERE estado != 'Entregado'
            ORDER BY fecha_hora ASC, id_pedido ASC
            """
        )
        pedidos = cursor.fetchall()
        items = _items_de_pedidos(cursor, [p["id_pedido"] for p in pedidos])
        for p in pedidos:
            p["items"] = items[p["id_pedido"]]
        return pedidos


def consultar_pedido_db(id_pedido: int) -> Optional[dict]:
    with db() as (_, cursor):
        cursor.execute(
            """
            SELECT id_pedido, nombre_estudiante, matricula, estado,
                   fecha_hora, total, metodo_pago
            FROM Pedidos
            WHERE id_pedido = %s
            """,
            (id_pedido,),
        )
        pedido = cursor.fetchone()
        if not pedido:
            return None

        items = _items_de_pedidos(cursor, [id_pedido])
        pedido["items"] = items[id_pedido]

        cursor.execute(
            """
            SELECT COUNT(*) AS antes
            FROM Pedidos
            WHERE estado IN ('En Cola', 'Preparando')
              AND id_pedido < %s
            """,
            (id_pedido,),
        )
        pedido["pedidos_antes"] = cursor.fetchone()["antes"]
        return pedido


async def propagar_cambios(id_pedido_afectado: Optional[int] = None):
    await manager.notificar_cocina()
    ids_suscritos = list(manager.pedidos.keys())
    if id_pedido_afectado and id_pedido_afectado not in ids_suscritos:
        ids_suscritos.append(id_pedido_afectado)

    for pid in ids_suscritos:
        datos = await run_in_threadpool(consultar_pedido_db, pid)
        if datos:
            datos["fecha_hora"] = str(datos["fecha_hora"])
            datos["total"] = float(datos["total"])
            for it in datos["items"]:
                it["precio"] = float(it["precio"])
            await manager.notificar_pedido(pid, {"tipo": "estado", "pedido": datos})


# --- ENDPOINTS HTTP ---
@app.get("/admin")
def servir_admin():
    ruta = Path(__file__).parent / "admin.html"
    return FileResponse(ruta)


@app.get("/menu")
def obtener_menu():
    def _query():
        with db() as (_, cursor):
            cursor.execute("SELECT id_producto, nombre, precio, categoria FROM Productos WHERE disponible = 1")
            return cursor.fetchall()

    try:
        return {"menu": _query()}
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Error leyendo menú: {e}")


@app.post("/ordenar")
async def crear_orden(orden: NuevaOrden):
    if not orden.items:
        raise HTTPException(status_code=400, detail="El carrito está vacío")

    def _insertar():
        with db(transaccion=True) as (_, cursor):
            ids = [it.id_producto for it in orden.items]
            placeholders = ",".join(["%s"] * len(ids))
            cursor.execute(
                f"SELECT id_producto, precio FROM Productos WHERE id_producto IN ({placeholders})",
                tuple(ids),
            )
            precios = {row["id_producto"]: float(row["precio"]) for row in cursor.fetchall()}

            total = 0.0
            for it in orden.items:
                if it.id_producto not in precios:
                    raise HTTPException(status_code=400, detail=f"Producto {it.id_producto} inválido")
                total += precios[it.id_producto] * it.cantidad

            nombre = orden.nombre_estudiante.strip()
            matricula = orden.matricula.strip()

            # Alta/actualización del alumno: la matrícula es su identidad
            cursor.execute(
                """
                INSERT INTO Estudiantes (matricula, nombre)
                VALUES (%s, %s)
                ON DUPLICATE KEY UPDATE nombre = VALUES(nombre)
                """,
                (matricula, nombre),
            )
            cursor.execute(
                "SELECT id_estudiante FROM Estudiantes WHERE matricula = %s",
                (matricula,),
            )
            id_estudiante = cursor.fetchone()["id_estudiante"]

            cursor.execute(
                """
                INSERT INTO Pedidos
                    (nombre_estudiante, matricula, id_estudiante, metodo_pago, total, estado)
                VALUES (%s, %s, %s, %s, %s, 'En Cola')
                """,
                (nombre, matricula, id_estudiante, orden.metodo_pago, total),
            )
            id_pedido = cursor.lastrowid

            for it in orden.items:
                cursor.execute(
                    """
                    INSERT INTO Detalle_Pedidos (id_pedido, id_producto, cantidad, notas)
                    VALUES (%s, %s, %s, %s)
                    """,
                    (id_pedido, it.id_producto, it.cantidad, it.notas or ""),
                )
            return id_pedido, total

    try:
        id_pedido, total = await run_in_threadpool(_insertar)
    except HTTPException:
        raise
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Error al guardar orden: {e}")

    await propagar_cambios(id_pedido)
    return {"mensaje": "Orden recibida", "numero_orden": id_pedido, "total": total}


@app.get("/pedidos_activos")
async def obtener_pedidos_activos():
    pedidos = await run_in_threadpool(pedidos_activos_db)
    return {"pedidos": pedidos}


@app.get("/pedido/{id_pedido}")
async def obtener_pedido(id_pedido: int):
    pedido = await run_in_threadpool(consultar_pedido_db, id_pedido)
    if not pedido:
        raise HTTPException(status_code=404, detail="Pedido no encontrado")
    return {"pedido": pedido}


@app.get("/estudiante/{matricula}/pedidos")
async def obtener_historial_estudiante(
    matricula: str,
    limite: int = Query(20, ge=1, le=100),
):
    """Pedidos anteriores de un alumno, del más reciente al más viejo."""
    matricula = matricula.strip()
    if not matricula:
        raise HTTPException(status_code=400, detail="Matrícula inválida")

    def _query():
        with db() as (_, cursor):
            cursor.execute(
                """
                SELECT id_pedido, nombre_estudiante, matricula, estado,
                       fecha_hora, total, metodo_pago
                FROM Pedidos
                WHERE matricula = %s
                ORDER BY fecha_hora DESC, id_pedido DESC
                LIMIT %s
                """,
                (matricula, limite),
            )
            pedidos = cursor.fetchall()
            items = _items_de_pedidos(cursor, [p["id_pedido"] for p in pedidos])
            for p in pedidos:
                p["items"] = items[p["id_pedido"]]
                p["fecha_hora"] = str(p["fecha_hora"])
                p["total"] = float(p["total"])
                for it in p["items"]:
                    it["precio"] = float(it["precio"])
            return pedidos

    try:
        pedidos = await run_in_threadpool(_query)
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Error leyendo historial: {e}")

    return {"matricula": matricula, "pedidos": pedidos}


@app.put("/pedido/{id_pedido}/estado")
async def actualizar_estado(id_pedido: int, body: CambioEstado):
    if body.nuevo_estado not in ORDEN_ESTADOS:
        raise HTTPException(status_code=400, detail="Estado no válido")

    def _actualizar():
        with db(transaccion=True) as (_, cursor):
            cursor.execute("SELECT estado FROM Pedidos WHERE id_pedido = %s", (id_pedido,))
            row = cursor.fetchone()
            if not row:
                raise HTTPException(status_code=404, detail="Pedido no encontrado")
            if not transicion_valida(row["estado"], body.nuevo_estado):
                raise HTTPException(
                    status_code=400,
                    detail=f"Transición no permitida de {row['estado']} a {body.nuevo_estado}",
                )
            cursor.execute(
                "UPDATE Pedidos SET estado = %s WHERE id_pedido = %s",
                (body.nuevo_estado, id_pedido),
            )

    try:
        await run_in_threadpool(_actualizar)
    except HTTPException:
        raise
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))

    await propagar_cambios(id_pedido)
    return {"mensaje": "Estado actualizado", "estado": body.nuevo_estado}


@app.delete("/pedido/{id_pedido}")
async def eliminar_pedido(id_pedido: int):
    def _borrar():
        with db(transaccion=True) as (_, cursor):
            cursor.execute("SELECT id_pedido FROM Pedidos WHERE id_pedido = %s", (id_pedido,))
            if not cursor.fetchone():
                raise HTTPException(status_code=404, detail="Pedido no encontrado")
            cursor.execute("DELETE FROM Detalle_Pedidos WHERE id_pedido = %s", (id_pedido,))
            cursor.execute("DELETE FROM Pedidos WHERE id_pedido = %s", (id_pedido,))

    try:
        await run_in_threadpool(_borrar)
    except HTTPException:
        raise
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))

    await propagar_cambios()
    return {"mensaje": f"Pedido #{id_pedido} eliminado"}


# --- ENDPOINTS WEBSOCKET ---
@app.websocket("/ws/cocina")
async def ws_cocina(ws: WebSocket):
    await manager.conectar_cocina(ws)
    try:
        while True:
            await ws.receive_text()
    except WebSocketDisconnect:
        manager.desconectar_cocina(ws)


@app.websocket("/ws/pedido/{id_pedido}")
async def ws_pedido(ws: WebSocket, id_pedido: int):
    await manager.conectar_pedido(id_pedido, ws)
    try:
        datos = await run_in_threadpool(consultar_pedido_db, id_pedido)
        if datos:
            datos["fecha_hora"] = str(datos["fecha_hora"])
            datos["total"] = float(datos["total"])
            for it in datos["items"]:
                it["precio"] = float(it["precio"])
            await ws.send_json({"tipo": "estado", "pedido": datos})
        while True:
            await ws.receive_text()
    except WebSocketDisconnect:
        manager.desconectar_pedido(id_pedido, ws)