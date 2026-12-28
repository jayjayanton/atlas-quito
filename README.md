# Atlas Quito

[Abrir el mapa](https://jayjayanton.github.io/atlas-quito/) · [Absorción inmobiliaria](https://jayjayanton.github.io/atlas-quito/#absorcion)

Visor público de proyectos inmobiliarios de Quito y sus valles. Permite filtrar el mapa y el inventario por sector, promotor, etapa y tipología, seguir los cambios publicados y exportar los resultados.

## Datos

El visor consulta el catálogo público de Atlas Quito sin enviar credenciales. Si el servicio no responde, utiliza la copia de respaldo de este repositorio del 12 de diciembre de 2026. Las notas de campo y las mediciones privadas quedan en el sistema de administración.

Los porcentajes del catálogo indican el avance declarado por el promotor en la fecha de consulta. Para calcular el ritmo de venta hacen falta dos cortes fechados de unidades vendidas con una oferta comparable. La pestaña Fuentes detalla la procedencia de cada grupo de registros.

## Desarrollo

Con Node.js 22.13 o posterior, ejecuta `npm install`, `npm run build` y `npm run preview`. Para publicar cambios al visor, incluye el archivo generado `assets/atlas.js` en el commit. GitHub Pages sirve la raíz de la rama main.

## Aptitud territorial y aprovechamiento preliminar
[Consultar aptitud](https://jayjayanton.github.io/atlas-quito/aptitud.html). Módulo exploratorio complementario al inventario y a la absorción. Se elige un proyecto de la copia pública, una coordenada o el centro del mapa; se consulta OpenStreetMap a través de Overpass para comparar centros de celdas de 500 m dentro de un radio. Pesos relativos de vías principales, escuelas, hospitales, centros comerciales, centros urbanos y turismo; por defecto vías, escuelas y hospitales pesan lo mismo. La proximidad a vías se calcula a segmentos (no vértices), y los conteos de escuelas/hospitales se normalizan por el máximo de esa misma malla. Las demás distancias decrecen linealmente hasta el umbral del escenario. Los datos OSM y fecha de consulta se incluyen en CSV. No se identifica terreno disponible, demanda observada, rutas reales ni edificabilidad. Si Overpass no responde o entrega un resultado incompleto, no se muestra un puntaje.

La sección de topografía usa cotas ingresadas por el usuario en un mismo datum (calle, frente, centro y fondo), calcula media aritmética de tres cotas relativas, desnivel, pendiente longitudinal y perfil. La altura de entrepiso sirve solo para expresar el desnivel en unidades de nivel; no calcula aprobación. El escenario de áreas usa número **supuesto** de subniveles, superficie bruta, eficiencia vendible, área base y precio del suelo; no incluye costos de obra ni verifica permisos. Se enlazan las reglas técnicas municipales y el PUGS. Es necesario contar con levantamiento de precisión para un análisis predial, verificar IRM, COS y demás condiciones y revisar cada frente por separado si existen varias vías.

Pruebas: `node --test suitability.test.mjs`. El módulo estático usa Leaflet local y no requiere nuevos paquetes. El botón del visor principal se construye con `npm run build`.
