# 6. Recursos, vencimiento y auto-apagado

## Recursos y cuotas

Cada proyecto tiene un límite de recursos, su **cuota**. Así ningún proyecto puede acaparar el cluster y dejar sin espacio a los demás.

En la página del proyecto, la tarjeta **Recursos del proyecto** muestra cuánto se está usando de cada cosa:

| Recurso | Qué cuenta | Cuota por defecto |
|---|---|---|
| **CPU** | La suma de los límites de CPU de todas las réplicas | 4 núcleos |
| **Memoria** | La suma de los límites de memoria | 4 GiB |
| **Disco** | El espacio pedido por las bases de datos | 10 GiB |
| **Réplicas** | La cantidad de contenedores corriendo, incluidas las bases | 20 |

![Recursos de un proyecto](imagenes/07-proyecto.png)

Las barras se ponen amarillas al pasar el 70 % y rojas al pasar el 90 %.

### Límites de cada contenedor

Si una app no define sus propios límites, la plataforma le asigna estos:

- **Reserva** (lo mínimo garantizado): 0,05 núcleos y 64 MiB.
- **Límite** (lo máximo que puede usar): 0,5 núcleos y 512 MiB.
- **Máximo permitido**: 2 núcleos y 2 GiB por contenedor.

Por eso una app con 2 réplicas cuenta 1 núcleo y 1 GiB en la cuota, aunque en la práctica use menos. La tarjeta lo aclara: muestra **límites, no consumo real**.

### Qué pasa si se llega al límite

Las réplicas que no caben no se crean, y la app muestra el aviso "El proyecto llegó a su cuota". Para resolverlo:

- baja las réplicas de esta u otra app del proyecto;
- detén apps que no estés usando, o activa el auto-apagado;
- o pide al administrador de la plataforma que amplíe la cuota.

### Ajustar la cuota de un proyecto

Solo el **administrador de la plataforma** puede hacerlo, desde **Ajustar cuota**. Un campo vacío usa el valor por defecto de la plataforma, y **Volver a la de la plataforma** deshace todos los ajustes.

![Ajustar la cuota](imagenes/18-editar-cuota.png)

## Fecha de término

Una organización o un proyecto pueden tener una **fecha de término**. Sirve, por ejemplo, para que los proyectos de un curso se apaguen solos al terminar el semestre.

### Poner o cambiar la fecha

- En un **proyecto**: un administrador de la organización usa el botón **Fecha de término**, arriba a la derecha.
- En una **organización**: solo un propietario puede hacerlo, desde el mismo botón en la página de la organización.

La app se apaga **al terminar el día** elegido, según la zona horaria de quien la configura.

![Poner la fecha de término](imagenes/23-fecha-termino.png)

Cuando el proyecto tiene fecha, aparece un aviso arriba:

- **Gris**: "Disponible hasta el …".
- **Amarillo**: si faltan menos de 14 días.
- **Rojo**: cuando ya venció.

El botón **Cambiar** permite extender la fecha o quitarla. Si la organización también tiene fecha, manda la que llegue primero; el aviso dice "(fecha de la organización)" cuando es esa la que aplica.

### Qué pasa cuando vence

![Proyecto vencido](imagenes/24-proyecto-vencido.png)

- Todas sus apps y bases de datos se **suspenden**: quedan en 0 réplicas.
- **No se borra nada**: ni la configuración, ni las variables, ni los datos de las bases.
- El proyecto se puede **ver y eliminar**, pero **no modificar**. Tampoco se pueden crear apps, desplegar ni reiniciar; si se intenta, aparece el error "Este proyecto venció".
- En una organización vencida tampoco se pueden crear proyectos nuevos.
- No se hacen builds de sus apps, ni siquiera con push.

![App suspendida](imagenes/25-app-suspendida.png)

**Para reactivarlo**, basta con extender o quitar la fecha. En menos de un minuto las apps y las bases vuelven a encenderse con la misma cantidad de réplicas que tenían.

## Auto-apagado: apps que se duermen sin visitas

Muchas apps se usan de vez en cuando: proyectos de curso, demos, prototipos. Con el auto-apagado no gastan recursos mientras nadie las visita.

### Cómo activarlo

Marca **Dormir sin visitas** al crear la app o en su configuración.

### Cómo funciona

1. La plataforma revisa cada minuto cuántas visitas recibe cada app.
2. Si una app con esta opción pasa **30 minutos sin visitas** (el administrador puede cambiar ese tiempo), se duerme: queda en 0 réplicas y en el estado **Dormida**.
3. Mientras duerme, su URL lleva a una página de la plataforma que dice **"Despertando la app…"**.
4. La primera visita la despierta. La página se recarga sola y, en pocos segundos, muestra la app.

![App dormida](imagenes/26-app-dormida.png)

![Página que ve el visitante mientras la app despierta](imagenes/27-despertador.png)

También se puede despertar desde el panel con el botón **Despertar**.

### Lo que conviene saber

- **Solo despiertan las visitas a su URL pública.** Si otra app del proyecto la llama internamente (`http://api`), esa llamada no la despierta y falla.
- Al visitar una app que tiene **rutas** a otras apps dormidas, se despiertan todas juntas.
- La primera visita tarda unos segundos más que las siguientes. Para apps que deben responder siempre al instante, mejor no activarlo.
- Si una app con auto-apagado no logra arrancar, la página lo dice ("La app no pudo iniciar") en vez de esperar para siempre.
- El auto-apagado necesita que la plataforma corra dentro del cluster (`make deploy` o Helm). En el modo de desarrollo (`make api`) está desactivado.
