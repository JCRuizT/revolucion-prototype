# Reglas de contenido del prototipo

Instrucciones obligatorias para todo lo que se construya a partir de estos insumos. Se aplican al construir cada pantalla y se verifican antes de entregarla.

## Alcance

| | |
| :---- | :---- |
| **Aplica a** | Todo lo que ve quien usa el prototipo: títulos, rótulos, botones, mensajes, avisos, textos emergentes, notificaciones, correos simulados, estados vacíos, datos de demostración y los documentos o archivos que el prototipo genera o descarga. |
| **No aplica a** | Los insumos del repositorio `revolucion-requirements` (`especificacion/`, `historias-usuario/` e `insumos/`). No se corrigen las flechas, emojis, puntos medios ni referencias que tengan: se leen como están y se traducen al construir. |
| **Código fuente** | Los comentarios pueden citar el identificador de la especificación (por ejemplo, BAN-03) para trazabilidad. Nada de eso puede llegar a la pantalla. |
| **Prioridad** | Estas reglas prevalecen sobre la forma en que están escritos los textos en la especificación y los croquis. Cambian solo la forma, nunca el contenido: se muestra la misma información, los mismos estados y las mismas acciones. |

## 1. Sin íconos ni lenguaje de IA

**Íconos prohibidos:** destellos o chispas, varita mágica, estrellas brillantes, robot, cerebro, chip, bombilla de idea, insignias "IA" o "AI", degradados brillantes y animaciones de "pensando" o de escritura automática.

**Palabras prohibidas:** "inteligente", "mágico", "asistente", "IA", "con IA", "smart", "copiloto", "potenciado por", "generado automáticamente".

**Cómo se resuelve:**

- Lo que el sistema propone se rotula "Sugerido" (por ejemplo, el mecánico sugerido), con un ícono neutro o sin ícono.

## 2. Sin flechas escritas como texto

**Prohibidos como caracteres:** `->`, `-->`, `=>`, `→`, `←`, `↑`, `↓`, `⇒`, `»`, `«` y `>` usado como flecha o separador de ruta.

Si hace falta indicar dirección o navegación, se usa un ícono de la librería de íconos (chevron o flecha), nunca un carácter.

| En la especificación o el croquis | En el prototipo |
| :---- | :---- |
| Ventana de cambio: "Anterior: \<valor anterior\> → Nuevo: \<valor nuevo\>" | Dos filas rotuladas: "Anterior" con su valor y "Nuevo" con su valor. |
| Historial: columna "Anterior → Nuevo" | Dos columnas: "Anterior" y "Nuevo". |
| Historial: evento "Estado: \<anterior\> → \<nuevo\>" | Valores en las columnas "Anterior" y "Nuevo"; si va en una frase: "Cambió de \<anterior\> a \<nuevo\>". |
| Botones "← Anterior" y "Siguiente →" | "Anterior" y "Siguiente", con ícono de chevron de la librería. |
| Bandeja del croquis: "Recepcionado → Habilitar para diagnóstico" | Estado y gestión pendiente en celdas o líneas separadas, como define BAN-04. |
| Secuencia de estados: "Sin solicitud → Solicitada → Cotizada…" | Indicador de pasos con íconos o una lista; nunca texto con flechas. |
| "Autorización parcial (3 de 4) → el proceso pasará a…" | Dos frases: "Autorización parcial (3 de 4). El proceso pasará a "Autorizado parcialmente"." |
| Anotaciones del croquis: "(clic → expediente)", "→ clic", "→ editable" | Describen comportamiento; no se muestran en pantalla. |

## 3. Sin punto medio como separador

**Prohibidos como caracteres separadores:** `·` y `•`. Tampoco se reemplazan por otro carácter (`|`, `–`, `/`).

La especificación los usa para describir qué va en una misma línea (por ejemplo, "placa · sigla" o "Proceso consecutivo · OT número"). En el prototipo esa separación se hace con diseño:

- Elementos separados con espacio, en celdas, columnas o líneas distintas.
- Cada dato con su rótulo cuando lo necesita ("Proceso" P-000126, "OT" 415).
- Divisores visuales hechos con estilos (borde o espacio), no con caracteres.
- Las listas usan la estructura de lista del diseño, no puntos escritos.
- En una frase, coma o "y" según corresponda.

## 4. Sin referencias ni redacción de las historias de usuario

**Nunca en pantalla:**

- "HU", "HU_001", "historia de usuario", "criterio 2", ni nombres de archivos de historias de usuario.
- Identificadores de la especificación: NAV, BAN, EXP, PAT, REC, HAB, DIA, OT-01, ENT, COM, EJE, SAL, PRF, LIQ, FIN, VEH, MAE, ACC, SUP, DIS y sus números. ("OT" como rótulo de la orden de trabajo sí se usa.)
- Marcas de la especificación: *Explícito*, *Regla*, *Deducido*, *Decisión*.
- Redacción de historia de usuario: "Yo como…", "Quiero…", "Para…", "Dado que / Cuando / Entonces", "Se debe…", "El sistema debe…", "Situación actual", "Situación deseada".

**Sí se usan:** los textos exactos que define la especificación para mensajes, rótulos, botones y estados (por ejemplo, "No hay procesos que coincidan con los filtros aplicados"). Si uno de esos textos trae una flecha o un punto medio, se conserva el texto y se resuelve el separador según las reglas 2 y 3. Las excepciones son los términos del glosario (regla 11) y los textos simplificados de la regla 10.

**Cuando la especificación no define el texto:** frase corta, en el lenguaje del taller, tratando de usted como casi todos los textos de la especificación ("¿Desea salir?", "Confirme el kilometraje o corríjalo"). El único texto en tuteo, "No tienes procesos en tu bandeja", se adapta a "No tiene procesos en su bandeja".

## 5. Sin emojis; los símbolos de los croquis son marcadores

Los croquis usan símbolos para bocetar: documento, equis, alerta, cámara, visto, casilla vacía y marcada, punto lleno, paréntesis vacíos, flecha de lista desplegable, tres rayas de menú y corchetes. Son marcadores, no diseño final:

- Íconos: se traducen a la librería de íconos del prototipo. Se usa una sola librería en todo el prototipo, con un mismo estilo y grosor.
- Controles: la casilla vacía y la marcada son casillas de verificación, los paréntesis vacíos o con punto lleno son botones de opción, la flecha hacia abajo es una lista desplegable, el texto entre corchetes es un botón y las tres rayas son el ícono de menú de la librería.
- Ningún emoji en la interfaz, las notificaciones, los correos simulados, los datos de demostración ni los documentos generados.
- Todo ícono sin texto visible lleva su texto emergente al pasar el cursor o al tocarlo.

## 6. Sin textos de relleno

**Prohibidos:** "Lorem ipsum", "Texto de ejemplo", "Ejemplo", "TODO", "Próximamente", "En construcción", "Funcionalidad no disponible", "xxx", "asdf", "Test".

Los datos de demostración siguen la regla 12.

Lo que está fuera del alcance (DIS-04) se resuelve como indica la especificación, no con avisos de "próximamente".

## 7. Sin notas técnicas en pantalla

**Prohibidos:** insignias o textos como "Prototipo", "Demo", "Simulado", "Mock", "Datos falsos", "Según la especificación", "Este campo viene de…", "V3"; nombres técnicos de campos (`fecha_ingreso`, identificadores internos); textos en inglés o de programación ("Loading", "Submit", "undefined", "null", "NaN", "[object Object]").

**Excepciones:** solo los elementos que la especificación define, como "Ver como" y "Restablecer datos de demostración". Los correos se simulan sin rotularlos como simulados.

## 8. Fidelidad al alcance

- No se agregan campos, columnas, filtros, estados, botones, mensajes ni pantallas que la especificación no define. Tampoco tarjetas, cifras o gráficos decorativos.
- Lo que la especificación marca como pendiente, o no define, se pregunta antes de construirlo. No se resuelve con una suposición.
- Cada decisión nueva se informa para que quede registrada en la especificación.

## 9. Formatos de datos

*Propuesta pendiente de confirmar con el cliente.* Mientras no se confirme, se aplica tal cual. Los croquis mezclan formatos de fecha (02-10-2026 y 12/11/2026); en el prototipo se usa uno solo.

| Dato | Formato | Ejemplo |
| :---- | :---- | :---- |
| Fecha | día/mes/año con cuatro dígitos | 14/11/2026 |
| Hora | 12 horas con a. m. o p. m. | 2:35 p. m. |
| Fecha y hora | fecha, espacio y hora | 14/11/2026 2:35 p. m. |
| Moneda | signo $, espacio, punto como separador de miles, sin decimales | $ 1.250.000 |
| Cantidades y kilometraje | punto como separador de miles, coma para decimales | 84.210 km, 2,5 |
| Moneda abreviada (solo en barras y resúmenes de saldo) | millones con una cifra decimal y coma | $ 51,1 M |
| Placa | mayúsculas, sin espacios ni guion | KGG655 |
| Consecutivo del proceso | como lo define la especificación | P-000126 |

## 10. Estilo de redacción

Los textos que define la especificación se usan tal cual (regla 4). Para todo lo demás:

- **Mayúscula solo al inicio** y en nombres propios, en títulos, pestañas, botones, rótulos y opciones de menú: "Registrar recepción", no "Registrar Recepción". Las siglas de las entidades van como se escriben (EMCALI, CVC).
- **Botones con un verbo concreto** que diga lo que pasa: "Registrar recepción", "Autorizar diagnóstico". No "Aceptar", "OK", "Enviar" ni "Continuar" cuando hay un verbo más preciso.
- **Sin exclamaciones ni tono entusiasta o publicitario:** nada de "¡Listo!", "¡Genial!" o "¡Todo salió bien!". Las confirmaciones dicen qué pasó: "Recepción registrada".
- **Ortografía completa:** tildes también en mayúsculas (DIAGNÓSTICO), eñe y signos de apertura (¿ ¡).
- **Mensajes de error que dicen qué falta y cómo corregirlo,** sin culpar al usuario ni mostrar códigos: "Escribe la placa del vehículo", no "Error: campo inválido".
- **Sin punto final** en títulos, rótulos, botones y opciones. Los mensajes llevan punto solo cuando tienen más de una frase.
- **Lenguaje del taller, sin jerga del proyecto.** Se dice lo que la persona hace, con palabras de todos los días. No se usan en pantalla: "traducir", "diligenciar", "habilitar", "parametrizar", "gestión", "gestionar", "funcionalidad", "maestra" ni "registrar terminación". Si un texto de la especificación los trae, se simplifica.
- **"Traducir" es vocabulario del proceso, no de la pantalla.** En las historias de usuario nombra el paso en que la coordinación pasa lo que dice el diagnóstico a la oferta económica. En pantalla no se nombra el paso: se muestra el resultado (qué trabajos y repuestos tiene cada diagnóstico) y la acción concreta ("Agregar trabajos y repuestos"). La regla de no cobrar un ítem con el código o el valor de otro se mantiene en las validaciones y en la ayuda del formulario "No contemplado en la oferta".
- **Breves, concisos y sin punto y coma.** Cada mensaje (aviso, error, confirmación, ayuda) dice lo necesario en pocas palabras y no usa `;`. Si la idea tiene dos partes, se parte en frases con punto: "Usuario inactivado. Sus sesiones se cerraron". Aplica aun cuando la especificación traiga el punto y coma (indicación del usuario, 23/11/2026). La prueba automática revisa todos los textos del código.
- **Sin explicar qué pasa con los otros roles.** Si una acción avisa o pasa algo a la coordinación, al jefe de taller, al almacenista u otro rol, el sistema lo hace sin decirlo en el mensaje de quien actúa. No se escribe "se notificará a…", "se avisó a…" ni "la coordinación recibirá un aviso". Cada mensaje dice solo lo que la persona necesita en ese momento. Se conserva lo que sí le sirve: a quién se le envía un correo o una contraseña, y quién devolvió una solicitud (indicación del usuario, 23/11/2026).
- **Sin notas explicativas.** No se escribe en pantalla cómo funciona el sistema, cómo se calcula una cifra, qué no cambia o qué se conserva. Ejemplos que no van: "Por autorizar (informativo), no se resta de lo que queda", "Dato informativo", las leyendas de los gráficos y las introducciones de ventanas, pestañas y secciones. Sí van los errores, los estados vacíos, las condiciones que faltan, las ayudas que dicen cómo llenar un campo y, al confirmar, lo que va a pasar o no se puede deshacer, en una frase. Aplica aun cuando la especificación o el croquis traigan la nota (indicación del usuario, 27/11/2026).

**Pendientes de la bandeja y botón principal del expediente.** Simplifican la tabla de BAN-01. La columna "Gestión pendiente" se llama "Pendiente".

| En la especificación | En el prototipo |
| :---- | :---- |
| Autorizar diagnóstico | Autorizar diagnóstico |
| Autorizar diagnóstico | Autorizar diagnóstico |
| Cargar diagnóstico | Cargar diagnóstico |
| Crear orden de trabajo y traducir el diagnóstico | Sin botón. La orden nace al agregar el primer trabajo o repuesto en la hoja |
| Iniciar reparación | Iniciar reparación |
| Registrar terminación de los trabajos | Terminar reparación |
| Aprobar inicio del control de calidad | Pasar a control de calidad |
| Registrar control de calidad | Hacer control de calidad |
| Marcar listo para entrega o regresar a reparación | Marcar listo para entrega (en el expediente, además, el botón secundario "Regresar a reparación") |
| Diligenciar formulario de salida | Entregar vehículo |

**Orden de trabajo y diagnósticos sin "traducir".** Complementa la tabla anterior para los textos que traen la palabra.

| En la especificación, el croquis o la guía | En el prototipo |
| :---- | :---- |
| Título de OT-01 "Traducción del diagnóstico a la oferta" | Orden de trabajo |
| Avance del diagnóstico "Sin traducir" | Sin trabajos ni repuestos |
| Avance del diagnóstico "<n> trabajos y repuestos" | Igual |
| Botón "Traducir" o "Traducir el diagnóstico <n>" | Agregar trabajos y repuestos, o Agregar trabajos al diagnóstico <n> (solo "Agregar" cuando el espacio es corto) |
| Aviso "Falta traducir <n> diagnósticos" | <n> diagnósticos sin trabajos ni repuestos |
| Paso del recorrido "Traducir diagnósticos a la orden de trabajo" | Trabajos y repuestos agregados de <n> de <m> diagnósticos |
| Ayuda del formulario "No contemplado en la oferta" (nueva) | Confirme que la oferta no tenga un concepto equivalente |

Los nombres de los estados del proceso (por ejemplo, "Habilitado para diagnóstico") se revisan aparte con el cliente, porque vienen de las historias de usuario.

## 11. Glosario

Un solo nombre por concepto en todas las pantallas, el que usa la especificación:

| Usar | No usar | Qué es |
| :---- | :---- | :---- |
| Entidad | Cliente, empresa | Quien contrata el servicio (EMCALI, CVC, Policía, Seguridad y Justicia). |
| Mecánico | Subcontratista, proveedor, contratista | Quien hace los trabajos: un taller o una persona externa, o "INTERNO" (el propio taller). Las personas que trabajan para él son sus "técnicos". |
| Proveedor | Mecánico, subcontratista | Quien vende repuestos o insumos en Compras. |
| Orden de servicio | Orden de trabajo, solicitud | El documento que envía la entidad. |
| Orden de trabajo (rótulo corto "OT") | Orden de servicio | El documento del taller. |
| Ingreso ("Nuevo ingreso", "Registrar ingreso", "Anular el ingreso"; estado "Ingresado") | Recepción, recepcionado, entrada, llegada | El registro del vehículo cuando llega al taller. Hace pareja con "Salida" y con "Entrega". "Entrada" se evita porque se confundiría con la entrada de inventario que se agregará después. |
| Proceso | Caso, ticket, servicio | El recorrido de un vehículo desde el ingreso hasta la salida. |
| Historial de vehículos (opción del menú); "Historial del vehículo" en la página de uno | Hoja de vida | Todos los ingresos de un vehículo al taller, con lo que se le hizo en cada uno. Es distinto de la pestaña "Historial" del expediente, que muestra los cambios de un solo proceso. |
| Expediente | Detalle, ficha del proceso | La vista completa de un proceso. |
| Bandeja | Inbox, lista de tareas | La lista de procesos del usuario. |
| Oferta económica | Lista de precios, tarifario | Los conceptos y valores pactados en el contrato. |
| Trabajo o repuesto (plural: "trabajos y repuestos") | Ítem, línea, producto | Cada línea de la orden de trabajo (PAT-10). Se identifica por su descripción ("Cambio pastillas de freno"), no como "Ítem 3". |
| Concepto de la oferta ("Nuevo concepto", "Conceptos de la oferta") | Ítem, item, producto | Cada fila de la oferta económica: un repuesto o una mano de obra con su código, descripción, categoría, unidad y valor. Se usa en la oferta y donde se la nombra (contratos, búsqueda de la orden de trabajo). |

Los textos no repiten el origen cuando es evidente: "Trabajos y repuestos", no "Trabajos y repuestos del diagnóstico" (PAT-10). Si la especificación define vocabulario, prevalece sobre este glosario.

**"Concepto" en lugar de "ítem" en la oferta económica:** decisión de vocabulario de la interfaz del 17-11-2026. Las historias de usuario, la especificación y los croquis conservan "ítem". La plantilla de cargue de la oferta conserva los encabezados que define Gestión de oferta económica HU_001 ("Código del ítem", "Ítem de la maestra de procedimientos"), y los nombres de las funcionalidades de la matriz de permisos siguen los títulos de las historias. Falta registrarla en la especificación y confirmarla con el cliente.

**"Ingreso" en lugar de "recepción", "Historial de vehículos" en lugar de "Hoja de vida de vehículos", "Mecánico" en lugar de "subcontratista" y los textos simplificados de la regla 10:** decisiones de vocabulario de la interfaz, igual que PAT-10. Las historias de usuario y la especificación conservan sus términos, y los documentos generados con la plantilla de cada entidad conservan el nombre que les da la entidad. Falta registrarla en la especificación y confirmar con el cliente el nombre del estado "Ingresado". En las pantallas de Finanzas no se usa "ingresos" con el sentido de dinero recibido, para no confundirlo.

Si la especificación usa dos términos para lo que parece el mismo concepto (por ejemplo, sede y sucursal), se pregunta antes de unificarlos.

## 12. Datos de demostración

**Realistas:** entidades, contratos, dependencias, vehículos, ítems y valores basados en `insumos/datos-referencia/` y `insumos/formatos-entidades/`.

**Sin datos personales reales:** los formatos y los libros de referencia pueden tener nombres, cédulas, teléfonos, correos y firmas de personas reales. En el prototipo se reemplazan por datos inventados y verosímiles.

**Coherentes:**

- La misma placa corresponde siempre al mismo vehículo, entidad y contrato.
- Las fechas se calculan a partir del día en que se abre el prototipo o se restablecen los datos, para que los tiempos en cada estado y las alertas siempre tengan sentido.
- El historial de cada proceso coincide con su estado actual: tiene registrados todos los pasos previos, hechos por usuarios con la funcionalidad correspondiente.
- Los totales cuadran con los trabajos y repuestos, y los saldos del semáforo cuadran con las órdenes de trabajo.
- Cada usuario de "Ver como" ve solo los datos de su alcance (sede o contratos supervisados).
- Hay ejemplos de los casos que describe la especificación: procesos en cada estado, con y sin alertas, y respuestas de la entidad "Autorizado", "Autorizado parcialmente" y "No autorizado".

## 13. Aspecto visual

- Colores, tipografía, logo y estructura salen solo de `insumos/imagenes-aprobadas/`. Fuera de esa paleta solo se agregan los colores de estado (alerta, error, éxito) y los del semáforo.
- **Prohibidos:** degradados, efectos de vidrio o desenfoque, sombras marcadas, brillos, bordes de neón, ilustraciones decorativas, imágenes de stock, avatares genéricos y animaciones decorativas.
- Las animaciones son solo funcionales y breves: abrir el menú, mostrar una ventana o desplegar un panel.

## 14. Accesibilidad y uso en el taller

- Zonas táctiles de al menos 44 × 44 px en tablet y celular, también en la tableta horizontal, sin agrandar lo que se ve: el área que recibe el toque es invisible y el botón se ve de 36 px en celular y de 32 px desde tableta (indicación del usuario, 30/11/2026).
- Contraste mínimo de 4,5:1 para el texto normal y de 3:1 para el texto grande y los íconos.
- Letra sutil: texto base de 13 px en todos los anchos (indicación del usuario, 30/11/2026). En iPhone y iPad los campos van a 16 px para que el navegador no amplíe la página.
- Los mensajes de confirmación son discretos: texto en color normal y peso medio, el color solo en un ícono pequeño y poco relleno.
- Foco visible al navegar con teclado, y un orden de tabulación que sigue el orden visual.
- Todo campo tiene su rótulo visible. El texto de ayuda dentro del campo no reemplaza el rótulo.
- Ningún estado se comunica solo con color: el semáforo de saldos, las alertas y los estados llevan también un texto, o un ícono con texto emergente.

## 15. Todo en español

También lo que no se ve a primera vista:

- El título de la pestaña del navegador y el nombre al instalarlo como acceso directo.
- Los textos alternativos de las imágenes y las descripciones de los íconos para lectores de pantalla.
- Los nombres de los archivos que se descargan.
- Los mensajes de validación: se reemplazan los del navegador, que salen en el idioma del equipo, por mensajes propios.
- Los selectores de fecha y hora, con la semana iniciando el lunes.

## 16. Sin esperas simuladas

- Los datos están en el navegador, así que las pantallas responden de inmediato: sin indicadores de carga, pantallas de esqueleto ni demoras artificiales.
- Solo muestran progreso las operaciones que sí toman tiempo (procesar fotos o videos, el cargue masivo de la oferta económica) o las que tienen un estado de espera definido en la especificación.

## 17. Botones de proceso y de lógica solo cuando se pueden usar

Un botón de proceso o de acción de lógica que no se puede usar no se muestra: aparece cuando llega el momento de usarlo. Se aplica en el expediente, los cortes, las liquidaciones, las compras y las demás pantallas con acciones del proceso.

- **Gestión con condiciones sin cumplir (EXP-04):** el botón no se muestra; queda la lista "Para <gestión en minúscula> falta:" con cada condición, y el botón aparece al cumplirlas todas.
- **Acciones de una pantalla que no aplican todavía** (por ejemplo "Confirmar prefactura" sin órdenes, "Adjuntar recibo de pago" sin órdenes, "Finalizar cotización" sin proveedores elegidos, "Solicitar cotización" sin proveedores marcados, "Enviar a aprobación" con líneas incompletas): el botón no se muestra.
- **Si la persona necesita saber por qué falta algo,** se muestra el texto de lo que falta, no un botón apagado.
- **No cambian:** los botones de confirmar y guardar de los formularios y las ventanas ("Confirmar", "Guardar", "Enviar respuesta", "Aceptar firma", "Siguiente" de un asistente) se muestran deshabilitados hasta completar lo obligatorio. Tampoco cambian los controles de la interfaz (paginador, cámara, "Marcar todas como leídas") ni las etapas de la ruta del proceso.

## 18. Toda eliminación se confirma

Quitar, retirar o eliminar algo (una línea, un archivo, una foto, un costo, un porcentaje, un permiso a varios usuarios) abre antes una ventana de confirmación (indicación del usuario, 23/11/2026).

- **Título en pregunta** con el verbo: "¿Quitar la foto?". Debajo, una línea con lo que se quita.
- **Botones:** "Cancelar" y el botón de peligro con el verbo ("Quitar", "Retirar", "Eliminar"). Si la acción pide motivo, la ventana de motivo ya cumple.
- **Componente:** `VentanaConfirmar` y el hook `useConfirmar`. No se quita nada con un solo clic.

## Revisión antes de entregar cada pantalla

Buscar en los textos visibles y en los datos de demostración:

- [ ] Ninguna flecha como carácter: `->` `=>` `→` `←` `»` `«` `⇒`
- [ ] Ningún punto medio ni viñeta escrita: `·` `•`
- [ ] Ninguna referencia: `HU` `criterio` identificadores de la especificación, *Explícito*, *Deducido*
- [ ] Ninguna redacción de historia de usuario: "Yo como", "Dado que", "Se debe"
- [ ] Ningún emoji ni símbolo de croquis; todos los íconos de la misma librería
- [ ] Ningún ícono ni palabra de IA
- [ ] Ningún texto de relleno ni nota técnica
- [ ] Los textos definidos en la especificación aparecen tal cual, salvo sus separadores
- [ ] Nada que la especificación no defina
- [ ] Fechas, horas, moneda, cantidades y placas en el formato de la regla 9
- [ ] Mayúscula solo al inicio, botones con verbo concreto, sin exclamaciones, tildes completas
- [ ] Mensajes breves y sin punto y coma (`;`), con la información necesaria
- [ ] Ningún mensaje explica a qué rol se notifica o quién va a validar, salvo que a quien actúa le sirva para decidir
- [ ] Términos del glosario
- [ ] Ningún dato personal real; datos de demostración coherentes entre pantallas
- [ ] Sin degradados, efectos de vidrio, ilustraciones ni imágenes de stock
- [ ] Zonas táctiles de 44 px, contraste suficiente, foco visible, nada comunicado solo con color
- [ ] Todo en español, incluidos el título de la pestaña, los textos alternativos y las validaciones
- [ ] Sin indicadores de carga ni demoras artificiales
- [ ] El regreso de la página es la flecha de la barra superior (`Atras`), sin enlace "‹ <origen>" en el cuerpo ni fila propia bajo el título (Guía, sección 2)
- [ ] Nada se pinta sobre la barra superior ni sobre el menú: la barra del celular está por encima de todo el contenido de la página, y las etiquetas, encabezados fijos y barras de acciones se desplazan por debajo de ella (especificación PAT-06, capas de la pantalla)
- [ ] Botones de proceso y de lógica que no se pueden usar: no se muestran; confirmar y guardar de formularios y ventanas, deshabilitados (regla 17)
- [ ] Toda eliminación (quitar, retirar, eliminar) pide confirmación antes de ejecutarse
