# 7. Errores comunes y cómo resolverlos

Esta guía junta los problemas más comunes, con el texto exacto que muestra el panel, qué significa y qué hacer. Está en cuatro partes:

1. [Avisos en la página de una app](#1-avisos-en-la-página-de-una-app)
2. [Problemas con la base de datos y las variables](#2-problemas-con-la-base-de-datos-y-las-variables)
3. [Mensajes de error del panel](#3-mensajes-de-error-del-panel)
4. [Problemas de la instalación](#4-problemas-de-la-instalación) (para quien administra la plataforma)

## Antes de empezar: cómo investigar un problema

Cuando una app no funciona, sigue este orden:

1. **Lee el aviso rojo** de la página de la app. La plataforma reconoce los problemas más comunes y sugiere qué hacer.
2. **Mira los logs.** Si un contenedor se cayó, la consola muestra "último intento de la réplica …, antes de caerse" seguido de sus últimas líneas. Ahí suele estar la causa real.
3. **Abre "Detalle técnico"** dentro del aviso: es el mensaje original de Kubernetes.
4. **Revisa la configuración**: imagen, puerto, variables y base de datos.
5. Si la app viene de Git, **revisa los logs del último build** en Despliegues.
6. **Mira los recursos del proyecto**: si alguna barra está al máximo, ese puede ser el problema.

![Un proyecto con apps que tienen errores](imagenes/19-proyecto-con-errores.png)

## 1. Avisos en la página de una app

### No se pudo descargar la imagen

![Error de imagen](imagenes/20-error-imagen.png)

**Qué significa:** Kubernetes no pudo bajar la imagen que indicaste.

**Causas comunes:**

- El nombre o la etiqueta tienen un error de tipeo, por ejemplo `ngnix` o `:lastest`.
- La etiqueta no existe en el registry, por ejemplo porque todavía no se publicó.
- La imagen es **privada**. En GitHub, los paquetes nuevos de `ghcr.io` son privados hasta que los haces públicos en *Package settings → Change visibility*.
- Era una imagen construida por la plataforma y el registry interno se reinstaló, así que esa imagen ya no existe.

**Qué hacer:** usa **Cambiar imagen** para corregirla. Comprueba que la imagen exista con `docker pull <imagen>` desde tu computador. Si era una app desde Git, haz clic en **Desplegar ahora** para construirla otra vez.

### La app se cae al iniciar

![La app se cae al iniciar](imagenes/22-error-se-cae.png)

**Qué significa:** el proceso termina apenas arranca. Kubernetes lo reintenta una y otra vez, esperando cada vez más entre intentos.

**Causas comunes:**

- **Falta una variable de entorno** que la app necesita para arrancar.
- **No puede conectarse a la base de datos**: la base no está conectada, o las variables apuntan a otro host (ver la [parte 2](#2-problemas-con-la-base-de-datos-y-las-variables)).
- **Un error en el código de arranque**, por ejemplo una migración que falla.
- **El proceso no está pensado para quedarse corriendo.** Una imagen como `busybox` o `hello-world` ejecuta algo y termina. Una app web debe quedarse escuchando.
- **Arquitectura equivocada**: si en los logs aparece `exec format error`, la imagen se construyó para otro tipo de procesador. Por ejemplo, en un Mac con chip Apple construye con `docker build --platform linux/amd64`.

**Qué hacer:** haz clic en **Ver logs** y busca el error en las últimas líneas del último intento. Corrige la configuración y guarda: la app se reinicia sola.

### La app no responde en el puerto

![La app no responde en el puerto](imagenes/21-error-puerto.png)

**Qué significa:** el contenedor está corriendo, pero nada acepta conexiones en el puerto que indicaste.

**Causas comunes:**

- **El campo Puerto no coincide** con el puerto en el que realmente arranca la app. En la captura, los logs dicen `Starting up on port 80`, pero la app está configurada con el 3000.
- **La app escucha solo en `127.0.0.1`** (localhost). Dentro de un contenedor debe escuchar en `0.0.0.0`. En Node suele ser `app.listen(port, '0.0.0.0')`; en otros frameworks hay una opción `--host 0.0.0.0`.

**Qué hacer:** busca en los logs una línea como `listening on 3000` y usa **Cambiar puerto** para poner ese número.

### La app se quedó sin memoria

**Qué significa:** el contenedor usó más memoria de la permitida y Kubernetes lo terminó. El límite por defecto es de 512 MiB por contenedor.

**Qué hacer:** revisa si la app carga demasiados datos al arrancar o tiene una fuga de memoria. Algunos entornos permiten fijar un tope, por ejemplo Node con `NODE_OPTIONS=--max-old-space-size=384`. Si la app realmente necesita más, pide al administrador de la plataforma que revise los límites.

### La configuración del contenedor es inválida

**Qué significa:** Kubernetes no pudo crear el contenedor con esta configuración, por ejemplo porque falta un Secret o un archivo, o el comando de inicio no existe.

**Qué hacer:** abre **Detalle técnico**: ahí está el mensaje exacto de Kubernetes, que suele decir qué falta.

### No hay recursos para iniciar la app

**Qué significa:** el cluster no tiene CPU o memoria libre para otra réplica. No es un problema de tu proyecto, sino de todo el cluster.

**Qué hacer:** prueba con menos réplicas, o avisa a quien administra la plataforma.

### El proyecto llegó a su cuota

**Qué significa:** la suma de las apps del proyecto llegó al límite de CPU, memoria o réplicas.

**Qué hacer:** baja réplicas, detén apps que no uses, activa el auto-apagado o pide más cuota al administrador de la plataforma ([guía 6](06-recursos-vencimiento-y-auto-apagado.md)).

Si la app ya se caía por otra razón, se muestra ese otro problema, porque es el más urgente.

### El despliegue no terminó a tiempo

**Qué significa:** las réplicas nuevas no quedaron listas en 5 minutos.

**Qué hacer:** revisa los logs. Suele ser una app que tarda mucho en arrancar, o que espera algo (una base de datos, otro servicio) que nunca responde.

### Falló el build

**Qué significa:** no se pudo construir la imagen desde tu repositorio. La app **sigue corriendo con la imagen anterior**, si tenía una.

**Causas comunes:**

- La **Carpeta** o la ruta del **Dockerfile** no existen en esa rama.
- El código no compila, o falla un comando del Dockerfile (`npm install`, `cargo build`…).
- El repositorio es **privado** y la plataforma no tiene una GitHub App configurada.
- El servidor Git no está en la lista de permitidos (GitHub, GitLab, Bitbucket y Codeberg por defecto).

**Qué hacer:** en **Despliegues**, haz clic en el build fallido y lee el final de sus logs. Corrige y haz push, o usa **Desplegar ahora**.

## 2. Problemas con la base de datos y las variables

### La app dice "invalid port number" o no encuentra la base

**Ejemplo real:** una app con `POSTGRES_PORT=$(PGPORT)` se caía con `Failed to connect to PostgreSQL database: invalid port number`.

**Causa:** la app recibía literalmente el texto `$(PGPORT)` en vez de `5432`. Pasa por dos motivos:

1. **La base no está conectada a la app.** Sin base conectada, las variables `PG…` no existen y no hay nada que reemplazar.
2. **La variable que usa `$(…)` está marcada como secreta.** Kubernetes no reemplaza referencias dentro de las variables secretas.

**Qué hacer:** conecta la base en **Base de datos**, quita el candado de las variables que usan `$(…)` y guarda. El panel avisa de ambos casos mientras escribes ([guía 5](05-bases-de-datos-variables-y-rutas.md#variables-que-usan-otras-variables)).

### "host not found" al llamar a otra app

**Ejemplo real:** el frontend se caía con `host not found in upstream "server-kuberoapp"`.

**Causa:** la variable apuntaba al nombre interno que usaba otra plataforma (Kubero). En paas, cada app se llama dentro del proyecto **por su propio nombre**.

**Qué hacer:** cambia el valor a `http://<nombre-de-la-app>`, por ejemplo `API_URL=http://server`. Recuerda que solo se alcanzan apps del **mismo proyecto**.

### La app no alcanza un servicio externo

**Ejemplo real:** una app intentaba conectarse a un servidor LDAP en `172.24.252.45`, una IP de la red interna de una universidad.

**Causa:** el cluster no está en esa red. Un cluster kind en un computador personal solo alcanza Internet y lo que ese computador alcance.

**Qué hacer:** si el servicio es interno de una organización, la plataforma debe correr en un cluster dentro de esa red, o el computador debe estar conectado por VPN.

### No puedo conectarme a la base desde mi computador

**Causa:** el host de la base (por ejemplo `datos`) solo existe dentro del cluster.

**Qué hacer:** abre un túnel. Por ejemplo, para la base `datos` del proyecto `equipo-web-tienda`:

```bash
kubectl -n equipo-web-tienda port-forward svc/datos 5432:5432
```

Luego conéctate a `localhost:5432` con las credenciales que muestra el panel.

### Cambié una variable y la app no la ve

Las variables se aplican al **guardar**: la plataforma reemplaza las réplicas con la configuración nueva. Si la variable es secreta y su campo está vacío ("sin cambios"), se conserva el valor anterior: para cambiarlo, escribe el valor nuevo.

## 3. Mensajes de error del panel

| Mensaje | Qué significa | Qué hacer |
|---|---|---|
| Tu sesión expiró. Vuelve a iniciar sesión. | La sesión dura 7 días, o se cerró | Entra de nuevo |
| Correo o contraseña incorrectos. | Los datos no coinciden | Revisa el correo; si olvidaste la contraseña, pide ayuda a un administrador |
| Demasiados intentos. Espera unos minutos y vuelve a intentar. | Se superó el límite de intentos de login | Espera; el aviso desaparece solo |
| No tienes permisos para esta acción. | Tu rol no alcanza (por ejemplo, un lector intentando crear una app) | Pide a un administrador de la organización que cambie tu rol |
| Este proyecto venció: se puede ver y eliminar, pero no modificar. | El proyecto o su organización pasaron su fecha de término | Pide a un administrador que extienda la fecha |
| El proyecto llegó al tope de su cuota… | El proyecto llegó a su máximo de apps, bases u otros objetos | Elimina lo que no uses o pide más cuota al administrador de la plataforma |
| Ya existe: … | El nombre está ocupado. En un proyecto, apps y bases de datos no pueden llamarse igual. Tampoco se permite un nombre que generaría la misma URL que una app de otro proyecto | Elige otro nombre |
| No encontrado. | El recurso no existe, fue eliminado o no tienes acceso a esa organización | Revisa el enlace o tus permisos |
| *campo*: *detalle* | Un dato no es válido, por ejemplo un nombre con mayúsculas, un nombre de organización reservado (`kube`, `paas`…) o una imagen interna de otro proyecto | Corrige el campo indicado |

## 4. Problemas de la instalación

Esta parte es para quien instala y administra la plataforma.

### El panel no carga

- **En `http://paas.localhost:8080`**: ese es el panel del modo "todo dentro de kind". Si después ejecutaste `make registry`, ese panel ya no está, y el que corresponde es `http://127.0.0.1:8090` con `make api`. Revisa también que el cluster esté encendido: `docker start paas-control-plane`.
- **En `http://127.0.0.1:8090`**: revisa que `make api` esté corriendo y que el Postgres de desarrollo esté arriba (`make db`).

### Las URLs de las apps no responden

Comprueba que el cluster esté encendido (`docker ps` debe mostrar `paas-control-plane`) y que la app esté **En línea**. Las URLs `*.localhost` funcionan en los navegadores modernos sin configurar nada.

### Dos operators a la vez

Si corres `make operator` en tu computador mientras el cluster tiene el operator del chart (después de `make deploy`), los dos intentan controlar lo mismo. Usa un solo modo: `make registry` para volver al modo de desarrollo, o `make deploy` para todo dentro del cluster.

### Las apps construidas desde Git no descargan su imagen después de reinstalar

Si el registry interno se borró o se reinstaló, las imágenes construidas antes ya no existen. Las réplicas que siguen corriendo funcionan desde la caché del nodo, pero al reiniciarlas fallan con **No se pudo descargar la imagen**. Haz **Desplegar ahora** en cada app desde Git.

### El uso de un proyecto aparece en 0 aunque tiene apps corriendo

Las réplicas creadas **antes** de que existieran las cuotas no tienen límites, así que no suman. Se cuentan bien desde su próximo reinicio o despliegue. La plataforma no las reinicia por su cuenta para no interrumpir a nadie.

### "Demasiados intentos" durante pruebas

El límite de intentos se guarda en la memoria de la API. Si haces muchas pruebas de login seguidas y te bloqueas, espera 10 minutos o reinicia la API.

### No puedo entrar con OIDC: "the provider did not verify the email"

La plataforma solo acepta correos que el proveedor marca como verificados. Si no fuera así, cualquiera podría escribir el correo de otra persona en el proveedor y entrar a su cuenta. Revisa que el proveedor verifique los correos y envíe el dato `email_verified`.

### "refusing to connect to remote cluster"

Es la protección que evita que la plataforma de desarrollo toque un cluster que no es local. Usa los comandos `make` del proyecto, que apuntan al cluster kind. Solo para un cluster remoto a propósito se usa `PAAS_ALLOW_REMOTE_CLUSTER=true`.
