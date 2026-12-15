# 1. Qué es paas

## La idea

Desplegar una aplicación en Kubernetes normalmente exige escribir varios archivos de configuración (Deployment, Service, Ingress, Secrets, volúmenes…), entender cómo se conectan entre sí y saber leer errores poco amigables. paas esconde esa complejidad detrás de un panel web:

- Tú describes **qué** quieres: "esta imagen, en este puerto, con dos copias y esta base de datos".
- La plataforma se encarga del **cómo**: crea los recursos de Kubernetes, los mantiene en ese estado y te avisa en palabras simples si algo no funciona.

## Las piezas que vas a usar

### Organización

Es el grupo de personas que trabajan juntas: una empresa, un equipo o un curso. Cada organización tiene sus propios proyectos y sus propios miembros. Una persona puede pertenecer a varias organizaciones, con un rol distinto en cada una.

### Proyecto

Es un espacio aislado dentro de una organización, por ejemplo "Tienda online" o "Grupo 3". Cada proyecto es un *namespace* de Kubernetes con un nombre como `equipo-web-tienda` (organización + proyecto).

Que esté aislado significa que:

- Las apps de un proyecto pueden hablar entre ellas, pero las de otros proyectos no pueden llamarlas por la red interna.
- Cada proyecto tiene una **cuota** de recursos: no puede acaparar el cluster.
- Cada proyecto puede tener una **fecha de término**.

### App

Es una aplicación que corre en el proyecto. Se crea de una de dos formas:

- **Desde una imagen**: ya tienes una imagen de contenedor publicada (por ejemplo `nginx:1.27` o `ghcr.io/mi-equipo/api:latest`).
- **Desde un repositorio Git**: la plataforma descarga tu código, construye la imagen con tu `Dockerfile` y la despliega. Puede volver a hacerlo sola con cada `git push`.

Cada app recibe una **URL pública** con la forma `<app>-<organización>-<proyecto>.<dominio>`.

### Base de datos

Es un Postgres administrado por la plataforma, con disco persistente y contraseña generada automáticamente. Se crea con un clic y se conecta a una app sin escribir contraseñas a mano.

### Ruta

Permite que una parte del dominio de una app la atienda otra app del mismo proyecto. El caso típico es un frontend que llama a `/api`, que en realidad atiende el backend, sin tener que conocer la URL del backend.

## Cómo se relaciona todo

```
Organización "Equipo Web"
├── Miembros: Admin (propietario), Dev (desarrollador)
├── Proyecto "Tienda online"  (namespace equipo-web-tienda)
│   ├── App "web"         → http://web-equipo-web-tienda.localhost:8080
│   ├── App "api"         → conectada a la base "datos"
│   ├── App "whoami-git"  → se construye desde github.com/traefik/whoami
│   └── Base de datos "datos" (Postgres 17, 1 GB)
└── Proyecto "Pruebas"  (namespace equipo-web-pruebas)
    └── …
```

## Roles

Los permisos se dan **por organización**. Cada rol incluye todo lo que puede hacer el anterior.

| Rol | Qué puede hacer |
|---|---|
| **Lector** | Ver proyectos, apps, logs y el uso de recursos. Ve los nombres de las variables de entorno, pero no sus valores. |
| **Desarrollador** | Crear, modificar, escalar, reiniciar y eliminar apps y bases de datos. Ver las credenciales de las bases. |
| **Administrador** | Crear y eliminar proyectos, gestionar miembros e invitaciones, poner fecha de término a un proyecto. |
| **Propietario** | Nombrar a otros propietarios y poner fecha de término a toda la organización. |

Además existe el **administrador de la plataforma**: la persona que instaló paas (y quien ella designe). Actúa como propietario en todas las organizaciones, gestiona las cuentas de usuario y es la única que puede cambiar la cuota de un proyecto.

## Lo que la plataforma hace por ti

- **Mantiene el estado**: si alguien borra o modifica a mano algo que la plataforma creó, lo repara.
- **Diagnostica**: reconoce los problemas más comunes (imagen que no existe, app que se cae, puerto equivocado, falta de memoria, cuota agotada…) y los explica.
- **Construye**: desde tu repositorio Git, con historial de despliegues y sus logs.
- **Protege**: aísla los proyectos entre sí, guarda los secretos aparte, limita los intentos de login y los recursos de cada proyecto.
- **Ahorra**: puede apagar las apps que nadie visita y encenderlas con la primera visita.
