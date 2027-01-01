# Manual de Tsuriai

[English](manual.en.md)

## Antes de empezar

Tsuriai calcula estructuras en 2D y en 3D: vigas, pórticos, celosías y edificios con losas y muros. Funciona en el navegador. No hay que instalar nada y tu modelo no sale de tu ordenador.

> **Uso docente.** Sirve para aprender y para comprobar ejercicios. No vale para calcular estructuras que se vayan a construir.

Este manual también está dentro del programa: pulsa **F1**. Se abre por el apartado de lo que estás haciendo y puedes seguir trabajando con él a la vista.

## Tu primera viga

Una viga de 6 m con 10 kN/m. Son cinco minutos y ves todo el recorrido.

![La viga ya calculada, con su diagrama de momentos](img/es-viga.webp)

1. Pulsa **Nuevo**, elige **En blanco** en el plano (2D) y acepta. La herramienta **Barra** ya está elegida.
2. Haz clic en un punto de la cuadrícula, mueve el ratón hacia la derecha hasta que marque **6 m** y haz clic otra vez. Pulsa **Esc** para terminar.
3. Pulsa **Apoyo**. Arriba, elige el triángulo (**Articulado**) y haz clic en el extremo izquierdo. Elige el triángulo con ruedas (**Carrito**) y haz clic en el derecho.
4. Pulsa **Repartida**, deja 10 kN/m hacia abajo y haz clic en la barra.
5. Pulsa **Ejecutar** o **F5**.

Tiene que salir:

| Resultado | Valor | A mano |
| --- | --- | --- |
| Reacción en cada apoyo | 30 kN | q·L/2 |
| Momento máximo, en el centro | 45 kN·m | q·L²/8 |
| Flecha en el centro (IPE 300) | 9,88 mm | 5·q·L⁴/384·E·I, más un poco por el cortante |

Pasa el ratón por la barra y verás los esfuerzos y la flecha de cada punto. Para leer el cálculo entero, pulsa **Resolución**, el botón de la hoja con una δ.

## La ventana

![Partes de la ventana](img/es-ventana.webp)

- **Barras de herramientas**, arriba: la primera tiene los archivos, **Ejecutar** y las vistas de resultados; la segunda, lo que sirve para dibujar, cargar y definir. Deja el ratón sobre un botón y verás su nombre. Si prefieres leerlos, marca **Ver > Texto en los botones**.
- **Pestañas**, abajo: Modelo, Combinaciones, Hormigón y Memoria. En el móvil hay una por cada paso, y cada una enseña sus herramientas.
- **Barra de opciones**, bajo las herramientas: lo que va a poner la herramienta que tienes en la mano, como el valor de una carga.
- **Modelo**, a la izquierda: un árbol con hipótesis, combinaciones, secciones, losas y forjados. Con un clic eliges qué se ve; con doble clic, lo editas. Pulsa una sección y se seleccionan todas sus barras.
- **Dos ventanas de dibujo**: cada una enseña lo que elijas en su cabecera. La de la cabecera azul es la activa, y es la que cambia al pulsar un resultado. El botón del cuadrado la amplía, y el de la cámara guarda una imagen.
- **Propiedades**, a la derecha: los datos de lo que tengas seleccionado.
- **Tablas**, abajo: resultados en números. La primera pestaña, **Salida**, es el registro de cada cálculo.

Los paneles cambian de tamaño si arrastras su borde. En **Ver** puedes elegir qué se dibuja y poner el fondo oscuro.

Si no encuentras algo, pulsa **Ctrl + K** y escribe lo que quieres hacer.

## Dibujar el modelo

**Barras.** Con **Barra**, cada clic pone un punto y la siguiente barra sale del último. Termina con **Esc**. Los puntos caen en la cuadrícula, y su paso se cambia abajo, en **Cuadrícula**. Si haces clic en mitad de una barra, se crea ahí un nudo y queda unida.

Dos barras que se cruzan sin nudo en el cruce **no están unidas**. Para unirlas, haz clic en el cruce al dibujar la segunda.

**Seleccionar.** Clic en un nudo o en una barra. Con **Mayús** añades más. Si arrastras desde un sitio vacío, haces un recuadro. También puedes arrastrar un nudo para moverlo, o escribir sus coordenadas en Propiedades.

**Apoyos.** Elige uno de los habituales o marca tú qué coacciona: X, Y y giro en 2D; los tres movimientos y los tres giros en 3D. En Propiedades se puede inclinar.

**Rótulas.** Clic en un nudo para articular todas las barras que llegan a él. Para soltar solo una, selecciona la barra y marca **Rótula en A** o **en B**.

**Secciones.** En **Secciones** añades perfiles IPE, HEA y HEB, rectángulos, tubos, cajones o una con tus propios valores. Para cambiar la de una barra, selecciónala y elige otra en Propiedades. Si seleccionas varias, cambian todas.

**Tirantes.** Marca **Solo trabaja a tracción** en Propiedades de la barra. Si se comprime, se afloja, y el programa vuelve a resolver sin ella hasta que todo cuadra. Las que quedan flojas se ven a trazos.

**Replicar.** Selecciona unas barras y pulsa **Replicar** para copiarlas con sus apoyos y cargas.

**Desde un plano.** En **Archivo > Importar DXF** se leen líneas y polilíneas, hasta 300. Los arcos y los textos se dejan fuera.

## Trabajar en 3D

Empieza con **Nuevo**, en el espacio (3D), o convierte un modelo plano con **Pasar a 3D**.

![Un edificio en 3D con las tensiones en color](img/es-tensiones.webp)

- **Girar:** arrastra con el botón derecho. **Desplazar:** con el botón central. **Acercar:** con la rueda. En el móvil, un dedo gira y dos acercan y desplazan.
- **Cubo:** pulsa una cara para ver el modelo de frente, desde arriba o de lado. La casa vuelve a la vista en perspectiva.
- **Plano de trabajo:** al dibujar, los puntos caen en este plano. Elige XY, XZ o YZ y su posición. Con **−** y **+** saltas de un nivel al siguiente.
- **Del plano al espacio:** dibuja un pórtico, selecciónalo todo con **Ctrl + A** y pulsa **Replicar**. Con una separación en Z y **Unir cada nudo con su copia** se crean también las vigas transversales.
- **Forjados rígidos:** en **Forjados** marcas los niveles cuyos nudos se mueven en horizontal como un solo cuerpo. Úsalo cuando haya una losa que ate las vigas. También sirve en 2D.
- **Giro de la sección:** en Propiedades de la barra, para tumbar un perfil.
- **Barras o líneas:** el último botón junto al cubo cambia entre perfiles en volumen y líneas.

En barras horizontales, el canto de la sección queda en vertical.

### Losas y muros

![Un edificio con losas y muros, con los momentos de las losas en color](img/es-losas.webp)

- **Dibujar:** con **Losa o muro**, haz clic en tres o cuatro esquinas. Si es horizontal será una losa, y si no, un muro. Con tres esquinas, termina con **Intro** o con un clic en la primera.
- **De golpe:** si ya tienes las vigas, elige el plano XZ a la altura de la planta y pulsa **Rellenar las crujías**. Hace una losa en cada hueco de tres o cuatro lados.
- **Tipos:** en **Tipos de losa y muro** pones el espesor y el material.
- **Cargas:** **Carga en losa** añade kN/m² donde haces clic. En Propiedades puedes dar un valor abajo y otro arriba, para el empuje de tierras o de agua. La carga perpendicular positiva va hacia +Z en los muros paralelos a X, y hacia +X en los paralelos a Z.
- **Apoyos:** en Propiedades eliges el de cada lado: libre, apoyado o empotrado. Para una losa sobre el terreno, escribe el **balasto**.
- **Vigas de cuelgue:** al rellenar una planta, **Colgar las vigas** las baja a su sitio. Las de hormigón quedan a ras con la losa por arriba, y las metálicas, por debajo. En Propiedades de la barra lo cambias en **Respecto a la losa**.
- **Huecos:** puertas y ventanas en muros, y pasos en losas, solo en piezas de cuatro lados.

Todo lo que se toca queda unido: las vigas que pasan por debajo de una losa, los muros que llegan a ella y las barras que terminan en su borde. No hace falta que coincidan las esquinas.

El programa los divide en elementos finitos. Cambia su tamaño en **Elementos de hasta**: con piezas más pequeñas el resultado es más exacto y tarda más. Repite el cálculo con la mitad y mira si cambia.

## Cargas y combinaciones

**Poner cargas.** Elige **Fuerza**, **Repartida** o **Momento**, escribe el valor y haz clic. Una fuerza va en un nudo o en cualquier punto de una barra. Van a la hipótesis que esté elegida.

**Afinar.** Selecciona la barra y cambia en Propiedades el valor en cada extremo, la dirección o la posición. Ahí también está **Temperatura**: el cambio medio y la diferencia entre la cara de abajo y la de arriba.

**Muelles y asientos.** Están en Propiedades del nudo. El muelle va en las direcciones libres, y el asiento, en las coaccionadas.

**Hipótesis.** Separa las cargas por su origen: permanente, uso, viento. En **Hipótesis**, escribe 1 en **Peso propio** en la que deba llevarlo.

### Combinaciones

Las defines tú, en la pestaña **Combinaciones**. Un modelo nuevo no trae ninguna, y mientras no las haya los resultados se ven por hipótesis.

![El apartado de combinaciones](img/es-combinaciones.webp)

- Cada fila es una combinación y cada columna, una hipótesis. Pulsa **Nueva combinación** y escribe los coeficientes; una casilla vacía vale 0.
- El nombre es opcional. Sin nombre, se llama como su suma: «1,2 G + 1,6 Q».
- Con **Intro** bajas de fila. También puedes pegar un bloque de una hoja de cálculo.
- **En la envolvente** decide si esa combinación cuenta en el máximo y el mínimo. La **Envolvente** aparece cuando hay dos o más marcadas.

**Generar con mis coeficientes** monta muchas de una vez. Di si cada hipótesis es permanente o variable, escribe tus γ y ψ, y elige ELU, ELS característica, frecuente o cuasipermanente. Las casillas vienen vacías y el programa recuerda las tuyas para la próxima. Si pides ELU y ELS a la vez, las de ELS quedan fuera de la envolvente. Si dos cargas no pueden actuar juntas, como el viento de un lado y del otro, dales la misma letra en **Grupo**.

**Sobrecarga alterna**, en la ventana **Hipótesis**, reparte una carga en dos hipótesis, con un vano cargado y el siguiente no, y cambia las placas de una planta a otra. Cada combinación tuya que la tenga pasa a ser tres.

El programa no aplica ninguna norma. Repasa la lista y borra las combinaciones que no tengan sentido.

Arriba, en **Resultados de**, eliges qué hipótesis o combinación estás viendo.

### Sismo

![La ventana del sismo, con el espectro y los modos de la estructura](img/es-sismo.webp)

En **Sismo** añades un terremoto en X o en Z. Cada uno es una hipótesis más.

- **Espectro.** Elige la forma de la EN 1998-1, de cálculo o elástica, y escribe sus números, o pega tu propia tabla de periodos y aceleraciones. **Rellenar el terreno con** pone S y los periodos recomendados de esa norma; tu anejo nacional puede dar otros.
- **Masa.** Di qué parte de cada hipótesis tiene masa, por ejemplo 1 de la permanente y 0,3 del uso. Cuenta lo que empuja hacia abajo. Se concentra en los nudos y solo se mueve en horizontal.
- **Excentricidad.** Con forjados rígidos en 3D, gira cada planta con su fuerza por ese tanto por ciento de su ancho. Es la excentricidad accidental.
- **Suma de modos.** CQC tiene en cuenta que dos modos parecidos van a la vez. SRSS los toma por separado.

**Con un acelerograma.** En **Tipo**, elige **Acelerograma** para calcular el terremoto en el tiempo:

- **Abrir un archivo** lee los de PEER (.AT2), ESM (.ASC) y K-NET. También vale un texto con una columna de aceleraciones, o dos con el tiempo y la aceleración.
- **Crear uno artificial** genera un registro cuyo espectro sigue el elástico de la EN 1998-1 con tus valores. Cada vez que lo pulsas sale otro distinto.
- **Multiplicar por** sirve para escalarlo.

A las combinaciones van los máximos de todo el registro. El programa no sabe cuántos registros pide tu norma: añade un sismo por cada uno.

Tras ejecutar, el registro da la masa, el periodo principal y el cortante basal. La tabla **Deriva** da lo que se inclina cada planta, y ya lleva multiplicado el sismo por q. La tabla **Modos del sismo** dice cuánta masa mueve cada modo, y en **Vibración** puedes verlos moverse.

Un sismo da valores máximos sin signo. Por eso cada resultado sale con dos curvas, una sumando el sismo y otra restándolo, y las comprobaciones prueban los signos. En las combinaciones, dale 1 al sismo de una dirección y el coeficiente que quieras al de la otra, por ejemplo 0,3.

Los tirantes en cruz se cuentan de dos en dos: uno se afloja y el otro se lleva toda la fuerza. Con el espectro de cálculo, los movimientos salen divididos por q. En segundo orden, el sismo se suma calculado en primer orden.

## Análisis

Pulsa **Ejecutar** o **F5**. Si cambias algo que afecta al cálculo, los resultados se retiran hasta que vuelvas a ejecutar. Con **Instantáneo** se calcula solo a cada cambio.

- **Cortante (Timoshenko):** cuenta la deformación por cortante. Viene activado y se nota en barras cortas y de mucho canto.
- **Inextensible:** desprecia el alargamiento de las barras que flectan, como en muchos ejercicios a mano.
- **Segundo orden (P-Delta):** plantea el equilibrio en la estructura ya deformada.

### Revisar el modelo

**Resultados > Revisar el modelo** busca los errores de dibujo más corrientes: nudos que casi se tocan, barras repetidas, que se cruzan o que pasan por un nudo sin unirse, y nudos sueltos. **Ver** los selecciona y **Corregir** los arregla; se puede deshacer. También avisa de hipótesis sin cargas, del peso propio que falta o cuenta dos veces y de las mallas bastas.

Al ejecutar, el registro te avisa si encuentra alguno.

### Segundo orden

Úsalo cuando la estructura sea esbelta o esté muy comprimida. Una buena pista es **Pandeo**: si el factor es menor que 10, conviene activarlo.

- **Desplome, 1 / …** inclina toda la estructura en la dirección que elijas. Con 200, un pilar de 4 m se desploma 2 cm.
- **Curvatura, 1 / …** arquea las barras comprimidas.
- Con 0 no hay imperfección.

El registro dice cuánto crecen los momentos respecto al primer orden. Si aparece **Pandea con estas cargas**, la estructura no las aguanta: rigidízala o baja las cargas. En segundo orden las hipótesis no se pueden sumar, así que mira siempre las combinaciones.

### Si es un mecanismo

Le faltan apoyos o le sobran rótulas. En Propiedades, sin nada seleccionado, pulsa **Ver cómo se mueve** y verás por dónde se escapa.

## Resultados

**Diagramas.** Axil, cortante, flector, torsor y deformada. En 3D hay cortante y flector en las dos direcciones de la sección. Debajo del dibujo están el máximo y el mínimo, y en qué barra.

**Tensiones.** σ = N/A ± M·y/I en cada punto, en color sobre la barra. En 3D, azul es tracción y rojo, compresión. En 2D se ve el mayor valor, sin signo.

**Línea de influencia.** Elige una reacción, un esfuerzo o un movimiento, y dónde. La curva dice cuánto vale cuando una carga de 1 kN está en cada punto del camino.

**Tren de cargas.** El vehículo recorre las barras horizontales, o las que marques con **Camino del tren**. **Mover** lo pone en marcha y **Peor posición** busca el máximo. **Crear hipótesis** guarda esa posición como cargas normales. En **Editar** puedes escribir tus propios ejes.

![Un tren cruza un viaducto](img/es-tren.webp)

**Pandeo.** El factor por el que habría que multiplicar las cargas para que pandee, y la forma en que lo haría. También con losas y muros.

**Losas y muros.** Esta vista pinta sobre cada pieza el resultado que elijas:

- **Flecha**, y **presión en el terreno** si la losa apoya en él. El terreno empuja pero no tira: donde sale 0, la losa se ha levantado.
- **Momentos m₁, m₂ y m₁₂**, en kN·m por metro. En una losa, m₁ flecta en la dirección X y m₂ en la Z. En un muro, m₁ es horizontal y m₂ vertical. Son positivos si traccionan la cara inferior.
- **Cortantes v₁ y v₂**, su **aprovechamiento** si has escrito los datos de la comprobación, y los esfuerzos en su plano **n₁, n₂ y n₁₂**, en kN por metro. En un muro, n₂ es la carga que baja.
- **Para armar:** el momento que tiene que resistir la armadura de cada cara y dirección, con el torsor incluido. Si escribes fcd, fyd y la distancia a la cara en los tipos, también los cm² por metro, solo a flexión.

En **En** eliges si se pintan todos, solo las losas, solo los muros o lo seleccionado. Deja el ratón encima y verás todos los valores de ese punto.

> Justo donde un pilar toca la losa, el momento crece cuanto más fina es la malla, porque el pilar se une en un punto. Lee el valor en la cara del pilar.

**Vigas de cuelgue.** Viga y losa trabajan juntas, como una T, así que la viga lleva también tracción. Su flector y su axil son los de la viga sola: compruébala con los dos a la vez. En una viga metálica esto supone que está conectada a la losa.

**Vibración.** Frecuencias propias y sus formas. En **Masa** eliges si cuentan solo las barras o también las cargas de una hipótesis.

**Sismo en el tiempo.**

![Un edificio moviéndose durante un terremoto, con la gráfica de su movimiento](img/es-tiempo.webp)

Aparece si algún sismo tiene acelerograma. **Mover** reproduce el terremoto a su velocidad real y la gráfica marca el instante. Elige qué se dibuja: el movimiento o la aceleración de un nudo, o el cortante en la base. **Ir al máximo** salta al peor momento. La tabla **Sismo en el tiempo** tiene los números y se puede guardar en CSV.

**Rótulas plásticas (pushover).**

![Un pórtico empujado hasta el colapso, con las rótulas numeradas y la curva de capacidad](img/es-pushover.webp)

Unas cargas se quedan y otras crecen hasta que la estructura se cae. Se define en **Definir > Rótulas plásticas (pushover)**:

- **Las que se quedan:** una hipótesis o una combinación, por ejemplo las cargas que hay durante un terremoto.
- **Lo que crece:** las cargas de una hipótesis, o un empuje lateral con la forma del modo principal o proporcional a la masa.
- **Momento plástico:** sale de los materiales de cada sección y baja con el axil. También puedes escribirlo tú, como en los ejercicios de cálculo plástico.
- **Comparar con:** con un sismo definido, busca el movimiento que pediría, con el método N2 de la EN 1998-1.

Los círculos son las rótulas, con el orden en que se abren. Cuanto más rojas, más han girado. **Mover** repite el proceso desde el principio y **Ir al máximo** salta a la mayor carga. La tabla **Rótulas plásticas** dice dónde se abre cada una y con qué carga.

Una rótula puede abrirse en cualquier punto de una barra, no solo en sus extremos. El programa no comprueba si la sección puede girar tanto: mira el giro final en la tabla.

**Tablas.** Pulsa una fila y se selecciona su barra o su nudo. **Copiar** la lleva a una hoja de cálculo y **CSV** la guarda.

## Hormigón y acero

![Ventana de la sección de hormigón](img/es-hormigon.webp)

**Crear una sección.** En **Hormigón > Nueva sección**, elige si va en masa, armada o pretensada, y la forma. Escribe los materiales con sus coeficientes y las filas de barras. El dibujo cambia mientras escribes, y puedes arrastrar las filas de barras y los bordes. Al aceptar, la sección queda en la lista para dársela a las barras.

**Leer los resultados.** En **Esfuerzos** eliges una barra ya calculada o escribes los tuyos.

| Pestaña | Qué da |
| --- | --- |
| Resistencia | Diagrama N–M, aprovechamiento, armadura necesaria y cortante |
| Servicio | Si está fisurada y las tensiones. Usa esfuerzos sin mayorar |
| Momento-curvatura | Fisuración, plastificación y rotura |
| Pilar esbelto | Esbeltez, su límite y el momento de primer orden que admite |
| Propiedades | Área, inercias, cuantía y peso |

**Aprovechamiento** es lo que se pide entre lo que resiste. Por encima de 1, no cumple.

**Comprobar toda la estructura.** Pulsa **Comprobar** y cada barra sale en color según su aprovechamiento. Con la envolvente se comprueban todas las combinaciones. **Tabla** da el detalle.

**Pilares esbeltos.** Si una barra pasa de la esbeltez límite, el programa avisa. Tienes dos caminos: calcular en segundo orden, o usar la pestaña **Pilar esbelto** con su longitud de pandeo. No uses los dos a la vez, porque contarías el efecto dos veces.

**Pretensado.** Escribe la tensión de los tendones **después de las pérdidas**: el programa no las calcula. Al aceptar se crea la hipótesis **Pretensado (P)**, que añades a tus combinaciones con el coeficiente que quieras. El trazado se da en Propiedades de cada barra: cuánto suben los tendones en los extremos y en el centro. En los diagramas se ven solo los esfuerzos hiperestáticos del pretensado; la comprobación cuenta también los isostáticos.

### Armado de vigas

![Armadura necesaria a lo largo de las vigas de un pórtico de hormigón](img/es-armado.webp)

La vista **Armadura necesaria** dibuja, a lo largo de cada viga, los cm² que hacen falta abajo y arriba. La tabla **Armado de vigas** lo resume por zonas, con una propuesta de barras, los cercos y los mínimos de la norma. Con una sola hipótesis o combinación da también la flecha fisurada y el ancho de fisura de la sección que tienes puesta: elige una combinación de servicio y pon la fluencia en la sección.

### Acero

En **Definir > Comprobación de acero** escribes γM0, γM1 y el límite elástico de cada sección. **Rellenar con** pone el valor nominal de los aceros S235 a S460. Después, la vista **Comprobación** colorea cada barra y la tabla **Acero** da el detalle:

- **Resistencia:** axil, los dos flectores y cortante a la vez, en todos los puntos, según la clase de la sección.
- **Pandeo:** en los dos ejes y lateral, con la interacción del método 2 del anexo B.
- **Longitudes de pandeo:** son la de la barra por un coeficiente β, que cambias en sus Propiedades. Si un pilar está dibujado en varios tramos, súbelo para que valga la altura entera.
- **C₁:** vale 1, que queda del lado de la seguridad. Con un flector que cambia mucho a lo largo de la barra puedes subirlo.

Por encima de 1, la barra no cumple.

**Elegir los perfiles.** En la misma ventana, **Elegir los más ligeros** cambia cada sección por el perfil más ligero que cumple. Puedes limitar también la flecha de las barras y la deriva de las plantas, y dejar que busque en todas las series.

### Uniones

![Una chapa frontal dibujada a escala, con lo que resiste cada fila de tornillos](img/es-uniones.webp)

En **Definir > Uniones de acero** hay dos tipos: la **chapa frontal**, que une una viga con el ala de un pilar, y la **placa de anclaje** del pie de un pilar. Añade una, ponla **En todas las vigas de esta sección** o **En todos los pies de pilar**, y ejecuta.

- **Buscar la más ligera** prueba tornillos, espesores y filas hasta encontrar la que menos acero gasta de las que cumplen.
- La ventana dice cuánto resiste cada fila de tornillos y qué la limita.
- La tabla **Uniones** da el momento y el cortante que resiste cada extremo, su rigidez inicial y si es rígida, semirrígida o articulada.

### Cortante y punzonamiento de losas

![Los perímetros de punzonamiento de cada pilar, en color](img/es-punzonamiento.webp)

Comprueba los pilares que sostienen una losa sin vigas ni muros. En **Definir > Cortante y punzonamiento** escribes γc, el hormigón, la distancia de las barras a la cara y la armadura que hay junto al pilar en cada dirección. También eliges cómo contar los momentos: con los del cálculo o con los valores fijos de la norma.

La vista **Comprobación** pinta el perímetro de cada pilar sobre su losa, descontando bordes y huecos. En la tabla **Punzonamiento** está el detalle:

- **Cumple:** la losa resiste sola.
- **Necesita armadura:** la que sale en Asw/sr, repartida hasta el perímetro exterior de la tabla.
- **Falta canto:** ni con armadura. Pon más espesor o un pilar mayor.

En una losa sobre el terreno, resta la presión del suelo bajo el perímetro y mira también los perímetros más cercanos al pilar.

Con los mismos datos comprueba el **cortante** sin cercos en toda la losa. Lo ves en la vista **Losas y muros**, en **Aprovechamiento a cortante**, y en la tabla **Cortante en losas**. No mira lo que queda a menos de un canto útil de un apoyo. En el extremo de un muro el cortante se concentra: afina ahí la malla.

### Cimentación

- **Zapatas:** en **Definir > Zapatas** escribes la presión que admite el terreno, el rozamiento y los materiales. Cada apoyo lleva su tipo de zapata, que también se elige en las propiedades del nudo.
- **Dimensionar** busca la zapata cuadrada más pequeña que cumple con el resultado elegido. **Dimensionar una por cada apoyo** lo hace con todos.
- **Vigas de cimentación y pilotes:** en las propiedades de la barra, en **Sobre el terreno**, escribe el módulo de balasto y el ancho. El terreno empuja pero no tira, así que la viga puede despegarse. Si la barra es vertical funciona como un pilote con el terreno a los lados.

La vista **Comprobación** colorea cada zapata y la tabla **Zapatas** da la presión, el deslizamiento, el cortante, el punzonamiento y la armadura en cada dirección. La tabla **Terreno** da la presión y el asiento de las vigas flotantes.

![Un edificio con sus zapatas, coloreadas por su aprovechamiento](img/es-zapatas.webp)

## Resolución y memoria

**Resolución** desarrolla el cálculo a mano por el método de las fuerzas con trabajos virtuales: estructura isostática, un diagrama por incógnita, coeficientes δ, ecuaciones y leyes de esfuerzos. Puedes elegir qué enlaces se sueltan y ver que el resultado no cambia. Es de primer orden y para una hipótesis o una combinación, no para la envolvente.

**Memoria de cálculo** (**Ctrl + P**) reúne datos, secciones, cargas, combinaciones, reacciones, diagramas, tablas y comprobación del hormigón. Pulsa **Imprimir** y elige «Guardar como PDF» si la quieres en un archivo.

![Memoria de cálculo](img/es-memoria.webp)

## Guardar y compartir

- **Guardar** (**Ctrl + S**) descarga un archivo `.tsuriai.json`. **Abrir** (**Ctrl + O**) lo recupera.
- El último modelo se queda en tu navegador y sigue ahí al volver. No cuentes solo con eso: si borras los datos del navegador, se pierde.
- **Copiar enlace** da una dirección que lleva dentro el modelo entero. Quien la abra lo verá igual. Si el modelo es muy grande, usa **Guardar**.

### Intercambio con otros programas

- **Archivo > Exportar a OpenSees (Python)** escribe un programa de Python que calcula la misma estructura con OpenSees y dice cuánto se aparta de Tsuriai. Para usarlo: `pip install openseespy` y ejecuta el archivo. Sirve también para seguir allí con lo que aquí no hay.
- **Archivo > Exportar IFC (BIM)** guarda la estructura en IFC4: vigas, pilares, losas, muros y zapatas, cada uno con su sección, su material y su planta. Lo abren Revit, ArchiCAD, Tekla o los visores de IFC.
- **Archivo > Importar IFC (BIM)** lee las vigas, los pilares, las losas y los muros de un archivo IFC2x3 o IFC4. Como en un modelo BIM las vigas acaban en la cara del pilar, las lleva hasta su eje.

Después de importar, revisa los apoyos, las articulaciones y las secciones, y añade las cargas: un IFC no las trae. Lo que no se puede leer se cuenta en la ventana antes de aceptar.

La tabla **Mediciones** suma piezas, metros, volumen, peso y superficie de cada sección.

## Unidades y signos

Todo va en metros, kN y °C; las secciones, en centímetros; los perfiles y las barras de armado, en milímetros.

- **Axil:** positivo si tracciona.
- **Flector:** se dibuja siempre en el lado traccionado. En 2D es positivo si tracciona la cara de abajo.
- **Cortante:** es la derivada del flector a lo largo de la barra.
- **Ejes:** X a la derecha, Y hacia arriba y Z hacia ti.
- Las barras se nombran por sus nudos: **AB** va de A a B, y su x se mide desde A.

## Teclas

| Tecla | Qué hace |
| --- | --- |
| F1 | Abrir o cerrar este manual |
| F5 | Ejecutar |
| Ctrl + K | Buscar una orden |
| Ctrl + P | Memoria de cálculo |
| B | Dibujar barras |
| Esc | Volver a seleccionar |
| F | Encajar el modelo en la ventana |
| Supr | Borrar la selección |
| Ctrl + Z, Ctrl + Y | Deshacer y rehacer |
| Ctrl + A | Seleccionar todo |
| Ctrl + S, Ctrl + O | Guardar y abrir |

## Si algo no sale

| Qué pasa | Qué hacer |
| --- | --- |
| «Sin resultados» | Pulsa **F5**. Al cambiar el modelo, los resultados se retiran |
| «Sin apoyos» o «Mecanismo» | Faltan apoyos o sobran rótulas. Mira **Ver cómo se mueve** |
| Dos barras que se cruzan no trabajan juntas | No hay nudo en el cruce. Ponlo con **Resultados > Revisar el modelo** |
| No deja poner un momento en un nudo | Es una rótula. Pon el momento en el extremo de una barra |
| «El plano de trabajo se ve de canto» | Gira la vista o elige otro plano |
| El tren dice que no hay camino | Marca **Camino del tren** en las barras por las que pasa |
| El peso no cuenta | Escribe 1 en **Peso propio** en una hipótesis |
| El 3D sale con líneas | Pulsa el último botón junto al cubo |

¿Un número que no cuadra? Abre una [incidencia en GitHub](https://github.com/Tsubakikamado/tsuriai/issues) y pega el enlace de tu modelo.

## Lo que no hace

- No hay cables ni barras curvas o de sección variable. Un forjado rígido une los nudos en horizontal, pero no pesa ni flecta.
- Con losas o muros no hay tren ni resolución a mano. El pandeo y el segundo orden sí los cuentan. El punzonamiento solo se comprueba en los pilares, no en los extremos de los muros.
- En estructuras en 3D de más de 40 nudos, los modos de vibración llevan los pesos a los nudos y al centro de cada barra.
- En sismo no hay componente vertical. Con acelerograma, la estructura sigue siendo elástica: no hay rótulas plásticas ni amortiguadores (para plastificar está el pushover), y cada sismo mueve el suelo en una sola dirección.
- Con barras sobre el terreno no hay pandeo, tren, pushover ni resolución a mano. En sismo, sus esfuerzos se dan solo en los extremos de cada barra: divídela si es larga. No se calculan los asientos de las zapatas.
- El pushover no vale con losas ni muros, y empuja en una sola dirección cada vez.
- Fuera del pushover, el material es elástico y los giros, pequeños. No hay flexotorsión ni alabeo en la torsión.
- No aplica ninguna norma por ti. Comprueba el hormigón y el acero con las leyes de EN 1992-1-1:2004 y EN 1993-1-1:2005, y con tus coeficientes. La madera y el aluminio no se comprueban.
- En hormigón no comprueba torsión ni cortante lateral, y no calcula las pérdidas del pretensado.
- En acero no comprueba torsión, abolladura del alma por cortante ni cargas concentradas. Las uniones son solo de chapa frontal al ala del pilar y de placa de anclaje, y su rigidez no cambia el cálculo.
