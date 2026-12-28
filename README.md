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

## Referentes de mercado y aprovechamiento vertical

La sección de mercado permite seleccionar un centro (incluida una celda de aptitud), radio, promotor, etapa y dormitorios para contrastar los desarrollos georreferenciados del catálogo público. Distingue proyectos entregados, activos y otras etapas; la distancia es radial, no de recorrido. El mapa y las tablas incluyen precisión de ubicación, fuentes y fechas de los indicadores comerciales. Los registros VIS/VIP se excluyen inicialmente y pueden habilitarse.

Los porcentajes de venta publicados se conservan como observaciones fechadas; su complemento no equivale a disponibilidad actual. Solo se presenta una tasa de disponibilidad cuando existe un denominador explícito y comparable. El ritmo de venta requiere dos mediciones consistentes de ventas acumuladas; la desaparición de un anuncio no demuestra una venta.

El archivo `benchmark-data.json` aporta referentes arquitectónicos y ejemplos de unidades documentados en fuentes públicas, con nivel, tipología, superficie, espacios exteriores y precio anunciado cuando se encuentran publicados. La planta baja atribuida por un anuncio no verifica su cota respecto de la calle. El uso de subsuelos, la aprobación de áreas vendibles y las diferencias de precios por nivel no se deducen de los ejemplos. Las observaciones de anuncios no constituyen una muestra exhaustiva ni confirman stock vigente. El panel permite exportar las tablas de proyectos y unidades a CSV.

Pruebas conjuntas: `node --test suitability.test.mjs benchmark.test.mjs`.

## Benchmarking arquitectónico y distribución vertical

La guía «Cómo funciona» enlaza las etapas de análisis, presenta un ejemplo reproducible de Aquarela (Violette, 2 dormitorios) y la acción Restablecer filtros; la auditoría de cobertura está al final de la página. El ejemplo carga observaciones reales del catálogo, no registros ficticios de ventas.

[Consultar arquitectura](https://jayjayanton.github.io/atlas-quito/arquitectura.html), con acceso desde la navegación principal, las fichas de comparables y el perfil de terreno. La consulta admite etapa, proyecto, bloque, dormitorios y radio alrededor de un punto, además de filtros por planta baja, pisos superiores, niveles inferiores, sin nivel publicado y piso específico. Los conteos corresponden a anuncios en el alcance seleccionado, no unidades físicas o ventas; los anuncios sin nivel aparecen en el detalle y CSV, no en la distribución por piso. El filtro documental no altera el escenario de diseño. El comparativo de categorías calcula medias de precios pedidos por superficie anunciada y por construcción publicada, con tamaños de muestra. La absorción solo usa pares de cortes compatibles ingresados por usuario; normaliza a 30 días sobre la oferta inicial, evita dobles conteos y muestra una comparación emparejada PB–superiores por proyecto/bloque/tipología/fuente/período. Sin evidencia no se atribuye una velocidad de ventas. El perfil predial puede transferir el desnivel centro–calle y la altura de entrepiso, pero no presupone una cota de planta baja.

La tabla por nivel conserva las superficies anunciadas, la suma **parcial** de anuncios, medianas de área cubierta, exterior y precios por m² anunciado o por m² de construcción (denominadores distintos). Cuando falta superficie cubierta, la diferencia de área anunciada y exterior es un proxy identificado, no metraje certificado. Un anuncio tampoco acredita una cota respecto de la calle, disponibilidad vigente ni precio de cierre.

El escenario usa medianas del mismo nivel, luego del mismo bloque y tipología si falta evidencia del nivel, o supuestos explícitos del analista. Calcula área cubierta vendible y exterior preliminar por nivel, estimaciones de cotas relativas, precio de referencia, escenario de crecimiento y absorción mensual. El número de unidades y tasa tienen ajustes individuales por nivel. Las cifras iniciales de cuatro unidades por nivel, 5 % de oferta original por 30 días y crecimiento de precio cero son valores de demostración editables, no estadísticas de mercado. Puede usar un porcentaje publicado de proyecto/bloque dividido por un período ingresado o extrapolar una tasa histórica compatible del nivel, cada método etiquetado; ningún supuesto se mezcla con los cortes documentados.

El formulario de cortes por nivel acepta fuente, fecha, proyecto, bloque exacto y tipología, oferta original y ventas acumuladas. Solo dos cortes compatibles de la misma fuente, con denominador igual, ventas no decrecientes y fechas distintas permiten calcular ventas por 30 días y tasa como porcentaje de la oferta original. No se infiere venta por desaparición de anuncios. Los cortes aportados se guardan en el navegador, no en el catálogo público; exportación/importación JSON permite conservarlos. CSV separados para anuncios, agregados por nivel, cortes y escenarios llevan procedencia y denominadores, y el escenario se etiqueta explícitamente como no apto de etiqueta supervisada. Para modelos predictivos deben incorporarse más proyectos, cortes longitudinales, transacciones verificadas y características prediales; validar por tiempo y proyecto evitando fuga de datos.

Pruebas: `node --test *.test.mjs` (incluye `vertical.test.mjs`).

### Ampliación del cruce (28/12/2026)

La muestra documental contiene 474 anuncios de apartamentos con nivel nominal (18 iniciales + 456 nuevos) de 15 proyectos, y 66 anuncios adicionales sin nivel. La ampliación enlaza 12 catálogos comerciales con identificadores de proyectos del inventario, y conserva datos factuales de precio, superficie anunciada, dormitorios, balcón, terraza/jardín, identificador sintético de captura, fecha y fuente. La revisión consolidó siete coincidencias exactas y excluyó doce filas de oficinas, casas y locales. No representa 540 unidades físicas inequívocas ni inventario vigente. Qapital concentra 230 observaciones; analizar por proyecto y usar validación agrupada.

El cruce del inventario de 12/12/2026 clasifica las 211 referencias anunciadas de Romero y Pazmiño como viviendas unifamiliares (cinco proyectos), basándose en sus fichas oficiales. Las 5.308 tipologías se mantienen como registros agregados, 5.142 VIS/VIP con tipo físico no confirmado. Exportaciones separadas: tipologías, referencias, anuncios completos con/sin nivel y auditoría de fuentes. Los registros agregados no se convierten en apartamentos ni se asignan a pisos artificiales. El conjunto de anuncios incluye precios pedidos, no transacciones.

Las áreas del portal no tienen definición homogénea de superficie cubierta o total. Se usa construcción explícitamente anunciada en la tabla documental; el usuario puede elegir un supuesto de área cubierta/total para el escenario, con base registrada en el CSV. Si falta construcción no se deduce de área anunciada menos exterior sin dicho supuesto. La estimación del precio por unidad usa la mediana de área anunciada del referente salvo interpretación explícita. Qapital conserva el punto original del catálogo y utiliza en los comparables de Aptitud/Arquitectura un punto comercial aproximado revisado, respaldado por la ubicación indicada en la ficha oficial. No modifica el mapa principal ni verifica el predio.

Pruebas adicionales: `crossref.test.mjs`, exportaciones CSV y pruebas de navegador.

## Entorno predial × PredioAI

`entorno.html` accepts a WGS84 reference point and optional basic floor count using a URL fragment (`#lat=…&lon=…&base=3`); the IRM and owner are never posted to Atlas. Distances use the geodesic spherical reference-point convention with cumulative 500 m / 2 km / 5 km rings. The reviewed source facts live in `precedent-evidence.json` and are joined with `inventory.json` and `benchmark-data.json` by explicit catalogue IDs. Registration rows, phases, advertisements and verified project identities remain distinct. The PUGS point snapshot is screening evidence, not a parcel-level license. Update reviewed facts with a source, date, location basis, floor basis and construction-status evidence; don't infer floor counts from unit labels or duplicate registrations.
