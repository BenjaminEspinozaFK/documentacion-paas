# Documentación de paas

paas es una plataforma para desplegar aplicaciones en Kubernetes sin tener que saber Kubernetes. Le das una imagen de contenedor o un repositorio Git, y la plataforma se encarga del resto: construye la imagen, la publica, le da una dirección web, la mantiene funcionando, te muestra sus logs y te explica en palabras simples qué pasa cuando algo falla.

Esta documentación explica cómo funciona la plataforma hoy, paso a paso, con capturas reales. Está pensada para dos tipos de lectores:

- **Quien despliega aplicaciones** (estudiantes, desarrolladores, equipos): cómo entrar, crear un proyecto, subir una app, conectarle una base de datos y entender los errores.
- **Quien instala y administra la plataforma**: cómo levantarla en un computador o en un cluster, qué configurar y cómo funciona por dentro.

![Página de un proyecto](imagenes/07-proyecto.png)

## Índice

| Guía | De qué trata |
|---|---|
| [1. Qué es paas](01-que-es-paas.md) | Las ideas básicas: organizaciones, proyectos, apps, bases de datos y roles |
| [2. Instalación](02-instalacion.md) | Cómo levantar la plataforma en tu computador o en un cluster con Helm |
| [3. Primeros pasos](03-primeros-pasos.md) | Entrar, crear una organización, invitar personas y crear un proyecto |
| [4. Desplegar una aplicación](04-desplegar-una-app.md) | Desde una imagen o desde Git, qué pasa por dentro y cómo seguir su estado |
| [5. Bases de datos, variables y rutas](05-bases-de-datos-variables-y-rutas.md) | Postgres administrado, variables de entorno, secretos y rutas entre apps |
| [6. Recursos, vencimiento y auto-apagado](06-recursos-vencimiento-y-auto-apagado.md) | Cuotas por proyecto, fecha de término y apps que se duermen sin visitas |
| [7. Errores comunes y cómo resolverlos](07-errores-y-soluciones.md) | Qué significa cada aviso de la plataforma y qué hacer |
| [8. Cómo funciona por dentro](08-como-funciona-por-dentro.md) | Arquitectura, el operator, los builds, la seguridad y los permisos |

## El recorrido en un minuto

1. Un administrador instala la plataforma y crea su cuenta.
2. Alguien crea una **organización** (por ejemplo, un curso o una empresa) e invita a las personas.
3. Dentro de la organización se crea un **proyecto**: un espacio aislado para un grupo de apps.
4. En el proyecto se crea una **app**: desde una imagen (`nginx:1.27`) o desde un repositorio Git.
5. La plataforma la despliega y le da una URL pública, por ejemplo `http://web-equipo-web-tienda.localhost:8080`.
6. Si la app necesita datos, se crea una **base de datos** Postgres con un clic y se conecta a la app.
7. Si algo falla, la página de la app explica el problema y sugiere cómo resolverlo.

## Convenciones de esta documentación

- Los nombres de botones y campos aparecen tal como se ven en el panel, por ejemplo **Nueva app** o **Desplegar ahora**.
- Los comandos de terminal van en bloques de código y se ejecutan desde la carpeta del proyecto `paas`.
- Las capturas usan una organización de ejemplo llamada "Equipo Web", con cuentas de prueba (`admin@example.com`, `dev@example.com`).
- Los ejemplos de URL usan el dominio local `localhost:8080`. En una instalación real, ese dominio es el que configure el administrador.
