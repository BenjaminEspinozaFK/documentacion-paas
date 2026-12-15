# 4. Desplegar una aplicación

Una app se puede crear de dos formas: desde una **imagen** que ya existe o desde un **repositorio Git**. En los dos casos se empieza igual: entra al proyecto y haz clic en **Nueva app**. Necesitas el rol de **desarrollador** o superior.

![Un proyecto con sus apps](imagenes/07-proyecto.png)

## Opción 1: desde una imagen

Usa esta opción cuando tu aplicación ya está publicada como imagen de contenedor, por ejemplo en Docker Hub o en GitHub Container Registry.

![Nueva app desde una imagen](imagenes/08-nueva-app-imagen.png)

1. En la pestaña **Imagen**, escribe la imagen con su etiqueta: `nginx:1.27`, `ghcr.io/mi-equipo/api:1.4.0`…
2. El **nombre** se sugiere solo a partir de la imagen; puedes cambiarlo. Solo admite minúsculas, números y guiones, y es parte de la URL.
3. **Puerto**: el puerto en el que tu aplicación escucha **dentro del contenedor** (no el que ves en tu computador). Por ejemplo, nginx usa el 80 y muchas apps de Node usan el 3000. Si te equivocas, la plataforma te lo dirá (ver la [guía de errores](07-errores-y-soluciones.md#la-app-no-responde-en-el-puerto)).
4. **Réplicas**: cuántas copias de la app corren a la vez. Con 2 o más, si una falla, la otra sigue atendiendo.
5. Opcionalmente: una **base de datos**, **variables de entorno** y **Dormir sin visitas** ([guía 5](05-bases-de-datos-variables-y-rutas.md) y [guía 6](06-recursos-vencimiento-y-auto-apagado.md)).
6. Haz clic en **Crear**.

La imagen debe ser **pública**, o estar en el registry interno de la plataforma. En GitHub, los paquetes nuevos de `ghcr.io` son privados hasta que los haces públicos desde la configuración del paquete.

## Opción 2: desde un repositorio Git

Usa esta opción cuando tienes el código en GitHub, GitLab, Bitbucket o Codeberg y un `Dockerfile` que sabe construirlo.

![Nueva app desde un repositorio Git](imagenes/09-nueva-app-git.png)

1. En la pestaña **Repositorio Git**, escribe la URL HTTPS del repositorio, por ejemplo `https://github.com/mi-equipo/mi-app`.
2. **Rama**: la rama que se despliega, normalmente `main`.
3. **Carpeta**: dónde está la app dentro del repositorio. Usa `.` si está en la raíz, o por ejemplo `server` si el repositorio tiene varias apps (un *monorepo*).
4. **Dockerfile**: la ruta del Dockerfile, relativa a la carpeta. Normalmente `Dockerfile`.
5. **Desplegar automáticamente cada push a la rama**: si está activado, cada commit nuevo se despliega solo.
6. Completa el nombre, el puerto y lo demás igual que en la opción 1, y haz clic en **Crear**.

La primera vez la app aparece como **Construyendo** mientras se crea la imagen. Puede tardar un par de minutos.

### Repositorios privados

Para repositorios privados de GitHub, el administrador de la plataforma debe configurar una **GitHub App** con permiso de solo lectura sobre el código. La plataforma pide permisos temporales (de una hora) para cada build, y esos permisos nunca quedan guardados en la imagen.

## Qué pasa por dentro cuando creas una app

Entender este recorrido ayuda mucho cuando algo falla.

```
Panel ──► API ──► recurso App en Kubernetes ──► operator ──► Deployment + Service + Ingress
                                                     │
                                                     └──► vigila las réplicas y publica el estado
```

1. **El panel envía la app a la API.** La API revisa que tengas permiso, que el proyecto no esté vencido, que los datos sean válidos y que la URL no choque con la de otro proyecto.
2. **Las variables secretas se guardan aparte**, en un Secret de Kubernetes llamado `<app>-env`.
3. **La API crea un recurso `App`** en el espacio del proyecto. Es la "receta" de la app.
4. **El operator lo detecta y crea**:
   - un **Deployment**, que mantiene corriendo las réplicas;
   - un **Service**, que da a la app un nombre interno estable (otras apps del proyecto la llaman `http://<nombre-de-la-app>`);
   - un **Ingress**, que publica la URL;
   - una regla de red que solo deja entrar tráfico desde el propio proyecto y desde el Ingress.
5. **Kubernetes descarga la imagen y arranca las réplicas.** Si la app viene de Git, antes se hace el build (ver más abajo).
6. **El operator vigila las réplicas.** Calcula el estado (por ejemplo **En línea**) y, si algo falla, reconoce el problema y lo publica.
7. **El panel se actualiza en vivo**, sin recargar la página.

Si alguien borra o cambia a mano el Deployment, el Service o el Ingress, el operator lo vuelve a dejar como dice la receta.

## La página de la app

![Página de una app](imagenes/10-app.png)

- **URL pública**: la dirección de la app. El botón **Abrir** la abre en otra pestaña.
- **Réplicas**: cuántas están listas de las que pediste. Los botones **−** y **+** escalan la app al instante.
- **Estado**: con los botones **Reiniciar** y **Detener** (o **Iniciar** si está detenida).
- **Logs**: lo que la app escribe en su salida, en vivo y de todas sus réplicas. Cada línea muestra de qué réplica viene. Si un contenedor se cayó, se muestran también sus últimas líneas antes de caerse, que suelen explicar el error.
- **Configuración**: imagen o repositorio, puerto, variables, base de datos, rutas y auto-apagado. Los cambios se aplican al hacer clic en **Guardar cambios**.
- **Zona de peligro**: **Eliminar app** borra la app, su URL y sus réplicas.

![Configuración de una app](imagenes/11-app-configuracion.png)

### Estados de una app

| Estado | Qué significa |
|---|---|
| **Pendiente** | La plataforma todavía no procesa la app, o está esperando su primer build |
| **Construyendo** | Se está construyendo la imagen desde Git (solo la primera vez) |
| **Desplegando** | Las réplicas nuevas están arrancando |
| **En línea** | Todas las réplicas están listas y respondiendo |
| **Detenida** | Tiene 0 réplicas a propósito: no consume recursos y su URL no responde |
| **Con errores** | Algo impide que funcione; la página explica qué y cómo resolverlo |
| **Dormida** | Se apagó sola por falta de visitas y despierta con la siguiente ([guía 6](06-recursos-vencimiento-y-auto-apagado.md)) |
| **Suspendida** | El proyecto venció: está apagada, pero no se borró nada ([guía 6](06-recursos-vencimiento-y-auto-apagado.md)) |

### Escalar, reiniciar y detener

- **Escalar** (+/−): cambia la cantidad de réplicas.
- **Reiniciar**: reemplaza las réplicas una por una, sin cortar el servicio si hay más de una. Sirve, por ejemplo, para tomar una imagen nueva publicada con la misma etiqueta (como `latest`).
- **Detener**: deja la app en 0 réplicas. Su configuración se conserva; **Iniciar** la vuelve a encender.

## Despliegues desde Git

Las apps que vienen de un repositorio tienen además la sección **Despliegues**.

![Sección de despliegues](imagenes/12-despliegues.png)

Cada fila es un **build**: el commit que se construyó, su mensaje, su autor, qué lo inició, cuánto tardó y su resultado. La etiqueta **en uso** marca el build que está corriendo ahora. Al hacer clic en uno se ven sus logs.

![Logs de un build](imagenes/13-logs-build.png)

### Cómo se detectan los commits nuevos

Si la app tiene el despliegue automático activado, hay tres formas:

| Forma | Cómo funciona | Cuándo conviene |
|---|---|---|
| **Revisión periódica** | La plataforma mira la rama cada 60 segundos | Siempre funciona, incluso en local sin URL pública |
| **Webhook de GitHub** | GitHub avisa a la plataforma en cada `git push` | Es instantáneo, pero necesita que la plataforma tenga una URL pública |
| **Desplegar ahora** | Botón manual en la sección Despliegues | Para forzar un build cuando quieras |

En la tabla de despliegues, el origen aparece como **commit nuevo** (revisión periódica), **push** (webhook) o **manual**.

### El recorrido de un build

```
commit nuevo ──► Build ──► BuildKit clona el commit y construye ──► registry ──► la app cambia de imagen
```

1. Se crea un **Build** para ese commit exacto.
2. **BuildKit** (la herramienta de Docker para construir imágenes) clona el repositorio y ejecuta tu `Dockerfile`. Corre sin privilegios de administrador y en un espacio separado de los proyectos.
3. La imagen se publica en el registry de la plataforma con una etiqueta única para ese build.
4. Si el build termina bien, la app pasa a usar la imagen nueva y las réplicas se reemplazan.
5. **Si el build falla, la app sigue corriendo con la imagen anterior.** El error queda en los logs del build.

Se guardan los últimos 10 builds de cada app. Sus logs se pueden ver durante 6 horas, y un build no puede durar más de 30 minutos.

### Consejos para tu Dockerfile

- Haz que tu app escuche en `0.0.0.0` (todas las interfaces), no en `127.0.0.1`. Si escucha solo en `127.0.0.1`, nadie de afuera del contenedor puede alcanzarla.
- Indica el puerto con `EXPOSE` y usa el mismo número en el campo **Puerto**.
- Usa construcciones en varias etapas (*multi-stage*) para que la imagen final sea pequeña y arranque rápido.
- No copies archivos `.env` ni claves dentro de la imagen: usa las variables de entorno de la plataforma.
