# Atlas Quito

[Abrir el mapa](https://jayjayanton.github.io/atlas-quito/) · [Absorción inmobiliaria](https://jayjayanton.github.io/atlas-quito/#absorcion)

Visor público de proyectos inmobiliarios de Quito y sus valles. Permite filtrar el mapa y el inventario por sector, promotor, etapa y tipología, seguir los cambios publicados y exportar los resultados.

## Datos

El visor consulta el catálogo público de Atlas Quito sin enviar credenciales. Si el servicio no responde, utiliza la copia de respaldo de este repositorio del 12 de diciembre de 2026. Las notas de campo y las mediciones privadas quedan en el sistema de administración.

Los porcentajes del catálogo indican el avance declarado por el promotor en la fecha de consulta. Para calcular el ritmo de venta hacen falta dos cortes fechados de unidades vendidas con una oferta comparable. La pestaña Fuentes detalla la procedencia de cada grupo de registros.

## Desarrollo

Con Node.js 22.13 o posterior, ejecuta `npm install`, `npm run build` y `npm run preview`. Para publicar cambios al visor, incluye el archivo generado `assets/atlas.js` en el commit. GitHub Pages sirve la raíz de la rama main.
