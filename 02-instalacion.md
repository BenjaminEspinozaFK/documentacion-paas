# 2. Instalación

Hay tres formas de levantar la plataforma. Elige según lo que necesites:

| Forma | Para qué sirve | Dónde queda el panel |
|---|---|---|
| **A. Desarrollo local** | Programar la plataforma: la API y el operator corren en tu computador | `http://127.0.0.1:8090` |
| **B. Todo dentro de kind** | Probar la plataforma tal como corre en producción, en tu computador | `http://paas.localhost:8080` |
| **C. Cluster real con Helm** | Instalarla para que la usen otras personas | El dominio que elijas |

Las formas A y B usan **kind**, un cluster de Kubernetes que corre dentro de Docker en tu propio computador.

## Requisitos

- Docker
- [kind](https://kind.sigs.k8s.io/), `kubectl` y `helm`
- Rust 1.95 o superior (instalado con rustup)
- Node 22 y pnpm

Todos los comandos se ejecutan desde la carpeta del proyecto `paas`. Para ver la lista completa de comandos disponibles, ejecuta `make`.

## Una protección importante

paas nunca usa tu configuración de Kubernetes personal (`~/.kube/config`) por accidente:

- `make cluster` guarda las credenciales del cluster local en `.kube/paas.yaml`, dentro del proyecto, y todos los comandos usan ese archivo.
- Si ejecutas los programas fuera de un pod, se niegan a conectarse a un cluster que no sea local (127.0.0.1 o localhost). Para usar uno remoto hay que pedirlo explícitamente con `PAAS_ALLOW_REMOTE_CLUSTER=true`.

Así, aunque tu terminal esté apuntando al cluster de producción de tu trabajo, la plataforma de desarrollo no lo va a tocar.

## A. Desarrollo local

### Primera vez

```bash
make setup
```

Este comando hace todo lo necesario una sola vez:

1. Crea el cluster kind y le instala Traefik (el controlador que recibe las visitas a las apps).
2. Instala los tipos de recurso propios de la plataforma (App, Database y Build).
3. Instala el registry interno, donde se guardan las imágenes que construye la plataforma, y el espacio donde corren los builds.
4. Levanta el Postgres de desarrollo, que guarda los usuarios, organizaciones y proyectos.
5. Compila el panel web.

### Cada vez que quieras trabajar

Abre dos terminales:

```bash
make operator   # terminal 1: el operator, que crea y vigila los recursos de las apps
make api        # terminal 2: la API, que además sirve el panel
```

Abre `http://127.0.0.1:8090`. La primera vez, el panel pide crear la **cuenta de administrador**.

Si vas a modificar el panel y quieres ver los cambios al instante, usa `make client-dev` y abre `http://localhost:5173`. Ese servidor reenvía las llamadas `/api` a la API de `make api`.

### Detener y volver a encender

| Para… | Comando |
|---|---|
| Detener la API o el operator | `Ctrl+C` en su terminal |
| Detener el Postgres de desarrollo | `make db-stop` |
| Detener el cluster (no se pierde nada) | `docker stop paas-control-plane` |
| Volver a encender | `docker start paas-control-plane`, `make db`, y luego `make operator` y `make api` |
| Borrar el cluster por completo | `make cluster-delete` (se pierden las apps y sus datos) |

## B. Todo dentro de kind

```bash
make deploy
```

Este comando:

1. Construye la imagen de la plataforma (un solo contenedor con la API, el panel y el operator).
2. La carga en el cluster kind.
3. La instala con el chart de Helm, junto con un Postgres propio y el registry.

El panel queda en `http://paas.localhost:8080` y las apps en `http://<app>-<org>-<proyecto>.localhost:8080`.

En este modo la base de datos de la plataforma está **dentro del cluster** y es distinta a la de `make db`: empieza vacía y te pedirá crear el administrador. También es el único modo donde funciona el **auto-apagado** de apps (ver la [guía 6](06-recursos-vencimiento-y-auto-apagado.md)).

### Volver al modo de desarrollo

```bash
make registry
```

Deja en el cluster solo el registry y los builds, y apaga la API y el operator del cluster. Hazlo antes de usar `make operator` y `make api`: **nunca deben correr dos operators al mismo tiempo**, porque se pelearían por los mismos recursos.

## C. Cluster real con Helm

### Qué necesita el cluster

- **Traefik** como controlador de Ingress. Para el auto-apagado necesita además estas dos opciones:
  - `providers.kubernetesIngress.allowExternalNameServices=true`
  - `metrics.prometheus.service.enabled=true`
- Un **DNS comodín** que apunte al Ingress, por ejemplo `*.apps.ejemplo.com`.
- Una clase de almacenamiento por defecto (para los discos de las bases de datos).

### Instalar

La imagen de la plataforma y el chart se publican en GitHub con cada versión, así que no hay que construir nada:

```bash
helm install paas oci://ghcr.io/benjaminespinozafk/charts/paas --version 0.1.0 \
  -n paas-system --create-namespace \
  --set platform.baseDomain=apps.ejemplo.com \
  --set api.ingress.enabled=true --set api.ingress.host=panel.ejemplo.com
```

Si prefieres usar tu propia imagen, constrúyela con el `Dockerfile` de la raíz del proyecto, publícala en tu registry e indícala con `--set image.repository=… --set image.tag=…`.

Al terminar, Helm muestra cómo entrar al panel. La primera persona que entra crea la cuenta de administrador, así que conviene hacerlo apenas termine la instalación.

### Qué se puede configurar

Todo está en `deploy/helm/paas/values.yaml`. Lo más importante:

| Valor | Para qué sirve |
|---|---|
| `platform.baseDomain` | Dominio de las apps: `<app>-<org>-<proyecto>.<baseDomain>` |
| `platform.urlScheme` | `https` en producción (también activa las cookies seguras) |
| `api.ingress.host` | Dominio del panel. Conviene que sea distinto al de las apps |
| `postgres.enabled` | `true` instala un Postgres propio. Con `false` se usa uno externo indicado en `database.existingSecret` |
| `registry.enabled` | `true` instala un registry interno. Con `false` se usa uno externo indicado en `registry.host` |
| `github.appId` y `github.existingSecret` | GitHub App para repositorios privados |
| `api.env` y `operator.env` | Cualquier variable de la tabla de abajo |
| `api.envFromSecret` | Un Secret con las variables sensibles (cliente OIDC, secreto del webhook) |

### Variables de configuración más usadas

| Variable | Valor por defecto | Qué hace |
|---|---|---|
| `PAAS_PROJECT_CPU`, `_MEMORY`, `_STORAGE`, `_PODS` | `4`, `4Gi`, `10Gi`, `20` | Cuota de cada proyecto nuevo |
| `PAAS_AUTO_SLEEP_MINUTES` | `30` | Minutos sin visitas antes de dormir una app |
| `PAAS_GIT_POLL_SECONDS` | `60` | Cada cuánto se revisan las ramas con despliegue automático (`0` = solo webhook) |
| `PAAS_GIT_ALLOWED_HOSTS` | `github.com,gitlab.com,bitbucket.org,codeberg.org` | Servidores Git permitidos |
| `PAAS_SESSION_HOURS` | `168` | Duración de una sesión (7 días) |
| `PAAS_OIDC_ISSUER`, `_CLIENT_ID`, `_CLIENT_SECRET` | — | Activan el inicio de sesión con Google, Microsoft, Keycloak, etc. |
| `PAAS_OIDC_ALLOWED_DOMAINS` | — | Dominios de correo que pueden crear cuenta con OIDC sin invitación (p. ej. `uct.cl`) |
| `PAAS_GITHUB_WEBHOOK_SECRET` | — | Activa el webhook de GitHub para desplegar con cada push |

### El registry interno en un cluster real

Las imágenes que construye la plataforma se guardan en el registry interno, con un nombre como `paas-registry.paas-system.svc.cluster.local:5000/...`. El problema es que los nodos del cluster no saben resolver ese nombre por sí solos. En kind, los comandos `make registry` y `make deploy` lo configuran automáticamente. En un cluster real lo recomendable es usar un registry externo con TLS (Harbor, GitHub Container Registry…) con `registry.enabled=false` y `registry.host=…`.

## Comprobar que todo funciona

1. Abre el panel y crea la cuenta de administrador.
2. Crea una organización y un proyecto ([guía 3](03-primeros-pasos.md)).
3. Crea una app con la imagen `traefik/whoami:v1.11` y el puerto `80`.
4. En menos de un minuto debería aparecer **En línea**, y su URL debería responder con datos del contenedor.

Si algo no funciona, revisa la [guía de errores](07-errores-y-soluciones.md).
