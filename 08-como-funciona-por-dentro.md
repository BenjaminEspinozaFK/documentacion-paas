# 8. Cómo funciona por dentro

Esta guía es para quien quiere entender la arquitectura: para mantener la plataforma, administrarla o contribuir a su código.

## Las piezas

```
                    Navegador (panel web)
                           │  HTTPS + actualizaciones en vivo
                           ▼
 Postgres  ◄──────────  paas-api  ──────────────►  Kubernetes
 (usuarios,              (Rust)                      │
  organizaciones,          ▲                         │  recursos App, Database, Build
  proyectos)               │ despertador             ▼
                           │ (puerto 8091)      paas-operator (Rust)
 Visitantes ──► Traefik ───┘                         │  crea y vigila
                  │                                  ▼
                  └──────────────────────►  Deployments, Services, Ingress,
                                            StatefulSets de Postgres, Jobs de build
```

| Pieza | Qué hace |
|---|---|
| **Panel web** | La interfaz que usan las personas. Está hecha con SvelteKit y la sirve la propia API. |
| **paas-api** | Recibe las acciones del panel, revisa permisos y reglas, guarda los datos de las personas en Postgres y escribe los recursos en Kubernetes. |
| **Postgres de la plataforma** | Guarda usuarios, sesiones, organizaciones, miembros, proyectos, invitaciones, cuotas y fechas de término. |
| **paas-operator** | Vigila los recursos de la plataforma en Kubernetes y crea todo lo necesario para que funcionen. |
| **Traefik** | Recibe las visitas a las URLs de las apps y las envía a la app correcta. |
| **Registry interno** | Guarda las imágenes que construye la plataforma. |
| **BuildKit** | Construye las imágenes desde Git, en un espacio aparte llamado `paas-builds`. |

### Qué se guarda dónde

- **En Postgres** está lo que es de las personas: quién es quién, a qué organizaciones pertenece, qué proyectos existen y sus reglas.
- **En Kubernetes** está lo que corre: las apps, las bases de datos, los builds y sus estados.

Las apps no se guardan en Postgres. La fuente de verdad de una app es su recurso `App` en Kubernetes.

## Los recursos propios: App, Database y Build

La plataforma agrega a Kubernetes tres tipos de recurso (en `paas.dev/v1alpha1`). Son "recetas" que describen lo que se quiere:

```yaml
apiVersion: paas.dev/v1alpha1
kind: App
metadata:
  name: web
  namespace: equipo-web-tienda
spec:
  image: traefik/whoami:v1.11
  port: 80
  replicas: 2
  env:
    - name: WHOAMI_NAME
      value: tienda
  routes:
    - path: /api
      app: api
      stripPrefix: true
status:
  phase: Running
  readyReplicas: 2
  url: http://web-equipo-web-tienda.localhost:8080
```

- `spec` es lo que **se pide**: lo escribe la API cuando alguien usa el panel.
- `status` es lo que **está pasando**: lo escribe el operator.

Un `Database` describe un Postgres (versión y espacio), y un `Build` describe la construcción de un commit concreto.

## El operator y la reconciliación

El operator funciona con una idea simple, que se llama **reconciliación**:

1. Mira lo que se pide (el `spec` de cada App).
2. Mira lo que existe en el cluster.
3. Corrige la diferencia.
4. Vuelve a empezar cada vez que algo cambia, y también cada cierto tiempo.

Para una App, eso significa mantener:

- un **Deployment** con la imagen, el puerto, las variables y las réplicas;
- un **Service** en el puerto 80 hacia el puerto de la app;
- uno o más **Ingress** para la URL y las rutas (con un *Middleware* de Traefik para quitar prefijos);
- una **NetworkPolicy** por proyecto, que solo deja entrar tráfico desde el propio proyecto y desde Traefik.

Todos estos recursos llevan una referencia a su App. Por eso, cuando se elimina la App, Kubernetes borra todo lo demás automáticamente.

### El diagnóstico

En cada vuelta, el operator revisa las réplicas de la app y reconoce situaciones típicas:

- la imagen no se puede descargar;
- el contenedor se reinicia una y otra vez;
- el contenedor fue terminado por falta de memoria;
- el puerto no acepta conexiones;
- Kubernetes no encuentra dónde ubicar la réplica;
- la cuota del proyecto no deja crear réplicas;
- el despliegue no termina en 5 minutos.

El problema reconocido queda en `status.issue`, y el panel lo traduce a un mensaje con una sugerencia ([guía 7](07-errores-y-soluciones.md)).

### Encender y apagar sin perder la configuración

El vencimiento y el auto-apagado usan **anotaciones** sobre la App, no cambian las réplicas pedidas:

- `paas.dev/suspended`: el proyecto venció.
- `paas.dev/sleeping`: la app está dormida.

Con cualquiera de las dos, el operator deja el Deployment en 0 réplicas, pero el `spec.replicas` sigue diciendo, por ejemplo, 2. Al quitar la anotación, la app vuelve exactamente como estaba. Las bases de datos funcionan igual con la anotación de suspensión.

- **El vencimiento** lo aplica la API: cada minuto compara las fechas de término con la hora actual y pone o quita la anotación.
- **El auto-apagado** lo aplica el operator: cada minuto lee de Traefik cuántas visitas tuvo cada app. Mientras una app con auto-apagado no tiene réplicas listas, su Ingress apunta a un Service especial (`paas-waker`) que lleva al **despertador**, un pequeño servidor de la API en el puerto 8091. El despertador quita la anotación y muestra la página "Despertando la app…".

## Los builds

```
Build ──► Job de BuildKit en paas-builds ──► registry ──► App.spec.image ──► Deployment
```

1. El operator (o la API, con un push o **Desplegar ahora**) crea un `Build` con el commit exacto.
2. El operator crea un **Job** en `paas-builds` que ejecuta BuildKit sin privilegios de administrador. Si el repositorio es privado, el token temporal de GitHub viaja como *secreto de build* y no queda en la imagen ni en el Job.
3. BuildKit publica la imagen en el registry con una etiqueta única.
4. Cuando el build termina bien, el operator cambia la imagen de la App y el Deployment se actualiza.

Los builds corren en su propio espacio porque BuildKit necesita permisos que no se dan en los proyectos. Además, nadie puede conectarse a un build mientras corre.

## Actualizaciones en vivo

El panel recibe los cambios de estado, los logs y los builds en tiempo real con *Server-Sent Events*: una conexión abierta por la que la API envía cada novedad apenas Kubernetes la informa. Por eso no hace falta recargar la página.

## Seguridad

**Entre proyectos**

- Cada proyecto es un namespace con Pod Security `baseline`: no se permiten contenedores privilegiados ni acceso al servidor.
- Una NetworkPolicy impide que las apps de otros proyectos llamen a sus servicios internos o a sus bases de datos.
- Cada proyecto tiene una cuota y cada contenedor un límite, así nadie acapara el cluster.
- El dominio de cada app lo genera la plataforma. Nadie puede elegir uno arbitrario, como el de otra organización.
- Una app solo puede usar imágenes del registry interno de su propio proyecto.
- Cada proyecto tiene además un máximo de apps (50), bases de datos (10) y otros objetos, y en toda la plataforma corren como mucho 4 builds a la vez.
- Las apps no reciben el token de Kubernetes de su cuenta de servicio.

**Personas y sesiones**

- Las contraseñas se guardan con argon2id, y de las sesiones solo se guarda una huella (SHA-256).
- La cookie de sesión no es accesible desde JavaScript y no se envía a los subdominios de las apps.
- El login tarda lo mismo exista o no el correo, para que no se pueda averiguar qué cuentas existen.
- Hay un límite de intentos en el login, el registro y la configuración inicial.
- Los permisos se verifican en la API, nunca solo en el panel. A quien no es miembro de una organización, la plataforma ni siquiera le confirma que existe.
- Las acciones enviadas desde otra página se rechazan (protección contra CSRF), y el panel no se puede mostrar dentro de otra página (protección contra clickjacking).
- Con OIDC, solo se aceptan correos que el proveedor marca como verificados, y cada cuenta queda unida a una identidad del proveedor: otra persona con el mismo correo en otro proveedor no puede entrar a ella.

**Secretos**

- Las variables secretas y las credenciales de las bases viven en Secrets de Kubernetes, nunca en la receta de la app, y no vuelven al navegador.
- Las personas con rol de lector no ven los valores de ninguna variable.
- Los links de invitación son tokens largos y aleatorios, de los que solo se guarda la huella.

**Conexiones hacia afuera**

- Los repositorios Git solo pueden venir de servidores permitidos. Así nadie usa la plataforma para sondear servicios internos del cluster.
- Los webhooks de GitHub se verifican con una firma.
- El inicio de sesión con OIDC verifica por completo el token del proveedor.
- El token de GitHub de cada build sirve solo para su repositorio y solo para leer.

**Dentro del cluster**

- El registry solo acepta conexiones de los builds, el Postgres de la plataforma solo de la API, y la API solo del controlador de Ingress. Desde los proyectos no se alcanza ninguno.
- Una organización no puede tener un nombre reservado (`kube`, `paas`, `traefik`…), y la API solo borra namespaces creados por la plataforma.

### Permisos de la plataforma en el cluster

Al instalarse con Helm, la API y el operator tienen cada uno su propia cuenta de servicio, con solo los permisos que usan:

- Ninguno de los dos puede **listar** Secrets. Solo pueden leer los que conocen por nombre.
- El operator no borra Deployments, Services ni StatefulSets: eso lo hace Kubernetes cuando se elimina la App.
- Los Jobs de build solo se pueden crear en `paas-builds`.
- Las métricas de Traefik solo se pueden leer en su propio namespace.

Los contenedores de la plataforma corren sin root, con el sistema de archivos de solo lectura y sin shell.

### Pendiente antes de un uso en producción abierto

- El registry interno no pide autenticación. Desde los proyectos ya no se alcanza, pero un build (un `RUN` en un Dockerfile) sí podría publicar o sobrescribir imágenes de otros proyectos. Falta que las apps usen la imagen por su huella (`@sha256:…`) y un registry con usuarios por proyecto (por ejemplo Harbor).
- Con una GitHub App instalada en varias cuentas, cualquier usuario puede construir los repos privados de esas cuentas. Falta que el administrador asocie cada cuenta de GitHub a una organización de paas.
- Los builds de todos los proyectos comparten un mismo espacio. Para aislarlos más, conviene usar nodos dedicados a builds.
- El límite de intentos de login vive en la memoria de cada réplica de la API: con varias réplicas, el límite efectivo se multiplica.
- Conviene servir el panel en un dominio distinto al de las apps, con HTTPS.

## El código

```
paas/
├── server/            Rust
│   ├── core/          los recursos App, Database y Build, y lo compartido
│   ├── operator/      el operator: reconciliación, diagnóstico, builds, auto-apagado
│   └── api/           la API y el despertador
├── client/            el panel web (SvelteKit)
├── deploy/
│   ├── helm/paas/     el chart de instalación
│   ├── kind/          el cluster local y Traefik
│   └── dev/           el Postgres de desarrollo
├── Dockerfile         la imagen de la plataforma
└── Makefile           todos los comandos
```

La API está organizada en capas, y cada capa solo usa las de abajo:

```
routes → http → services → repositories (Postgres)
                         → cluster      (Kubernetes)
                              ↓
                           domain
```

| Capa | Qué hace |
|---|---|
| `http` | Lee la petición y arma la respuesta |
| `services` | Aplica las reglas y revisa los permisos |
| `repositories` | Habla con Postgres |
| `cluster` | Habla con Kubernetes |
| `domain` | Modelos y validaciones, sin acceso a nada externo |
