# Metodología y tecnología del prototipo

Cómo se construye el prototipo. Complementa `docs/content-rules.md`, que define qué puede y qué no puede aparecer en pantalla.

## Tecnología

Aplicación web de una sola página, sin servidor ni base de datos (DIS-03), publicada como archivos estáticos.

| Necesidad | Herramienta |
| :---- | :---- |
| Base | React con TypeScript, construido con Vite |
| Navegación entre pantallas | React Router |
| Estilos | Tailwind CSS con los colores y la tipografía de la dirección visual (abajo) |
| Componentes accesibles: ventanas, pestañas, listas, textos emergentes, selector de fecha | React Aria Components, sin estilo propio y en español de Colombia |
| Íconos | Lucide, única librería de íconos |
| Datos en el navegador | Zustand, guardando en el almacenamiento local |
| Fotos, videos y notas de voz | idb-keyval sobre IndexedDB |
| Formularios y validaciones | React Hook Form con Zod; Zod define el modelo de datos una sola vez |
| Fechas y moneda | date-fns en español y el formato numérico nativo para Colombia |
| Instalación como acceso directo | vite-plugin-pwa |
| Plantillas Excel por entidad y cargue masivo | ExcelJS |
| Firmas con el dedo | signature_pad |
| Cámara, video y micrófono | Funciones nativas del navegador |
| Pruebas de la lógica | Vitest |
| Pruebas del recorrido y revisión automática de las reglas de contenido | Playwright |
| Publicación | Por ahora solo local (`localhost`, donde la cámara y el micrófono funcionan). Más adelante, hosting estático con HTTPS para probar en el celular y mostrarlo al cliente |

**No se usan:** Next.js (no hay servidor), Redux ni TanStack Query (no hay datos remotos), XState (los estados del recorrido caben en una tabla de transiciones), librerías de componentes con estilo propio como MUI, Ant Design o shadcn/ui por defecto (regla 13), ni generación de PDF salvo los formatos de ingreso y salida (se descargan en PDF con jsPDF desde el 16/11/2026); la cotización para autorización (ENT-03) sigue sin descarga mientras esté pendiente.

**Ubicación del código:** repositorio `revolucion-prototype` en `C:\proyectos\repos`, fuera de OneDrive. Los requisitos están en el repositorio `revolucion-requirements`, y `requirements.lock` fija la versión que se implementa. Por ahora sin repositorio remoto.

## Dirección visual

Tomada de `insumos/imagenes-aprobadas/` del repositorio `revolucion-requirements`.

| Uso | Color |
| :---- | :---- |
| Azul institucional: texto principal y panel del inicio de sesión | #001A33 |
| Azul de marca: menú lateral, botones principales, enlaces | #065682 |
| Cian del logo: solo acentos sobre fondos azules (no alcanza el contraste para texto sobre blanco) | #01C2ED |
| Fondo de la aplicación | #FFFFFF |
| Fondo del selector que filtra una lista | #F0F2F5 |
| Encabezado de tabla | #F7F8FA |
| Línea que divide (una sola) | #E1E6EB |
| Borde de campos y botones | #C9D2DB |
| Texto secundario | #5E6E7E |
| Alerta (fondo y texto) | #FFEDD2 y #7A3300 (borde #E39A3B, etiqueta #FFD6A3); ajustado el 23/11/2026 para que no se mezcle con el blanco |

**Tipografía:** Inter.

### Estándar visual (30/11/2026)

Cada pantalla elige un rol, no un tamaño, un color ni una forma. La prueba `pruebas/estandar-visual.test.ts` falla si una pantalla se sale.

| Tema | Regla |
| :---- | :---- |
| Letra | Apoyo 12, cuerpo, identificador y control 13, sección 14, título 16 px, igual en todos los anchos. El único 11 px es el título de grupo del menú. El inicio de sesión conserva sus tamaños. |
| Negrita | Tres pesos: 400, 500 (controles y pestañas) y 600 (títulos, identificador de la fila y encabezado de tabla). |
| Botones | Cinco roles: principal (máximo uno por vista), secundario, de fila (azul suave), de texto (acción de una sección) y peligro (solo al confirmar). Componente `Boton` o `claseBoton`. |
| Dónde van las acciones | De una lista: al final de la fila de filtros, a la derecha. De una ficha: en la banda del registro, a la derecha. De una sección: junto a su título o en la línea de las pestañas. Nunca en la barra superior (indicación del usuario). |
| Alturas | 32 px desde tableta y 36 px en celular. La zona táctil de 44 px es invisible y la da `estilos.css`. No se agranda ningún control para cumplirla. |
| Esquinas, sombra e íconos | 4 px en controles, 6 px en contenedores y círculo en avatares y contadores. Una sola sombra, solo para lo que flota. Íconos de 16, 18 y 20 px. |
| Foco | Un solo anillo azul de 2 px. |
| Tabla | Un encabezado gris de 12 px y 600. Cifras a la derecha y sin partir. |
| Ficha | `EncabezadoDeFicha`: nombre, estado en texto plano, acciones y datos en banda. El subtítulo no repite datos. Eliminar va en el menú de tres puntos. |
| Pestañas y selector | Las pestañas subrayadas cambian de vista. El selector gris solo filtra. |
| Ventanas | Tres anchos: 448, 672 y 896 px. |
| Formularios | Ancho de 960 px, con "Cancelar" y "Guardar" fijos al pie. Las fichas, hasta 1280 px. |
| Estado vacío | Componente `EstadoVacio`. |
| Confirmaciones | Discretas: texto de 13 px en color normal, ícono de 16 px con el color y poco relleno. |
| Filas de botones | Un botón mide lo que pide su texto, no lo parte en dos renglones y no se estira. Cuando no caben no se apilan: en celular y tableta queda una línea con la acción que toca hacer ahora y las demás en el menú de tres puntos (componente `LineaDeAcciones`). En el expediente aplica por debajo de 1024 px y en las fichas, en celular. En escritorio, si no caben, bajan de renglón sin salirse de su sección. El inicio de sesión conserva su botón a todo el ancho. |
| Excepción | La hoja de la orden de trabajo conserva su cuadrícula. |

**Observaciones sobre las imágenes aprobadas:**

- El texto de ejemplo de los campos del inicio de sesión (#758189) tiene un contraste de 4,0:1, por debajo del mínimo de 4,5:1 de la regla 14. Se usa #5E6E7E.
- El inicio de sesión usa un punto medio en "Sede principal · Calle 63A # 05" (regla 3) y el correo de ejemplo termina en ".com.com".

**Bocetos de pantallas clave:** lienzo "Revolución Motors pantallas clave" (bandeja en escritorio con la dirección aprobada y una alternativa, expediente y bandeja en celular).

## Metodología

### 0. Antes de escribir código

1. El proyecto vive fuera de OneDrive y se versiona con git. Por ahora sin repositorio remoto ni hosting.
2. Aclarar lo que bloquea el inicio: el ancho de cambio a tarjetas (DIS-02 lo fija en 1024 px, la sección 14.3 lo marca pendiente), la pestaña con la que abre el expediente (EXP-xx) y el uso del diccionario de datos como modelo interno provisional.

### 1. Cimientos

- Diseño base y componentes comunes: botones, campos, tablas, tarjetas, ventana de motivo (PAT-01), mensajes (PAT-06), adjuntos (PAT-02) e históricos (PAT-08).
- Menú (NAV-02) y las dos presentaciones (DIS-02).
- Motor transversal: permisos por funcionalidad sin roles, alcance por sede, los estados del recorrido con sus retornos (sección 9 de la especificación), almacenamiento, datos de demostración, "Ver como" y "Restablecer datos de demostración".
- Primera validación: reproducir el inicio de sesión y el tablero vacío aprobados.

### 2. Esqueleto del recorrido

Un vehículo pasa por los estados del recorrido con formularios mínimos, con la bandeja y el expediente funcionando. Valida estados, permisos, gestión pendiente y notificaciones antes de la alta fidelidad.

### 3. Bloques en alta fidelidad

En el orden del Léeme: bandeja y expediente, REC, HAB, DIA, OT, ENT, EJE y SAL; después SUP, VEH, MAE, ACC y FIN-06. La configuración entra primero como datos de demostración y después como pantallas.

**Ciclo de cada bloque:**

1. Leer la especificación del bloque, su croquis y las historias de usuario de origen.
2. Listar dudas y pendientes, y resolverlos antes de construir.
3. Construir primero para el dispositivo principal de quien más usa la pantalla (DIS-02) y luego para la otra presentación.
4. Cargar los datos de demostración del bloque.
5. Verificar los criterios de aceptación como casos de prueba, la lista de las reglas de contenido, los dos anchos y "Ver como" con cada usuario involucrado.
6. Revisar, confirmar los cambios con un commit por decisión (pie `Req: <identificador>`) y anotar las decisiones nuevas.

### 4. Revisiones con el cliente

1. Diseño base, inicio de sesión y tablero.
2. Esqueleto del recorrido.
3. Recepción completa.
4. Diagnóstico, orden de trabajo y respuesta de la entidad.
5. Ejecución y salida.
6. Configuración, supervisor y semáforo de saldos.

Al final, prueba en dispositivos reales: tablet en el patio, cámara, notas de voz, firma con el dedo y muchas fotos guardadas.

### Cómo trabajar con Claude Code

- Un bloque por conversación, nombrado por su identificador (por ejemplo, "construye REC-02 a REC-08").
- Primero el plan y las dudas del bloque; después la construcción.
- Las decisiones tomadas durante la construcción se anotan en un archivo de decisiones, para pasarlas después a la especificación.
