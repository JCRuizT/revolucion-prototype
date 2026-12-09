# Prototipo Revolución Motors

Código del prototipo del sistema de gestión del taller. Los requisitos y los insumos están en el repositorio `revolucion-requirements` (por defecto `C:\proyectos\repos\revolucion-requirements`). Este proyecto no los copia. El archivo `requirements.lock` dice qué versión de requisitos se implementa.

Antes de escribir o cambiar código, lee y aplica, en este orden:

1. `docs/content-rules.md`: cómo se escribe y se ve todo lo que aparece en pantalla. Prevalece sobre la forma de los textos de la especificación y los croquis.
2. `docs/methodology-technology.md`: tecnología, dirección visual, fases y ciclo de cada bloque.
3. `docs/build-guide.md`: qué leer de cada bloque, reglas transversales, textos de las historias de usuario, modelo de datos y conflictos pendientes.
4. Del bloque que se construye, en `revolucion-requirements`: su especificación en `especificacion/especificacion-funcional-ux-ui.md`, su croquis en `especificacion/croquis-vistas.md` y sus historias en `historias-usuario/`.

Reglas de trabajo:

- No se agrega nada que la especificación no defina. Lo pendiente se pregunta antes de construirlo.
- Los comentarios del código pueden citar el identificador de la especificación (por ejemplo, BAN-03), nunca historias de usuario.
- Un commit por decisión, con el formato `REC-02: descripción` y el pie `Req: REC-02`. Las etiquetas (`v0.1`) marcan las entregas, y cada una lleva el `requirements.lock` correspondiente.
- Lo técnico va en inglés: carpetas (`src/components`, `src/data`, `src/pages`, `src/layout`, `src/utils`, `src/documents`, `tests`), archivos de configuración y scripts (`npm run verify`). El dominio del taller (compras, facturación, órdenes) queda en español.
- Sin íconos en los `.md`. Nombres de archivo de documentación en minúscula, con guiones y sin tildes.
- Antes de entregar una pantalla, se revisa la lista final de las reglas de contenido.
- Sin repositorio remoto por ahora.
