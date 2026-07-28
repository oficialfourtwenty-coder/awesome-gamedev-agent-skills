# HOOP SEASON — Campaña Meta Ads

**Presupuesto:** USD 10 (≈ ARS 15.000) · **Stock:** 20 remeras · **Fecha de armado:** 28/07/2026

> ⚠️ **No pude crear la campaña por API.** La cuenta publicitaria de Four Twenty
> (`2214968579299743`) todavía no está habilitada para Ads MCP — Meta la está
> liberando de a poco. Este doc es la configuración exacta para cargar a mano en
> Ads Manager. Son ~10 minutos.

---

## 0. Expectativa realista (leer antes que nada)

ARS 15.000 en Argentina compra aproximadamente:

| Métrica | Estimado |
|---|---|
| CPM (público tibio, AR) | ARS 2.500 – 4.000 |
| Impresiones | 3.700 – 6.000 |
| CTR sobre público tibio | 2 – 4 % |
| Clics / conversaciones | 90 – 200 |
| Cierre sobre conversación | 10 – 20 % |
| **Ventas atribuibles al ad** | **2 – 6** |

**Los $10 no venden 20 remeras.** Venden entre 2 y 6. Las otras 14–18 salen de
la suma: orgánico de Mati + stories propias + DM directo a quien comentó el post.
El ad es una de cuatro palancas, no la palanca.

---

## 1. Gate previo: precio y oferta

No hay precio cerrado todavía (tarea pendiente en Notion, fecha 07/08).
**Ninguna campaña arregla un precio mal puesto.** Definilo antes de activar.

Datos duros:
- Costo unitario: **ARS 18.000**
- Precio histórico estimado: **ARS 40.000** (multiplicador 2,1)

Recomendación:

| Mecanismo | Precio | Margen bruto/u | Por qué |
|---|---|---|---|
| **Unidad + envío gratis** | 40.000 | ~14.000 (post envío) | Preserva el ancla de precio |
| **Combo 2u** | 70.000 | ~17.000 (2u, post envío) | **Cierra la línea con 10 compradores, no 20** |

Mantener los 40.000 y agregar envío gratis en vez de descontar. Bajar el precio
del primer drop entrena al público a esperar rebajas — costo de marca que no se
recupera. El envío gratis cuesta casi lo mismo y no toca el ancla.

El combo es la pieza clave: con 20 unidades y un público chico, **necesitar 10
compradores en vez de 20 baja el problema a la mitad.**

---

## 2. La palanca más grande no cuesta plata: Partnership Ad

Mati BCK (@basquetconkalle) ya subió el video y dio colaboración. Ese post tiene
views, likes y comentarios acumulados. **Corré el anuncio desde su publicación,
no desde una nueva.**

Pedile esto (le lleva 2 minutos):

> Configuración → Cuenta → **Contenido de marca** → **Anuncios de colaboración**
> → generar **código de publicación de anuncio de colaboración** para el post de
> HOOP SEASON, y pasártelo.

En Ads Manager: nivel Anuncio → **Usar publicación existente** → pestaña
**Anuncio de colaboración** → pegar el código.

Qué ganás: el anuncio sale con el handle de Mati, con toda la prueba social ya
cargada, a un público que confía en él. Para un público de básquet argentino eso
vale más que los $10.

**Si no conseguís el código:** subí el video oficial como anuncio normal desde
@fourtwenty y nombrá a Mati en el copy. Funciona, rinde bastante menos.

---

## 3. Estructura de la campaña

**Regla que no se negocia a este presupuesto: 1 campaña → 1 conjunto → 1 anuncio.**
Nada de A/B, nada de dos conjuntos. Partir ARS 15.000 en dos es garantizar que
ninguno de los dos aprenda.

### Campaña (nivel 1)

| Campo | Valor |
|---|---|
| Nombre | `HS1 · Cierre stock · Jul26` |
| Objetivo | **Interacción** (`OUTCOME_ENGAGEMENT`) |
| Categoría especial | Ninguna |
| Presupuesto | **Presupuesto total (CBO): ARS 15.000** |
| Estrategia de puja | Costo más bajo (sin límite) |
| Prueba A/B | **OFF** |

> **Presupuesto total, no diario.** Es un tope duro: Meta no puede pasarse.
> Con presupuesto diario puede variar ±25 % por día.

### Conjunto de anuncios (nivel 2)

| Campo | Valor |
|---|---|
| Nombre | `Tibios · IG DM · AR` |
| Objetivo de conversión | **Conversaciones** |
| Destino | **Instagram Direct** |
| Fechas | **5 días** (ver nota abajo) |
| Facturación | Impresiones |
| Públicos | Ver §4 |
| Ubicación geográfica | Argentina |
| Edad / intereses | **Ninguno** (ver §4) |
| Ubicaciones | **Advantage+ (automáticas)** |

**Sobre los 5 días en vez de 7:** pediste una semana. ARS 15.000 / 7 = ARS 2.142
por día, apenas encima del mínimo de la cuenta (ARS 1.500,38/día). Meta entrega
a cuentagotas ahí. A 5 días son ARS 3.000/día: mejor entrega, menos tiempo en
fase de aprendizaje, y el cierre corto genera urgencia real ("termina el
domingo"). Si querés los 7 igual, cambiá solo la fecha de fin — el resto no se
toca.

**Si Meta rechaza el presupuesto por bajo:** acortá a 4 días (ARS 3.750/día).
No bajes el total.

### Anuncio (nivel 3)

| Campo | Valor |
|---|---|
| Nombre | `Video oficial HS · Colab Mati` |
| Formato | Publicación existente → Anuncio de colaboración |
| Creativo | Video oficial HOOP SEASON (post de @basquetconkalle) |
| CTA | **Enviar mensaje** |
| Cuenta de IG | @fourtwenty |

---

## 4. Públicos

Todo el presupuesto va a **gente tibia**. Nada de frío. Con ARS 15.000 un público
frío es ruido estadístico.

Armá un público personalizado que combine (con OR):

1. **Interacción con la cuenta de Instagram** @fourtwenty — últimos **365 días**
2. **Interacción con la cuenta de Instagram** @basquetconkalle — si el permiso de
   contenido de marca te lo habilita
3. **Visitantes del sitio** (pixel Tiendanube) — últimos **180 días**
4. **Lista de clientes** — si tenés mails o teléfonos de compras anteriores

**Sin intereses. Sin recorte de edad.** Sobre un público tibio, filtrar por edad
o por "básquet" solo lo achica y encarece. La gente ya está calificada.

### Advantage+ Audience: la regla

Cuando armes el conjunto, Meta te muestra el tamaño estimado.

- **Público ≥ 2.000 personas** → Advantage+ Audience **OFF**. Retargeting puro,
  cada peso pega en alguien tibio.
- **Público < 2.000 personas** → Advantage+ Audience **ON**. Si no, la frecuencia
  se te va a 5+ y quemás a tu propia gente.

---

## 5. Copy

### Principal (el que va)

```
Quedan 20 remeras de HOOP SEASON. Cuando se terminan, no se reponen.

Serie cerrada, talles contados.
Escribinos por acá y te reservamos la tuya. 🏀
```

### Reserva (cambiar el día 2 si el CTR está por debajo de 1,5 %)

```
HOOP SEASON se está terminando.

Últimas unidades de la serie. Sin reposición.
2 remeras = $70.000 — te ahorrás $10.000.
Escribinos y te las guardamos. 🏀
```

Decí el número. En un drop la escasez es el motor entero: "quedan 20" convierte,
"últimas unidades" no.

---

## 6. Qué mirar y cuándo cortar

| Momento | Chequeo | Acción si falla |
|---|---|---|
| **+2 h** | ¿Hay impresiones? ¿Aprobado? | Revisar rechazo en Calidad de la cuenta |
| **Día 2** (~ARS 6.000) | CTR > 1,5 % · costo/conversación < ARS 1.500 | Cambiar al copy de reserva |
| **Día 3** | Frecuencia < 4 | Si > 4: público agotado → prender Advantage+ |
| **Día 4** | ¿Hubo alguna venta? | **Si 0 ventas con tráfico normal, el problema es el precio, no el anuncio.** Pará y revisá §1 |

No toques nada antes de las 48 h. Editar un conjunto lo devuelve a fase de
aprendizaje y a este presupuesto no hay margen para reaprender.

---

## 7. Alternativa: ruta web en vez de DM

Recomiendo DM. Pero si preferís mandar a Tiendanube, **primero** tienen que estar
tildadas dos cosas que hoy están pendientes en Notion:

- [ ] Checkout probado con una compra real
- [ ] Pixel disparando los 5 eventos

Mandar tráfico pago a un checkout sin probar es quemar el presupuesto.

Si están listas, cambiá solo esto:

| Campo | Valor |
|---|---|
| Objetivo | **Ventas** (`OUTCOME_SALES`) |
| Objetivo de conversión | **Vistas de página de destino** ← **no** Compras |
| Destino | Sitio web (URL del producto) |
| CTA | Comprar |

**Por qué vistas de página y no compras:** para optimizar a compras Meta necesita
~50 eventos por semana. Con este presupuesto vas a tener 2–6. El algoritmo nunca
sale de aprendizaje y entrega mal. Vistas de página vas a tener 40–80: no es
ideal, pero es señal suficiente para que optimice algo.

---

## 8. Nota de costos

La cuenta factura en **ARS**. A la factura de Meta se le suman impuestos (IVA +
percepciones) en el resumen de la tarjeta. Presupuestá que los "$10" te terminan
costando bastante más. Verificá el porcentaje vigente antes de cargar el
presupuesto si el tope de $10 es estricto.

Referencia de tipo de cambio al 28/07/2026: oficial ARS 1.520 · tarjeta ARS 1.976.

---

## 9. Orden de ejecución

1. Cerrar precio y mecanismo (§1) — **bloquea todo lo demás**
2. Pedirle a Mati el código de anuncio de colaboración (§2)
3. Cargar stock y precio correctos en Tiendanube
4. Armar el público personalizado (§4) y ver el tamaño
5. Crear campaña / conjunto / anuncio (§3)
6. Activar los tres niveles (campaña → conjunto → anuncio)
7. Chequear a las 2 h
8. En paralelo, sin costo: stories propias + DM a cada persona que comentó el
   post de Mati. Ahí están las otras 14 ventas.
