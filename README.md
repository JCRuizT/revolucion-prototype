# Prototipo Revolución Motors

Prototipo navegable del sistema de gestión del taller. Funciona solo en el navegador: los datos se guardan en el almacenamiento local y se cargan datos de demostración la primera vez.

## Comandos

| Comando | Para qué |
| :---- | :---- |
| `npm run dev` | Abre el prototipo en `http://localhost:5173` |
| `npm run verify` | Revisa los tipos y corre las pruebas, incluida la revisión automática de las reglas de contenido |
| `npm run build` | Genera la versión para publicar en `dist/` |

## Usuarios de demostración

Todos usan la contraseña `Taller2026`. Después de entrar, "Ver como" (arriba a la derecha) cambia de usuario sin cerrar sesión y tiene "Restablecer datos de demostración".

| Usuario | Correo | Entra a |
| :---- | :---- | :---- |
| Valentina Ríos, coordinación administrativa (Cali Norte y Satélite Yumbo) | valentina.rios@revolucion-motors.com | Vehículos en proceso |
| Laura Gómez, asesora de servicio (Cali Norte) | laura.gomez@revolucion-motors.com | Vehículos en proceso |
| Juan Pérez, técnico de DAZA | juan.perez@daza.com.co | Vehículos en proceso |
| Pedro Castaño, jefe de taller (Cali Norte) | pedro.castano@revolucion-motors.com | Vehículos en proceso |
| Marta Ruiz, supervisora de la Policía | marta.ruiz@policia.gov.co | Vehículos en proceso |
| Jorge Paredes, supervisor de Seguridad y Justicia | jorge.paredes@cali.gov.co | Vehículos en proceso |
| Diana Ocampo, supervisora del SENA | diana.ocampo@sena.edu.co | Vehículos en proceso |
| Ricardo Salazar, supervisor de EMCALI | ricardo.salazar@emcali.com.co | Vehículos en proceso |
| Paola Mina, supervisora de la CVC | paola.mina@cvc.gov.co | Vehículos en proceso |
| Rosa Velasco, almacenista (alcance global) | rosa.velasco@revolucion-motors.com | Solicitudes de compra |
| Hernán Quintero, jefe de compras (alcance global) | hernan.quintero@revolucion-motors.com | Órdenes de compra, filtradas en Pendiente de aprobación |
| Camilo Duarte, gerencia general (alcance global) | camilo.duarte@revolucion-motors.com | Vehículos en proceso |
| Andrés Mejía, gerencia operativa (alcance global) | andres.mejia@revolucion-motors.com | Oferta económica y Configuración |
| Sofía Herrera, administración de acceso (alcance global) | sofia.herrera@revolucion-motors.com | Usuarios |

## Recorrido sugerido

1. Laura: "Nuevo ingreso" con la placa KGG655 (o una placa nueva para el caso de vehículo no registrado).
2. Valentina: en el vehículo KGG655 adjunte la orden de servicio y autorice el diagnóstico.
3. Valentina: "Cargar diagnóstico" en el vehículo ONK387 (habilitado para diagnóstico), con la foto de la hoja del mecánico; el jefe de taller solo consulta.
4. Valentina: en el vehículo OJY080 abra la orden de trabajo y agregue los trabajos y repuestos (la orden nace con el primero); en KYS390 registre el envío; en VZR820 registre la respuesta de la entidad.
5. Valentina: en ONK727 inicie la reparación; Juan registra la terminación de sus trabajos en CQY371.
6. Pedro: control de calidad en el ONK387 que está en control de calidad; Valentina decide "Marcar listo para entrega" o "Regresar a reparación".
7. Laura: "Entregar vehículo" en SLE010 y descargue el formato de salida.
8. Marta: consulte los vehículos de sus contratos y el historial de vehículos (KGG655).
9. Valentina: en KYS390 "Solicitar compra de INTERNO"; Rosa: cotiza la solicitud, y en ONK727 "Generar órdenes de compra" y "Enviar a aprobación"; Hernán: aprueba y registra el soporte del pago; Rosa: "Registrar recepción".
10. Valentina: "Saldos" en la bandeja, Vehículos, Oferta económica y los cargues masivos.
11. Andrés: maestras y datos de la entidad; Sofía: usuarios y permisos.

## Documentos que rigen el prototipo

Están en `docs/` y se listan en `CLAUDE.md`. Los requisitos que implementa están en el repositorio `revolucion-requirements`, en la versión de `requirements.lock`.
