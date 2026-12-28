# 3. Primeros pasos

## Entrar al panel

![Pantalla de inicio de sesión](imagenes/01-login.png)

- **La primera vez** que alguien abre una instalación nueva, el panel pide crear la **cuenta de administrador** de la plataforma. Después de eso, esa pantalla ya no vuelve a aparecer.
- **Las demás personas** entran con su correo y contraseña, o con el botón **Entrar con …** si la plataforma tiene configurado un proveedor de inicio de sesión (Google, Microsoft, Keycloak…).
- **No hay registro abierto**: para tener cuenta, un administrador debe crearla o la persona debe llegar con un link de invitación.

Arriba a la derecha hay dos selectores que también están disponibles dentro del panel:

- **Tema**: claro, oscuro o el del sistema operativo. La elección se recuerda en ese navegador.
- **Idioma**: español o inglés.

![El panel en modo oscuro](imagenes/28-modo-oscuro.png)

### Si te equivocas varias veces con la contraseña

Por seguridad, la plataforma limita los intentos:

- 10 contraseñas incorrectas para el mismo correo en 15 minutos.
- 50 contraseñas incorrectas desde la misma dirección IP en 10 minutos.

Los ingresos correctos no cuentan: aunque toda una sala de clases entre a la vez desde la misma red, nadie queda bloqueado por escribir bien su contraseña.

Al pasar el límite aparece el mensaje "Demasiados intentos. Espera unos minutos y vuelve a intentar." Basta con esperar.

## Organizaciones

Al entrar ves las organizaciones a las que perteneces y tu rol en cada una.

![Lista de organizaciones](imagenes/02-inicio.png)

### Crear una organización

1. Haz clic en **Nueva organización**.
2. Escribe el nombre, por ejemplo "Equipo Web".
3. El **identificador** se completa solo (`equipo-web`). Es la parte que aparece en las URLs, así que solo admite minúsculas, números y guiones, y debe empezar con una letra.
4. Haz clic en **Crear**. Quedas como **propietario**.

![Crear una organización](imagenes/03-nueva-organizacion.png)

## Personas: miembros e invitaciones

En la organización, la pestaña **Miembros** muestra quién tiene acceso y con qué rol.

![Miembros de la organización](imagenes/06-miembros.png)

Hay dos formas de sumar personas:

### Agregar a alguien que ya tiene cuenta

En **Agregar miembro**, escribe su correo, elige el rol y haz clic en **Agregar**. Para cambiar el rol de alguien después, usa el selector junto a su nombre.

### Invitar con un link

Sirve para personas que todavía no tienen cuenta, por ejemplo los estudiantes de un curso.

1. En **Invitar con link**, elige el rol, cuántos días dura el link (de 1 a 30) y cuántas personas pueden usarlo (una, varias o sin límite).
2. Haz clic en **Crear link** y **cópialo en ese momento**. Por seguridad no se vuelve a mostrar.
3. Compártelo. Quien lo abra puede unirse con su cuenta, crearla en ese momento o entrar con el proveedor de inicio de sesión.

Los links activos aparecen debajo, con cuántas veces se han usado. **Revocar** desactiva un link de inmediato.

### Reglas que conviene conocer

- Solo un **propietario** puede nombrar a otro propietario o modificar a uno.
- Una organización siempre necesita al menos un propietario: no puedes quitar ni bajar de rol al último.
- Si alguien no es miembro de una organización, la plataforma ni siquiera le confirma que existe.

## Proyectos

La pestaña **Proyectos** de la organización muestra sus proyectos.

![Proyectos de una organización](imagenes/04-organizacion.png)

### Crear un proyecto

Necesitas ser **administrador** o **propietario** de la organización.

1. Haz clic en **Nuevo proyecto**.
2. Escribe el nombre, por ejemplo "Tienda online". El identificador se completa solo (`tienda`).
3. Haz clic en **Crear**.

![Crear un proyecto](imagenes/05-nuevo-proyecto.png)

Al crear el proyecto, la plataforma:

1. Crea su espacio aislado en Kubernetes, llamado `equipo-web-tienda` (organización + proyecto).
2. Le aplica la cuota de recursos y los límites por defecto de cada contenedor.
3. Bloquea el tráfico de red desde otros proyectos.

Ya puedes desplegar tu primera app.
