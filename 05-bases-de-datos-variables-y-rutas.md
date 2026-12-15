# 5. Bases de datos, variables y rutas

## Bases de datos

La plataforma ofrece **Postgres administrado**: tú eliges el nombre, la versión y el espacio, y ella se encarga de crear el servidor, su disco persistente y una contraseña segura.

### Crear una base de datos

1. En el proyecto, en la sección **Bases de datos**, haz clic en **Nueva base de datos**.
2. Elige un nombre (por ejemplo `datos`), la versión de Postgres (17 es la recomendada) y el espacio (1, 5, 10 o 20 GB).
3. Haz clic en **Crear**.

![Crear una base de datos](imagenes/14-nueva-base.png)

La base pasa por **Pendiente** y **Preparando**, y en menos de un minuto queda **Lista**.

Por dentro, la plataforma crea:

- un servidor Postgres con su **disco persistente**: los datos sobreviven a reinicios;
- un nombre interno estable (`datos:5432`) para que las apps del proyecto la encuentren;
- un Secret con las credenciales, con una contraseña generada al azar que nunca cambia.

### Conectar una base a una app

En la configuración de la app (o al crearla), elige la base en **Base de datos** y guarda. La app recibe automáticamente estas variables de entorno:

| Variable | Ejemplo |
|---|---|
| `DATABASE_URL` | `postgres://app:…@datos:5432/app` |
| `PGHOST` | `datos` |
| `PGPORT` | `5432` |
| `PGUSER` | `app` |
| `PGPASSWORD` | la contraseña generada |
| `PGDATABASE` | `app` |

Muchas librerías leen `DATABASE_URL` o las variables `PG…` sin configurar nada más. Si tu app espera otros nombres, mira [Variables que usan otras variables](#variables-que-usan-otras-variables).

### Ver las credenciales

El botón **Credenciales** de cada base muestra cómo conectarse desde un cliente SQL (DBeaver, pgAdmin, psql…). La contraseña está oculta hasta que marcas **Mostrar**, y cada dato tiene su botón **Copiar**. Solo los **desarrolladores** o roles superiores pueden verlas.

![Credenciales de una base de datos](imagenes/15-credenciales.png)

El host `datos` solo existe **dentro del cluster**. Para conectarte desde tu computador necesitas un túnel, por ejemplo con `kubectl port-forward`.

### Eliminar una base de datos

Una base **con apps conectadas no se puede eliminar**: primero hay que desconectarla de esas apps. Al eliminarla se borran también **todos sus datos**, y no se pueden recuperar.

## Variables de entorno

Las variables de entorno son la forma normal de pasarle configuración a una app sin meterla en la imagen: claves de APIs, URLs de otros servicios, el modo de ejecución, etc.

En la configuración de la app:

- **Agregar variable** suma una fila con su nombre y su valor.
- **Pegar .env** permite pegar varias líneas `CLAVE=valor` de una vez.
- El **candado** marca una variable como **secreta**.

![Variables de entorno de una app](imagenes/16-variables-referencias.png)

### Variables secretas

Una variable secreta (candado cerrado):

- se guarda en un Secret de Kubernetes aparte, no en la configuración de la app;
- **nunca vuelve a mostrarse** en el panel: aparece como "(sin cambios)". Se puede reemplazar escribiendo un valor nuevo, pero no leer;
- no la ven las personas con rol de **lector**. En realidad, los lectores no ven el valor de ninguna variable.

Usa el candado para contraseñas, tokens y claves de APIs.

### Variables que usan otras variables

Kubernetes permite que el valor de una variable use el de otra con la forma `$(NOMBRE)`. Es muy útil para adaptar las variables de la base de datos a los nombres que espera tu app, sin copiar la contraseña a mano:

| Variable | Valor |
|---|---|
| `POSTGRES_HOST` | `$(PGHOST)` |
| `POSTGRES_USER` | `$(PGUSER)` |
| `POSTGRES_PASSWORD` | `$(PGPASSWORD)` |
| `POSTGRES_DB` | `$(PGDATABASE)` |
| `POSTGRES_PORT` | `$(PGPORT)` |
| `MI_DATABASE_URL` | `$(DATABASE_URL)` |

Para que funcione hay dos condiciones:

1. **La variable referenciada debe existir antes en la lista.** Las de la base de datos siempre van primero, pero solo existen si la base está conectada.
2. **La variable que usa `$(…)` no puede ser secreta.** Kubernetes no reemplaza referencias dentro de las variables secretas, y la app recibiría el texto `$(PGPASSWORD)` tal cual. Esto es seguro, porque el valor guardado es solo la referencia y no la contraseña.

El panel avisa mientras escribes si alguna de las dos condiciones no se cumple. Si la variable es secreta, el aviso trae un botón **Quitar candado** que lo corrige.

![Aviso de referencia en una variable secreta](imagenes/17-aviso-secreta.png)

## Rutas

Una ruta hace que una parte del dominio de una app la atienda **otra app del mismo proyecto**.

El caso más común: un frontend (`web`) que llama a su backend (`api`) con rutas como `/api/tareas`. Con una ruta `/api → api`, el navegador le habla siempre al mismo dominio y el frontend no necesita saber la URL del backend. Esto además evita problemas de CORS.

Para crear una, en la configuración de la app de frente ve a **Rutas** → **Agregar ruta**:

1. Escribe el **camino**, por ejemplo `/api`.
2. Elige la **app de destino**.
3. Marca **Quitar prefijo** si el backend no espera el `/api`. Con esa opción, el destino recibe `/tareas` en vez de `/api/tareas`. Debajo de la ruta se muestra un ejemplo de cómo queda.

![Ruta /api hacia otra app](imagenes/11-app-configuracion.png)

## Cómo se hablan las apps dentro del proyecto

Dentro de un mismo proyecto, cada app es alcanzable por su **nombre**, en el puerto 80:

```
http://api          → la app "api" del mismo proyecto
http://api/tareas
postgres://…@datos:5432/app → la base de datos "datos"
```

Si vienes de otra plataforma (por ejemplo Kubero), revisa las variables que apuntan a otros servicios: los nombres internos cambian. Por ejemplo, un `API_URL=http://server-kuberoapp` debe pasar a ser `API_URL=http://server`.

Las apps de **otros proyectos no pueden** llamar a las de tu proyecto por la red interna: solo pueden entrar por su URL pública.
